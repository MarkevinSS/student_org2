/**
 * =====================================================================
 *  PRESIDENT HANDOVER (end of term) — logic used by /api/admin/...
 * =====================================================================
 *  When a president's term is done, OSA gives the organization's OFFICIAL
 *  ACCOUNT to the next president:
 *
 *    • the account's name / username / email / password are replaced
 *    • the organization's "president" name is updated
 *    • tokenVersion goes up → the OLD president's login stops working at once
 *    • an audit log entry is written (the password is NEVER logged)
 *
 *  The old president then signs up again as a normal STUDENT
 *  (Create Account page) and has no access to the organization any more.
 *
 *  `db` is the Prisma client (passed in so this can be tested without a database).
 * =====================================================================
 */
import bcrypt from 'bcryptjs';
import { REGISTRATION, UNIVERSITY_WIDE_ORG_IDS } from '../../src/config/organizationConfig.js';

export const OFFICER_ROLES = ['RSO_OFFICER', 'UACSC_OFFICER'];
const USERNAME_RULE = /^[a-z0-9._]{4,30}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class HandoverError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const safe = (user) => {
  if (!user) return null;
  const { password: _ignored, ...rest } = user;
  return rest;
};

/** Cleans and checks the new president's details (same rules as student sign-up). */
export function validateNewPresident(body = {}) {
  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  const username = String(body.username || '').trim().toLowerCase();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const title = String(body.title || '').trim().slice(0, 80);

  if (name.length < 3) throw new HandoverError(400, 'Please enter the new president\'s full name.');
  if (!USERNAME_RULE.test(username)) {
    throw new HandoverError(400, 'Username must be 4–30 characters: lowercase letters, numbers, dot (.) or underscore (_).');
  }
  if (!EMAIL_RULE.test(email)) throw new HandoverError(400, 'Please enter a valid email address.');
  if (REGISTRATION.allowedEmailDomains.length &&
      !REGISTRATION.allowedEmailDomains.some(d => email.endsWith('@' + d))) {
    throw new HandoverError(400, 'Please use the school email (' + REGISTRATION.allowedEmailDomains.map(d => '@' + d).join(' or ') + ').');
  }
  if (password.length < REGISTRATION.minPasswordLength) {
    throw new HandoverError(400, `Password must be at least ${REGISTRATION.minPasswordLength} characters.`);
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new HandoverError(400, 'Password must contain at least one letter and one number.');
  }
  return { name, username, email, password, title };
}

/** Every organization with its current official (president) account, for the OSA handover page. */
export async function listPresidents(db) {
  const [orgs, officers] = await Promise.all([
    db.organization.findMany({ orderBy: { name: 'asc' } }),
    db.user.findMany({ where: { role: { in: OFFICER_ROLES } } })
  ]);
  return orgs.map((org) => {
    const officer = officers.find(u => u.organizationId === org.id) || null;
    return {
      organizationId: org.id,
      name: org.name,
      shortCode: org.shortCode,
      presidentName: org.president || '',
      account: officer && {
        id: officer.id, name: officer.name, username: officer.username,
        email: officer.email, title: officer.title, role: officer.role
      }
    };
  });
}

/**
 * Gives the organization's official account to a new president.
 * @param admin  the logged-in OSA user (for the audit log)
 */
export async function transferPresidency(db, orgId, input, admin) {
  const data = validateNewPresident(input);

  const org = await db.organization.findUnique({ where: { id: orgId } });
  if (!org) throw new HandoverError(404, 'Organization not found.');

  const current = await db.user.findFirst({
    where: { organizationId: orgId, role: { in: OFFICER_ROLES } },
    orderBy: { createdAt: 'asc' }
  });

  // Username / email must not belong to ANYONE else (the account being replaced may keep its own)
  const clash = await db.user.findFirst({
    where: {
      OR: [{ username: data.username }, { email: data.email }],
      ...(current ? { NOT: { id: current.id } } : {})
    },
    select: { username: true, email: true }
  });
  if (clash) {
    const what = clash.username === data.username ? 'username' : 'email';
    throw new HandoverError(409, `That ${what} already belongs to another account. Choose a different ${what}.`);
  }

  const role = current?.role || (UNIVERSITY_WIDE_ORG_IDS.includes(orgId) ? 'UACSC_OFFICER' : 'RSO_OFFICER');
  const passwordHash = await bcrypt.hash(data.password, 10);
  const title = data.title || `${org.shortCode} President`;

  // remember who held the account BEFORE anything is changed
  const previous = current ? { name: current.name, username: current.username, email: current.email } : null;

  const userOp = current
    ? db.user.update({
        where: { id: current.id },
        data: {
          name: data.name,
          username: data.username,
          email: data.email,
          password: passwordHash,
          title,
          // old president's student-style details do not belong to the new person
          studentId: null, program: null, department: null, yearLevel: null,
          tokenVersion: { increment: 1 }   // ← kicks out every login of the previous holder
        }
      })
    : db.user.create({
        data: {
          id: 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
          username: data.username,
          email: data.email,
          name: data.name,
          password: passwordHash,
          role,
          organizationId: orgId,
          avatar: '🧑‍💼',
          title,
          tokenVersion: 1
        }
      });

  const [account] = await db.$transaction([
    userOp,
    db.organization.update({ where: { id: orgId }, data: { president: data.name } }),
    db.auditLog.create({
      data: {
        id: 'aud_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        action: 'PRESIDENT_TRANSITION',
        severity: 'SECURITY',
        actor: admin?.name || 'OSA',
        actorRole: admin?.role || 'ADMIN',
        organizationId: orgId,
        // never put the password in the log
        details: `Presidency of ${org.shortCode} handed over from ${previous ? `${previous.name} (@${previous.username})` : '(no previous account)'} ` +
                 `to ${data.name} (@${data.username}). Previous holder's logins were ended.`
      }
    })
  ]);

  return { organizationId: orgId, shortCode: org.shortCode, previous, account: safe(account) };
}
