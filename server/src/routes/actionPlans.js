/**
 * =====================================================================
 *  ACTION PLANS ROUTES  (/api/action-plans/...)
 * =====================================================================
 *  GET    → OSA/UACSC: all · President: own org only · Students: none
 *  POST / PUT / PATCH / DELETE → that org's president, or OSA
 * =====================================================================
 */
import express from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireUser, loadUser, orgScope, canViewOrg, canManageOrg, deny, ROLE } from '../access.js';

const router = express.Router();
router.use(authenticateToken, requireUser);

const EDITABLE = ['title', 'originFeedback', 'assignedTo', 'dueDate', 'status', 'eventId'];

// List action plans
router.get('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (user.role === ROLE.STUDENT) return res.json([]); // internal officer data

    const where = await orgScope(user);
    if (req.query.organizationId) {
      if (!(await canViewOrg(user, req.query.organizationId))) return deny(res);
      where.organizationId = req.query.organizationId;
    }
    if (req.query.eventId) where.eventId = req.query.eventId;

    const plans = await prisma.actionPlan.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json(plans);
  } catch (err) {
    console.error('Fetch action plans error:', err);
    res.status(500).json({ error: 'Failed to fetch action plans' });
  }
});

// Create action plan
router.post('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    const body = req.body || {};
    const organizationId = user.role === ROLE.ADMIN ? (body.organizationId || null) : user.organizationId;
    if (!organizationId || !canManageOrg(user, organizationId)) return deny(res);

    const newPlan = await prisma.actionPlan.create({
      data: {
        id: 'act_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        organizationId,
        eventId: body.eventId || null,
        title: body.title || 'Untitled action plan',
        originFeedback: body.originFeedback || '',
        assignedTo: body.assignedTo || '',
        dueDate: body.dueDate || '',
        status: body.status || 'IN_PROGRESS'
      }
    });
    res.status(201).json(newPlan);
  } catch (err) {
    console.error('Create action plan error:', err);
    res.status(500).json({ error: 'Failed to create action plan: ' + err.message });
  }
});

async function loadManageablePlan(req, res) {
  const user = await loadUser(req);
  const plan = await prisma.actionPlan.findUnique({ where: { id: req.params.id } });
  if (!plan) { res.status(404).json({ error: 'Action plan not found' }); return null; }
  if (!canManageOrg(user, plan.organizationId)) { deny(res); return null; }
  return plan;
}

// Update action plan
router.put('/:id', async (req, res) => {
  try {
    const plan = await loadManageablePlan(req, res);
    if (!plan) return;
    const data = {};
    for (const key of EDITABLE) if (req.body?.[key] !== undefined) data[key] = req.body[key];
    const updated = await prisma.actionPlan.update({ where: { id: plan.id }, data });
    res.json(updated);
  } catch (err) {
    console.error('Update action plan error:', err);
    res.status(500).json({ error: 'Failed to update action plan: ' + err.message });
  }
});

// Quick status update
router.patch('/:id/status', async (req, res) => {
  try {
    const plan = await loadManageablePlan(req, res);
    if (!plan) return;
    const updated = await prisma.actionPlan.update({ where: { id: plan.id }, data: { status: req.body?.status } });
    res.json(updated);
  } catch (err) {
    console.error('Update action plan status error:', err);
    res.status(500).json({ error: 'Failed to update action plan status: ' + err.message });
  }
});

// Delete action plan
router.delete('/:id', async (req, res) => {
  try {
    const plan = await loadManageablePlan(req, res);
    if (!plan) return;
    await prisma.actionPlan.delete({ where: { id: plan.id } });
    res.json({ success: true, message: 'Action plan deleted successfully' });
  } catch (err) {
    console.error('Delete action plan error:', err);
    res.status(500).json({ error: 'Failed to delete action plan: ' + err.message });
  }
});

export default router;
