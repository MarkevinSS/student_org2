/**
 * =====================================================================
 *  OSA ADMIN ROUTES  (/api/admin/...)  — OSA (role ADMIN) ONLY
 * =====================================================================
 *  GET  /api/admin/presidents
 *        → every organization + its current official (president) account
 *  POST /api/admin/organizations/:orgId/transfer-presidency
 *        body: { name, username, email, password, title? }
 *        → end of term: the organization's official account becomes the
 *          new president's. The old president's login stops immediately
 *          and they can sign up again as a normal student.
 *  Logic: server/src/presidency.js
 * =====================================================================
 */
import express from 'express';
import { prisma } from '../db.js';
import { authenticateToken, requireRoles } from '../middleware/auth.js';
import { ROLE } from '../access.js';
import { HandoverError, listPresidents, transferPresidency } from '../presidency.js';

const router = express.Router();
router.use(authenticateToken, requireRoles(ROLE.ADMIN));

router.get('/presidents', async (req, res) => {
  try {
    res.json(await listPresidents(prisma));
  } catch (err) {
    console.error('List presidents error:', err);
    res.status(500).json({ error: 'Failed to load the list of presidents' });
  }
});

router.post('/organizations/:orgId/transfer-presidency', async (req, res) => {
  try {
    const result = await transferPresidency(prisma, req.params.orgId, req.body, req.user);
    res.json(result);
  } catch (err) {
    if (err instanceof HandoverError) return res.status(err.status).json({ error: err.message });
    if (err.code === 'P2002') return res.status(409).json({ error: 'That username or email already belongs to another account.' });
    if (['P2021', 'P2022'].includes(err.code) || /tokenVersion/.test(err.message || '')) {
      return res.status(500).json({ error: 'The database is missing the new "tokenVersion" column. Stop the server and run: npm run db:push' });
    }
    console.error('Transfer presidency error:', err);
    res.status(500).json({ error: 'Could not complete the handover. Please try again.' });
  }
});

export default router;
