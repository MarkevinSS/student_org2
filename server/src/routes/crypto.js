/**
 * =====================================================================
 *  CRYPTO ROUTES  (/api/crypto/...)  — ECC key vaults + audit logs
 * =====================================================================
 *  Vaults (passphrase-protected private keys):
 *    OSA → all · President → only their own org's vault · Students → none
 *  Audit logs:
 *    OSA/UACSC → all · President → own org's logs · Students → none
 *    Anyone logged in can WRITE a log entry (actor is taken from the token).
 * =====================================================================
 */
import express from 'express';
import { prisma } from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requireUser, loadUser, getVisibleOrgIds, canManageOrg, deny, ROLE } from '../access.js';

const router = express.Router();
router.use(authenticateToken, requireUser);

function formatVault(v) {
  if (!v) return null;
  return {
    ...v,
    publicKeyJwk: typeof v.publicKeyJwk === 'string' ? JSON.parse(v.publicKeyJwk) : v.publicKeyJwk,
    encryptedVault: typeof v.encryptedVault === 'string' ? JSON.parse(v.encryptedVault) : v.encryptedVault
  };
}

// Get all vaults (or specific org vault)
router.get('/vaults', async (req, res) => {
  try {
    const user = await loadUser(req);
    let where;
    if (user.role === ROLE.ADMIN) where = {};
    else if (user.role === ROLE.RSO || user.role === ROLE.UACSC) where = { organizationId: user.organizationId || '__none__' };
    else return res.json({});
    const vaults = await prisma.eccVault.findMany({ where });
    const vaultMap = {};
    for (const v of vaults) {
      vaultMap[v.organizationId] = formatVault(v);
    }
    res.json(vaultMap);
  } catch (err) {
    console.error('Fetch vaults error:', err);
    res.status(500).json({ error: 'Failed to fetch vaults' });
  }
});

// Get vault for single org
router.get('/vaults/:orgId', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (!canManageOrg(user, req.params.orgId)) return deny(res);
    const vault = await prisma.eccVault.findUnique({
      where: { organizationId: req.params.orgId }
    });
    if (!vault) return res.status(404).json({ error: 'Vault not found' });
    res.json(formatVault(vault));
  } catch (err) {
    console.error('Fetch org vault error:', err);
    res.status(500).json({ error: 'Failed to fetch vault' });
  }
});

// Save / rotate vault record
router.put('/vaults/:orgId', async (req, res) => {
  try {
    const orgId = req.params.orgId;
    const user = await loadUser(req);
    if (!canManageOrg(user, orgId)) return deny(res, 'Forbidden: you can only manage your own organization\'s keys');
    const { keyId, publicKeyJwk, encryptedVault, algorithm } = req.body;

    const pubStr = typeof publicKeyJwk === 'object' ? JSON.stringify(publicKeyJwk) : publicKeyJwk;
    const encStr = typeof encryptedVault === 'object' ? JSON.stringify(encryptedVault) : encryptedVault;

    const vault = await prisma.eccVault.upsert({
      where: { organizationId: orgId },
      update: {
        keyId,
        publicKeyJwk: pubStr,
        encryptedVault: encStr,
        algorithm: algorithm || 'ECDH-P256-AES-GCM-256'
      },
      create: {
        organizationId: orgId,
        keyId,
        publicKeyJwk: pubStr,
        encryptedVault: encStr,
        algorithm: algorithm || 'ECDH-P256-AES-GCM-256'
      }
    });

    // Sync public key to organization table
    await prisma.organization.update({
      where: { id: orgId },
      data: {
        eccKeyId: keyId,
        publicKeyJwk: pubStr,
        eccKeyStatus: 'ACTIVE'
      }
    }).catch(e => console.warn('Org public key sync warning:', e.message));

    res.json(formatVault(vault));
  } catch (err) {
    console.error('Save vault error:', err);
    res.status(500).json({ error: 'Failed to save vault: ' + err.message });
  }
});

// List audit logs
router.get('/audit-logs', async (req, res) => {
  try {
    const user = await loadUser(req);
    if (user.role === ROLE.STUDENT) return res.json([]);
    const ids = await getVisibleOrgIds(user);
    const logs = await prisma.auditLog.findMany({
      where: ids === null ? {} : { organizationId: { in: ids } },
      orderBy: { timestamp: 'desc' },
      take: 100
    });
    res.json(logs);
  } catch (err) {
    console.error('Fetch audit logs error:', err);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Record new audit log
router.post('/audit-logs', async (req, res) => {
  try {
    const user = await loadUser(req);
    const { action, severity, organizationId, details } = req.body || {};
    const log = await prisma.auditLog.create({
      data: {
        id: 'aud_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
        action,
        severity: severity || 'INFO',
        actor: user?.name || 'System',          // who is logged in (cannot be faked from the browser)
        actorRole: user?.role || 'SYSTEM',
        organizationId: organizationId || 'GLOBAL',
        details: details || ''
      }
    });
    res.status(201).json(log);
  } catch (err) {
    console.error('Create audit log error:', err);
    res.status(500).json({ error: 'Failed to record audit log: ' + err.message });
  }
});

export default router;

