/**
 * =====================================================================
 *  EVENTS ROUTES  (/api/events/...)
 * =====================================================================
 *  Every request must be logged in. What you get back depends on role
 *  (rules live in server/src/access.js):
 *    OSA admin  → all events of all organizations
 *    President  → only their organization's events
 *    Student    → only events of orgs in their program's college + UACSC
 *
 *  Create / edit / delete / open-close evaluation:
 *    OSA admin  → any event
 *    President  → only their own organization's events
 * =====================================================================
 */
import express from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireUser, loadUser, orgScope, canViewOrg, canManageOrg, deny, ROLE } from '../access.js';

const router = express.Router();
router.use(authenticateToken, requireUser);

function hasQuestionData(value) {
  if (Array.isArray(value)) return value.some(question => String(question || '').trim());
  if (value && typeof value === 'object') return Object.values(value).some(hasQuestionData);
  return false;
}

function formatEvent(e) {
  if (!e) return null;
  return {
    ...e,
    speakers: typeof e.speakers === 'string' ? JSON.parse(e.speakers) : e.speakers,
    tags: typeof e.tags === 'string' ? JSON.parse(e.tags) : e.tags,
    evaluationQuestions: typeof e.evaluationQuestions === 'string' ? JSON.parse(e.evaluationQuestions) : (e.evaluationQuestions || [])
  };
}

// Fields a client is allowed to change on an event (organizationId is NOT one of them,
// so a president cannot "move" an event into another org)
const EDITABLE_FIELDS = [
  'title', 'category', 'date', 'time', 'venue', 'modality', 'speakers', 'tags',
  'description', 'evaluationQuestions', 'expectedAttendees', 'evaluationOpen', 'eccEncryptionRequired', 'status'
];

// List events (automatically limited to what this user can see)
router.get('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    const where = await orgScope(user);

    // Optional ?organizationId= filter (still inside the user's allowed scope)
    if (req.query.organizationId) {
      if (!(await canViewOrg(user, req.query.organizationId))) return deny(res);
      where.organizationId = req.query.organizationId;
    }

    const events = await prisma.event.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json(events.map(formatEvent));
  } catch (err) {
    console.error('Fetch events error:', err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// Get single event
router.get('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) return res.status(404).json({ error: 'Event not found' });
    if (!(await canViewOrg(user, event.organizationId))) return deny(res);
    res.json(formatEvent(event));
  } catch (err) {
    console.error('Fetch event error:', err);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

// Create event
router.post('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    const body = req.body || {};

    // Presidents always create events for THEIR org; OSA may choose any org.
    const organizationId = user.role === ROLE.ADMIN ? (body.organizationId || null) : user.organizationId;
    if (!organizationId || !canManageOrg(user, organizationId)) return deny(res, 'Forbidden: you cannot create events for this organization');
    if (!body.title) return res.status(400).json({ error: 'Event title is required' });

    const evaluationOpen = user.role === ROLE.ADMIN && body.evaluationOpen !== undefined ? Boolean(body.evaluationOpen) : false;
    const evaluationQuestions = body.evaluationQuestions || [];

    const newEvent = await prisma.event.create({
      data: {
        id: body.id || 'evt_' + Date.now().toString(36),
        organizationId,
        title: body.title,
        category: body.category || 'General',
        date: body.date || new Date().toISOString().slice(0, 10),
        time: body.time || '01:00 PM - 05:00 PM',
        venue: body.venue || 'Main Campus',
        modality: body.modality || 'In-Person',
        speakers: typeof body.speakers === 'object' ? JSON.stringify(body.speakers) : (body.speakers || '[]'),
        tags: typeof body.tags === 'object' ? JSON.stringify(body.tags) : (body.tags || '[]'),
        description: body.description || '',
        evaluationQuestions: JSON.stringify(evaluationQuestions),
        expectedAttendees: Number(body.expectedAttendees) || 100,
        evaluationOpen,
        eccEncryptionRequired: body.eccEncryptionRequired !== undefined ? Boolean(body.eccEncryptionRequired) : true,
        status: user.role === ROLE.ADMIN ? (body.status || (evaluationOpen ? 'ACTIVE' : 'UPCOMING')) : 'UPCOMING'
      }
    });

    res.status(201).json(formatEvent(newEvent));
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ error: 'Failed to create event: ' + err.message });
  }
});

// Helper: load event and make sure this user may manage it
async function loadManageableEvent(req, res) {
  const user = await loadUser(req);
  const existing = await prisma.event.findUnique({ where: { id: req.params.id } });
  if (!existing) { res.status(404).json({ error: 'Event not found' }); return null; }
  if (!canManageOrg(user, existing.organizationId)) { deny(res, 'Forbidden: this event belongs to another organization'); return null; }
  return existing;
}

// Update event
router.put('/:id', async (req, res) => {
  try {
    const existing = await loadManageableEvent(req, res);
    if (!existing) return;
    const user = await loadUser(req);

    const data = {};
    for (const key of EDITABLE_FIELDS) {
      if (req.body?.[key] !== undefined) data[key] = req.body[key];
    }
    if (data.status !== undefined && !['UPCOMING', 'ACTIVE', 'COMPLETED'].includes(data.status)) {
      return res.status(400).json({ error: 'Invalid event status.' });
    }
    if (user.role !== ROLE.ADMIN && data.evaluationQuestions !== undefined && existing.status !== 'COMPLETED' && data.status !== 'COMPLETED') {
      if (hasQuestionData(data.evaluationQuestions)) return res.status(400).json({ error: 'Mark the event as finished before editing its evaluation questions.' });
    }
    if (data.evaluationQuestions !== undefined) {
      const validQuestions = Array.isArray(data.evaluationQuestions) || (data.evaluationQuestions && typeof data.evaluationQuestions === 'object');
      data.evaluationQuestions = JSON.stringify(validQuestions ? data.evaluationQuestions : []);
    }
    if (data.speakers && typeof data.speakers === 'object') data.speakers = JSON.stringify(data.speakers);
    if (data.tags && typeof data.tags === 'object') data.tags = JSON.stringify(data.tags);
    if (data.expectedAttendees !== undefined) data.expectedAttendees = Number(data.expectedAttendees);
    if (data.evaluationOpen !== undefined) {
      data.evaluationOpen = Boolean(data.evaluationOpen);
      if (data.evaluationOpen && user.role !== ROLE.ADMIN && existing.status !== 'COMPLETED') {
        return res.status(400).json({ error: 'Mark the event as finished before opening evaluations.' });
      }
      data.status = existing.status === 'COMPLETED' || data.status === 'COMPLETED'
        ? 'COMPLETED'
        : (data.evaluationOpen ? 'ACTIVE' : 'UPCOMING');
    }

    const updated = await prisma.event.update({ where: { id: existing.id }, data });
    res.json(formatEvent(updated));
  } catch (err) {
    console.error('Update event error:', err);
    res.status(500).json({ error: 'Failed to update event: ' + err.message });
  }
});

// Toggle evaluation open / closed
router.patch('/:id/toggle', async (req, res) => {
  try {
    const existing = await loadManageableEvent(req, res);
    if (!existing) return;
    const user = await loadUser(req);

    const nextState = !existing.evaluationOpen;
    if (nextState && existing.status !== 'COMPLETED' && user.role !== ROLE.ADMIN) {
      return res.status(400).json({ error: 'Mark the event as finished before opening evaluations.' });
    }
    const updated = await prisma.event.update({
      where: { id: existing.id },
      data: { evaluationOpen: nextState, status: existing.status === 'COMPLETED' ? 'COMPLETED' : (nextState ? 'ACTIVE' : 'UPCOMING') }
    });
    res.json(formatEvent(updated));
  } catch (err) {
    console.error('Toggle event error:', err);
    res.status(500).json({ error: 'Failed to toggle event: ' + err.message });
  }
});

// Delete event (also deletes its evaluations and action plans)
router.delete('/:id', async (req, res) => {
  try {
    const existing = await loadManageableEvent(req, res);
    if (!existing) return;

    await prisma.evaluation.deleteMany({ where: { eventId: existing.id } });
    await prisma.actionPlan.deleteMany({ where: { eventId: existing.id } });
    await prisma.event.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Event deleted successfully' });
  } catch (err) {
    console.error('Delete event error:', err);
    res.status(500).json({ error: 'Failed to delete event: ' + err.message });
  }
});

export default router;

