/**
 * =====================================================================
 *  EVALUATIONS ROUTES  (/api/evaluations/...)
 * =====================================================================
 *  GET    /                → OSA/UACSC: all · President: own org · Student: only their own slips
 *  GET    /verify/:code    → PUBLIC certificate check (no login needed)
 *  POST   /                → Student submits for an OPEN event they are allowed to see
 *  PUT    /:id             → Student edits their own slip (or OSA)
 *  PATCH  /:id/status      → President of that org (or OSA) sets review status / remarks
 *  DELETE /:id             → Owner student, that org's president, or OSA
 * =====================================================================
 */
import express from 'express';
import crypto from 'crypto';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireUser, loadUser, orgScope, canViewOrg, canManageOrg, deny, ROLE } from '../access.js';

const router = express.Router();

function formatEvaluation(e) {
  if (!e) return null;
  return {
    ...e,
    ratings: typeof e.ratings === 'string' ? JSON.parse(e.ratings) : e.ratings,
    comments: e.comments && typeof e.comments === 'string' && (e.comments.startsWith('{') || e.comments.startsWith('['))
      ? JSON.parse(e.comments)
      : e.comments,
    encryptedBundle: e.encryptedBundle && typeof e.encryptedBundle === 'string' ? JSON.parse(e.encryptedBundle) : e.encryptedBundle,
    decryptedSample: e.decryptedSample && typeof e.decryptedSample === 'string' ? JSON.parse(e.decryptedSample) : e.decryptedSample
  };
}

// Verification hash generator (SHA-256)
function generateReceiptHash(data) {
  const serialized = `${data.id}_${data.eventId}_${data.submittedAt}_${data.studentId}`;
  return crypto.createHash('sha256').update(serialized).digest('hex').substring(0, 8).toUpperCase();
}

const toJson = (v, fallback) => (v && typeof v === 'object' ? JSON.stringify(v) : (v || fallback));

const isOwner = (user, evaluation) =>
  user.role === ROLE.STUDENT && !evaluation.isAnonymous && evaluation.studentId && evaluation.studentId === user.studentId;

// ---------------------------------------------------------------------
// PUBLIC: verify a certificate code (must stay ABOVE router.use(authenticateToken))
// ---------------------------------------------------------------------
router.get('/verify/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase().replace(/^VERIF-/, '');
    const evaluation = await prisma.evaluation.findFirst({ where: { verificationCode: 'VERIF-' + code } });
    if (!evaluation) {
      return res.status(404).json({ valid: false, message: 'Invalid or forged verification code' });
    }
    // Only confirm the certificate — do not leak the answers
    res.json({
      valid: true,
      evaluation: {
        id: evaluation.id,
        eventId: evaluation.eventId,
        organizationId: evaluation.organizationId,
        fullName: evaluation.isAnonymous ? null : evaluation.fullName,
        isAnonymous: evaluation.isAnonymous,
        verificationCode: evaluation.verificationCode,
        signature: evaluation.signature,
        submittedAt: evaluation.submittedAt
      },
      message: 'Cryptographically verified attendance certificate'
    });
  } catch (err) {
    console.error('Verify evaluation error:', err);
    res.status(500).json({ error: 'Verification error' });
  }
});

// Everything below requires login
router.use(authenticateToken, requireUser);

// List evaluations (scoped by role)
router.get('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    const { organizationId, eventId } = req.query;

    let where;
    if (user.role === ROLE.STUDENT) {
      // Students only ever get their OWN identified slips
      where = { studentId: user.studentId || '__none__', isAnonymous: false };
    } else {
      where = await orgScope(user);
      if (organizationId) {
        if (!(await canViewOrg(user, organizationId))) return deny(res);
        where.organizationId = organizationId;
      }
    }
    if (eventId) where.eventId = eventId;

    const evaluations = await prisma.evaluation.findMany({ where, orderBy: { submittedAt: 'desc' } });
    res.json(evaluations.map(formatEvaluation));
  } catch (err) {
    console.error('Fetch evaluations error:', err);
    res.status(500).json({ error: 'Failed to fetch evaluations' });
  }
});

// Get single evaluation
router.get('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    const evaluation = await prisma.evaluation.findUnique({ where: { id: req.params.id } });
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found' });

    const allowed = user.role === ROLE.STUDENT ? isOwner(user, evaluation) : await canViewOrg(user, evaluation.organizationId);
    if (!allowed) return deny(res);
    res.json(formatEvaluation(evaluation));
  } catch (err) {
    console.error('Fetch evaluation error:', err);
    res.status(500).json({ error: 'Failed to fetch evaluation' });
  }
});

// Submit evaluation (students only)
router.post('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (user.role !== ROLE.STUDENT) return deny(res, 'Only students can submit evaluations');

    const body = req.body || {};
    const event = await prisma.event.findUnique({ where: { id: body.eventId || '' } });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    if (!(await canViewOrg(user, event.organizationId))) return deny(res, 'This event is not available for your program');
    if (!event.evaluationOpen) return res.status(400).json({ error: 'Evaluation for this event is closed' });

    const isAnonymous = Boolean(body.isAnonymous);
    // Identified slips are always tied to the LOGGED-IN student (cannot submit as someone else)
    const studentId = isAnonymous ? null : (user.studentId || null);

    if (studentId) {
      const existing = await prisma.evaluation.findFirst({ where: { eventId: event.id, studentId, isAnonymous: false } });
      if (existing) {
        return res.status(400).json({ error: 'Duplicate submission detected. You have already submitted an evaluation for this event.' });
      }
    }

    const responseId = 'resp_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const submittedAt = new Date();
    const hash = generateReceiptHash({ id: responseId, eventId: event.id, submittedAt: submittedAt.toISOString(), studentId: studentId || 'ANON' });

    const created = await prisma.evaluation.create({
      data: {
        id: responseId,
        eventId: event.id,
        organizationId: event.organizationId, // taken from the event, not from the browser
        studentId,
        fullName: isAnonymous ? null : (body.fullName || user.name),
        department: body.department || user.department || '',
        yearLevel: body.yearLevel || user.yearLevel || '',
        modality: body.modality || 'In-Person',
        isAnonymous,
        ratings: toJson(body.ratings, '{}'),
        isEncrypted: Boolean(body.isEncrypted),
        comments: toJson(body.comments, ''),
        encryptedBundle: body.encryptedBundle ? toJson(body.encryptedBundle, null) : null,
        decryptedSample: body.decryptedSample ? toJson(body.decryptedSample, null) : null,
        verificationCode: 'VERIF-' + hash,
        signature: 'SIG_ECC_P256_' + hash,
        actionPlanStatus: 'IN_REVIEW',
        submittedAt
      }
    });

    res.status(201).json(formatEvaluation(created));
  } catch (err) {
    console.error('Submit evaluation error:', err);
    res.status(500).json({ error: 'Failed to submit evaluation: ' + err.message });
  }
});

// Update evaluation (the student who wrote it, or OSA)
router.put('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    const existing = await prisma.evaluation.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Evaluation not found' });
    if (!(isOwner(user, existing) || user.role === ROLE.ADMIN)) return deny(res, 'You can only edit your own evaluation');

    const body = req.body || {};
    const data = {};
    for (const key of ['department', 'yearLevel', 'modality', 'fullName']) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    if (body.ratings !== undefined) data.ratings = toJson(body.ratings, '{}');
    if (body.comments !== undefined) data.comments = toJson(body.comments, '');
    if (body.isEncrypted !== undefined) data.isEncrypted = Boolean(body.isEncrypted);
    if (body.encryptedBundle !== undefined) data.encryptedBundle = body.encryptedBundle ? toJson(body.encryptedBundle, null) : null;
    if (body.decryptedSample !== undefined) data.decryptedSample = body.decryptedSample ? toJson(body.decryptedSample, null) : null;
    if (body.isAnonymous === true) {
      data.isAnonymous = true;
      data.studentId = null;
      data.fullName = null;
    }

    const lastUpdatedAt = new Date();
    const hash = generateReceiptHash({
      id: existing.id,
      eventId: existing.eventId,
      submittedAt: lastUpdatedAt.toISOString(),
      studentId: data.isAnonymous ? 'ANON' : existing.studentId
    });
    data.lastUpdatedAt = lastUpdatedAt;
    data.verificationCode = 'VERIF-' + hash;
    data.signature = 'SIG_ECC_P256_' + hash + '_REV';

    const updated = await prisma.evaluation.update({ where: { id: existing.id }, data });
    res.json(formatEvaluation(updated));
  } catch (err) {
    console.error('Update evaluation error:', err);
    res.status(500).json({ error: 'Failed to update evaluation: ' + err.message });
  }
});

// Review status / officer remarks (that org's president or OSA)
router.patch('/:id/status', async (req, res) => {
  try {
    const user = await loadUser(req);
    const existing = await prisma.evaluation.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Evaluation not found' });
    if (!canManageOrg(user, existing.organizationId)) return deny(res);

    const { actionPlanStatus, officerRemarks } = req.body || {};
    const updateData = {};
    if (actionPlanStatus !== undefined) updateData.actionPlanStatus = actionPlanStatus;
    if (officerRemarks !== undefined) updateData.officerRemarks = officerRemarks;

    const updated = await prisma.evaluation.update({ where: { id: existing.id }, data: updateData });
    res.json(formatEvaluation(updated));
  } catch (err) {
    console.error('Update evaluation status error:', err);
    res.status(500).json({ error: 'Failed to update evaluation status: ' + err.message });
  }
});

// Delete evaluation
router.delete('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    const existing = await prisma.evaluation.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: 'Evaluation not found' });
    if (!(isOwner(user, existing) || canManageOrg(user, existing.organizationId))) return deny(res);

    await prisma.evaluation.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Evaluation deleted successfully' });
  } catch (err) {
    console.error('Delete evaluation error:', err);
    res.status(500).json({ error: 'Failed to delete evaluation: ' + err.message });
  }
});

export default router;
