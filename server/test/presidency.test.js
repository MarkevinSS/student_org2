/**
 * PRESIDENT HANDOVER TEST — runs WITHOUT a database (uses a tiny in-memory fake).
 *   Run:  npm run test:presidency
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { transferPresidency, listPresidents, validateNewPresident, HandoverError } from '../src/presidency.js';
import { checkSession } from '../src/session.js';

// ---------- tiny in-memory fake of the Prisma client ----------
function makeDb() {
  const users = [
    { id: 'usr_ssite', username: 'ssite.president', email: 'lead.ssite@ua.edu.ph', name: 'Hannah Samantha Lising',
      password: bcrypt.hashSync('password123', 4), role: 'RSO_OFFICER', organizationId: 'org_ssite', title: 'SSITE President',
      studentId: null, program: null, department: null, yearLevel: null, tokenVersion: 0, createdAt: new Date(1) },
    { id: 'usr_uacsc', username: 'uacsc.president', email: 'president.uacsc@ua.edu.ph', name: 'Council President',
      password: 'x', role: 'UACSC_OFFICER', organizationId: 'org_uacsc', title: 'UACSC President', tokenVersion: 0, createdAt: new Date(2) },
    { id: 'usr_student_1', username: 'student.leif', email: 'leif@ua.edu.ph', name: 'Leif', password: 'x', role: 'STUDENT',
      organizationId: null, tokenVersion: 0, createdAt: new Date(3) }
  ];
  const orgs = [
    { id: 'org_ssite', name: 'Society of Students in IT Education', shortCode: 'SSITE', president: 'Hannah Samantha Lising' },
    { id: 'org_uacsc', name: 'UA Central Student Council', shortCode: 'UACSC', president: 'Council President' },
    { id: 'org_empty', name: 'Empty Org', shortCode: 'EMPTY', president: '' }
  ];
  const audit = [];

  const match = (row, where = {}) => Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return v.some(w => match(row, w));
    if (k === 'NOT') return !match(row, v);
    if (v && typeof v === 'object' && 'in' in v) return v.in.includes(row[k]);
    return row[k] === v;
  });
  const applyData = (row, data) => {
    for (const [k, v] of Object.entries(data)) {
      row[k] = (v && typeof v === 'object' && 'increment' in v) ? (row[k] || 0) + v.increment : v;
    }
    return row;
  };

  return {
    users, orgs, audit,
    user: {
      findMany: async ({ where } = {}) => users.filter(u => match(u, where)),
      findFirst: async ({ where } = {}) => users.find(u => match(u, where)) || null,
      findUnique: async ({ where }) => users.find(u => match(u, where)) || null,
      update: ({ where, data }) => Promise.resolve(applyData(users.find(u => match(u, where)), data)),
      create: ({ data }) => { const u = { tokenVersion: 0, createdAt: new Date(), ...data }; users.push(u); return Promise.resolve(u); }
    },
    organization: {
      findMany: async () => orgs,
      findUnique: async ({ where }) => orgs.find(o => match(o, where)) || null,
      update: ({ where, data }) => Promise.resolve(applyData(orgs.find(o => match(o, where)), data))
    },
    auditLog: { create: ({ data }) => { audit.push(data); return Promise.resolve(data); } },
    $transaction: (ops) => Promise.all(ops)
  };
}

const admin = { name: 'OSA Director', role: 'ADMIN' };
const newPresident = { name: 'Juan Dela Cruz', username: 'juan.delacruz', email: 'juan.delacruz@ua.edu.ph', password: 'NewPass2026' };

test('handover gives the official account to the new president', async () => {
  const db = makeDb();
  const res = await transferPresidency(db, 'org_ssite', newPresident, admin);

  const acct = db.users.find(u => u.id === 'usr_ssite');
  assert.equal(acct.name, 'Juan Dela Cruz');
  assert.equal(acct.username, 'juan.delacruz');
  assert.equal(acct.role, 'RSO_OFFICER');
  assert.equal(acct.organizationId, 'org_ssite');
  assert.equal(acct.tokenVersion, 1);
  assert.ok(await bcrypt.compare('NewPass2026', acct.password), 'new password works');
  assert.ok(!(await bcrypt.compare('password123', acct.password)), 'old password no longer works');
  assert.equal(db.orgs[0].president, 'Juan Dela Cruz');
  assert.equal(res.previous.name, 'Hannah Samantha Lising');
  assert.equal(res.previous.username, 'ssite.president');
  assert.equal(res.account.password, undefined, 'password hash is never returned');
});

test('old president login (old token) is rejected, new president token works', async () => {
  const db = makeDb();
  const oldToken = { id: 'usr_ssite', username: 'ssite.president', role: 'RSO_OFFICER', organizationId: 'org_ssite', tv: 0 };
  assert.equal(checkSession(oldToken, db.users[0]).ok, true, 'valid before the handover');

  await transferPresidency(db, 'org_ssite', newPresident, admin);
  const after = checkSession(oldToken, db.users[0]);
  assert.equal(after.ok, false);
  assert.match(after.error, /session has ended/i);

  const newToken = { ...oldToken, tv: db.users[0].tokenVersion };
  assert.equal(checkSession(newToken, db.users[0]).ok, true);
});

test('session check uses the CURRENT role from the database, not the token', () => {
  const stale = { id: 'u', role: 'RSO_OFFICER', organizationId: 'org_ssite', tv: 0 };
  const dbUser = { id: 'u', username: 'hanna', email: 'h@x.ph', role: 'STUDENT', organizationId: null, name: 'Hanna', tokenVersion: 0 };
  const r = checkSession(stale, dbUser);
  assert.equal(r.ok, true);
  assert.equal(r.user.role, 'STUDENT');
  assert.equal(r.user.organizationId, null);
  assert.equal(checkSession(stale, null).ok, false, 'deleted account is rejected');
});

test('old username and email are free again so the old president can sign up as a student', async () => {
  const db = makeDb();
  await transferPresidency(db, 'org_ssite', newPresident, admin);
  const takenOld = db.users.find(u => u.username === 'ssite.president' || u.email === 'lead.ssite@ua.edu.ph');
  assert.equal(takenOld, undefined);
});

test('the new president may keep the same username (only the person and password change)', async () => {
  const db = makeDb();
  await transferPresidency(db, 'org_ssite', { ...newPresident, username: 'ssite.president' }, admin);
  assert.equal(db.users.find(u => u.id === 'usr_ssite').username, 'ssite.president');
});

test('username or email of ANOTHER account is refused (409)', async () => {
  const db = makeDb();
  await assert.rejects(() => transferPresidency(db, 'org_ssite', { ...newPresident, username: 'student.leif' }, admin),
    (e) => e instanceof HandoverError && e.status === 409);
  await assert.rejects(() => transferPresidency(db, 'org_ssite', { ...newPresident, email: 'leif@ua.edu.ph' }, admin),
    (e) => e instanceof HandoverError && e.status === 409);
  assert.equal(db.users.find(u => u.id === 'usr_ssite').tokenVersion, 0, 'nothing changed after a refused handover');
});

test('validation: weak password, bad username, short name, bad email', () => {
  assert.throws(() => validateNewPresident({ ...newPresident, password: 'short1' }), /at least/);
  assert.throws(() => validateNewPresident({ ...newPresident, password: 'onlyletters' }), /letter and one number/);
  assert.throws(() => validateNewPresident({ ...newPresident, username: 'Bad Name!' }), /Username/);
  assert.throws(() => validateNewPresident({ ...newPresident, name: 'Jo' }), /full name/);
  assert.throws(() => validateNewPresident({ ...newPresident, email: 'nope' }), /valid email/);
});

test('audit log is written and never contains the password', async () => {
  const db = makeDb();
  await transferPresidency(db, 'org_ssite', newPresident, admin);
  assert.equal(db.audit.length, 1);
  assert.equal(db.audit[0].action, 'PRESIDENT_TRANSITION');
  assert.equal(db.audit[0].organizationId, 'org_ssite');
  assert.ok(db.audit[0].details.includes('Juan Dela Cruz'));
  assert.ok(!JSON.stringify(db.audit[0]).includes('NewPass2026'));
});

test('an organization with no president account gets one created with the right role', async () => {
  const db = makeDb();
  await transferPresidency(db, 'org_empty', { ...newPresident, username: 'empty.pres', email: 'e@ua.edu.ph' }, admin);
  const created = db.users.find(u => u.username === 'empty.pres');
  assert.equal(created.role, 'RSO_OFFICER');
  assert.equal(created.organizationId, 'org_empty');
});

test('unknown organization → 404', async () => {
  await assert.rejects(() => transferPresidency(makeDb(), 'org_nope', newPresident, admin),
    (e) => e instanceof HandoverError && e.status === 404);
});

test('list shows each organization with its current president account', async () => {
  const db = makeDb();
  const list = await listPresidents(db);
  const ssite = list.find(x => x.shortCode === 'SSITE');
  assert.equal(ssite.account.username, 'ssite.president');
  assert.equal(list.find(x => x.shortCode === 'EMPTY').account, null);
  assert.equal(ssite.account.password, undefined);
});
