/**
 * =====================================================================
 *  ORGANIZATIONS ROUTES  (/api/organizations/...)
 * =====================================================================
 *  GET    → limited to orgs the user can see (see server/src/access.js)
 *  POST   → OSA admin only (register a new org)
 *  PUT    → OSA admin (any org) or that org's own president
 *  DELETE → OSA admin only
 *
 *  Starting data (names, presidents, colors) comes from
 *  src/config/organizationConfig.js → INITIAL_ORGANIZATIONS  (run `npm run seed`).
 * =====================================================================
 */
import express from 'express';
import { prisma } from '../db.js';
import { authenticateToken, requireRoles } from '../middleware/auth.js';
import { requireUser, loadUser, getVisibleOrgIds, canViewOrg, canManageOrg, deny, ROLE } from '../access.js';

const router = express.Router();
router.use(authenticateToken, requireUser);

function formatOrg(org) {
  if (!org) return null;
  return {
    ...org,
    palette: typeof org.palette === 'string' ? JSON.parse(org.palette) : org.palette,
    publicKeyJwk: org.publicKeyJwk && typeof org.publicKeyJwk === 'string' ? JSON.parse(org.publicKeyJwk) : org.publicKeyJwk
  };
}

// List organizations the user is allowed to see
router.get('/', async (req, res) => {
  try {
    const user = await loadUser(req);
    const ids = await getVisibleOrgIds(user);
    const orgs = await prisma.organization.findMany({
      where: ids === null ? {} : { id: { in: ids } },
      orderBy: { name: 'asc' }
    });
    res.json(orgs.map(formatOrg));
  } catch (err) {
    console.error('Fetch orgs error:', err);
    res.status(500).json({ error: 'Failed to fetch organizations' });
  }
});

// Get single organization
router.get('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (!(await canViewOrg(user, req.params.id))) return deny(res);
    const org = await prisma.organization.findUnique({ where: { id: req.params.id } });
    if (!org) return res.status(404).json({ error: 'Organization not found' });
    res.json(formatOrg(org));
  } catch (err) {
    console.error('Fetch org error:', err);
    res.status(500).json({ error: 'Failed to fetch organization' });
  }
});

// Create organization (OSA admin only)
router.post('/', requireRoles(ROLE.ADMIN), async (req, res) => {
  try {
    const { name, shortCode, category, college, president, adviser, paletteKey, palette, color, eccKeyId, publicKeyJwk } = req.body || {};
    if (!name || !shortCode) return res.status(400).json({ error: 'Name and short code are required' });

    const id = req.body.id || 'org_' + (shortCode?.toLowerCase().replace(/[^a-z0-9]/g, '') || Date.now().toString(36));

    const newOrg = await prisma.organization.create({
      data: {
        id,
        name,
        shortCode,
        category: category || 'Academic RSO',
        college: college || 'University of the Assumption',
        president: president || '',
        adviser: adviser || '',
        paletteKey: paletteKey || 'GRAY',
        palette: typeof palette === 'object' ? JSON.stringify(palette) : (palette || '{}'),
        color: color || '',
        eccKeyStatus: 'ACTIVE',
        eccKeyId: eccKeyId || ('ecc_' + id),
        publicKeyJwk: typeof publicKeyJwk === 'object' ? JSON.stringify(publicKeyJwk) : (publicKeyJwk || null)
      }
    });

    res.status(201).json(formatOrg(newOrg));
  } catch (err) {
    console.error('Create org error:', err);
    res.status(500).json({ error: 'Failed to create organization: ' + err.message });
  }
});

// Update organization (OSA admin, or the org's own president)
router.put('/:id', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (!canManageOrg(user, req.params.id)) return deny(res, 'Forbidden: you can only edit your own organization');

    const allowed = ['name', 'shortCode', 'category', 'college', 'president', 'adviser',
      'paletteKey', 'palette', 'color', 'status', 'eccKeyStatus', 'eccKeyId', 'publicKeyJwk'];
    // Presidents may not move their org to another college (that changes who can see it)
    const presidentBlocked = ['college', 'category', 'status'];

    const data = {};
    for (const key of allowed) {
      if (req.body?.[key] === undefined) continue;
      if (user.role !== ROLE.ADMIN && presidentBlocked.includes(key)) continue;
      data[key] = req.body[key];
    }
    if (data.palette && typeof data.palette === 'object') data.palette = JSON.stringify(data.palette);
    if (data.publicKeyJwk && typeof data.publicKeyJwk === 'object') data.publicKeyJwk = JSON.stringify(data.publicKeyJwk);

    const updated = await prisma.organization.update({ where: { id: req.params.id }, data });
    res.json(formatOrg(updated));
  } catch (err) {
    console.error('Update org error:', err);
    res.status(500).json({ error: 'Failed to update organization: ' + err.message });
  }
});

// Delete organization (OSA admin only) — also deletes its events, evaluations, action plans
router.delete('/:id', requireRoles(ROLE.ADMIN), async (req, res) => {
  try {
    const orgId = req.params.id;
    await prisma.evaluation.deleteMany({ where: { organizationId: orgId } });
    await prisma.actionPlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.event.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    res.json({ success: true, message: 'Organization deleted successfully' });
  } catch (err) {
    console.error('Delete org error:', err);
    res.status(500).json({ error: 'Failed to delete organization: ' + err.message });
  }
});

export default router;
