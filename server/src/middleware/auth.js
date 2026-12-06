/**
 * AUTH MIDDLEWARE
 *  authenticateToken → route requires a logged-in user (reads "Authorization: Bearer <token>")
 *  requireRoles(...) → route requires one of the given roles (e.g. requireRoles('ADMIN'))
 *
 *  JWT_SECRET: set your own secret in a .env file in the project root:
 *      JWT_SECRET=some-long-random-text
 *  (the fallback below is only for local development)
 */
import jwt from 'jsonwebtoken';
import { prisma } from '../db.js';
import { checkSession } from '../session.js';

const IS_PRODUCTION = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// On Vercel (production) JWT_SECRET MUST be set in the project's Environment Variables.
// The fallback is only for local development: it is public on GitHub, so anyone
// could forge a login token with it.
const JWT_SECRET = process.env.JWT_SECRET || (IS_PRODUCTION ? null : 'studeval-secret-key-2026');
const MISSING_SECRET = 'Server setup error: JWT_SECRET is not set. Add it in Vercel → Settings → Environment Variables, then redeploy.';

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }
  if (!JWT_SECRET) return res.status(500).json({ error: MISSING_SECRET });

  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    try {
      const dbUser = await prisma.user.findUnique({ where: { id: decoded.id } });
      const result = checkSession(decoded, dbUser);
      if (!result.ok) return res.status(401).json({ error: result.error });
      req.user = result.user;   // fresh role / organization from the database
      req.fullUser = dbUser;    // saves a second database lookup in access.js → loadUser()
      next();
    } catch (e) {
      next(e);
    }
  });
};

export const requireRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient privileges' });
    }
    next();
  };
};

export const generateToken = (user) => {
  if (!JWT_SECRET) throw new Error(MISSING_SECRET);
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
      name: user.name,
      tv: user.tokenVersion ?? 0   // token version: OSA handover/reset raises it → older tokens are rejected
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

