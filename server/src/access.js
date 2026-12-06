/**
 * =====================================================================
 *  ACCESS CONTROL — "WHO CAN SEE WHICH ORGANIZATION"
 * =====================================================================
 *  This is the ONE place that decides what each role is allowed to see.
 *  Every API route (events, evaluations, action plans, orgs, vaults)
 *  calls these helpers, so the rule is enforced on the SERVER — a user
 *  cannot get around it by editing the website in the browser.
 *
 *  Rules:
 *   ADMIN (OSA)        → sees ALL organizations and ALL events
 *   UACSC_OFFICER      → sees ALL organizations (council-wide rankings),
 *                        but can only EDIT the UACSC organization's data
 *   RSO_OFFICER        → sees and edits ONLY their own organization
 *   STUDENT            → sees only the organizations mapped to the program
 *                        they picked at login, PLUS university-wide orgs (UACSC)
 *
 *  To change who sees what, edit getVisibleOrgIds() below.
 *  Programs → college mapping lives in src/config/organizationConfig.js (PROGRAMS).
 * =====================================================================
 */
import { prisma } from './db.js';
import {
  getOrganizationIdsForProgram,
  getOfficerManagedOrganizationIds
} from '../../src/config/organizationConfig.js';

export const ROLE = {
  ADMIN: 'ADMIN',
  UACSC: 'UACSC_OFFICER',
  RSO: 'RSO_OFFICER',
  STUDENT: 'STUDENT'
};

/** Loads the full, current user record (program can change, so we don't trust the token for it). */
export async function loadUser(req) {
  if (!req.user?.id) return null;
  if (req.fullUser) return req.fullUser;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  req.fullUser = user;
  return user;
}

/**
 * Express middleware (use after authenticateToken): loads the user from the
 * database and rejects the request if the account no longer exists.
 */
export async function requireUser(req, res, next) {
  try {
    const user = await loadUser(req);
    if (!user) return res.status(401).json({ error: 'Account not found. Please log in again.' });
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Returns the list of organization ids this user may SEE.
 * Returns `null` when the user may see EVERYTHING (OSA admin / UACSC).
 */
// [EDIT: ACCESS] change who can see which organization here
export async function getVisibleOrgIds(user) {
  if (!user) return [];

  if (user.role === ROLE.ADMIN || user.role === ROLE.UACSC) return null; // everything

  if (user.role === ROLE.RSO) return getOfficerManagedOrganizationIds(user.organizationId);

  if (user.role === ROLE.STUDENT) {
    return getOrganizationIdsForProgram(user.program);
  }

  return [];
}

/** Prisma `where` fragment for "only rows of orgs I can see". */
export async function orgScope(user) {
  const ids = await getVisibleOrgIds(user);
  return ids === null ? {} : { organizationId: { in: ids } };
}

export async function canViewOrg(user, organizationId) {
  const ids = await getVisibleOrgIds(user);
  return ids === null || ids.includes(organizationId);
}

/**
 * Can this user CREATE / EDIT / DELETE data (events, action plans, keys)
 * belonging to `organizationId`?
 *  - OSA admin: any org
 *  - President (RSO or UACSC): own org, plus configured college-council scope
 *  - Students: never
 */
export function canManageOrg(user, organizationId) {
  if (!user) return false;
  if (user.role === ROLE.ADMIN) return true;
  if (user.role === ROLE.RSO || user.role === ROLE.UACSC) {
    return getOfficerManagedOrganizationIds(user.organizationId).includes(organizationId);
  }
  return false;
}

/** Express helper: send 403 and return true if not allowed. */
export function deny(res, message = 'Forbidden: you do not have access to this organization') {
  res.status(403).json({ error: message });
  return true;
}
