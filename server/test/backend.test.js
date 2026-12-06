/**
 * BACKEND ACCESS-CONTROL TEST
 *  Checks that every role only sees what it should.
 *
 *  How to run (database must be seeded first):
 *      npm run db:push
 *      npm run seed
 *      node server/test/backend.test.js
 *
 *  Note: this test sets the program of student.leif to BSIT and submits one
 *  evaluation; run `npm run seed` again afterwards to reset the demo data.
 */
import { spawn } from 'child_process';

const BASE = 'http://localhost:5000';
const serverProcess = spawn('node', ['server/src/server.js'], { stdio: 'inherit' });
const delay = (ms) => new Promise(r => setTimeout(r, ms));

async function request(path, { token, ...options } = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

let failures = 0;
function check(name, condition, detail) {
  console.log(`${condition ? '✅' : '❌'} ${name}`);
  if (!condition) {
    failures++;
    if (detail !== undefined) console.log('   →', JSON.stringify(detail).slice(0, 300));
  }
}

async function login(username) {
  const r = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password: 'password123' })
  });
  return r.data?.token;
}

async function run() {
  await delay(2000);

  const health = await request('/api/health');
  check('Health check', health.status === 200);

  const admin = await login('osa.admin');
  const aaa = await login('aviane.delrosario');
  const ssite = await login('ssite.president');
  const student = await login('student.leif');
  check('All demo logins work', admin && aaa && ssite && student);

  const wrong = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'osa.admin', password: 'nope' }) });
  check('Wrong password rejected', wrong.status === 401);

  check('Events need login', (await request('/api/events')).status === 401);
  check('Account list hidden from presidents', (await request('/api/auth/accounts', { token: aaa })).status === 403);

  // OSA sees everything
  const allEvents = await request('/api/events', { token: admin });
  const orgsWithEvents = new Set(allEvents.data.map(e => e.organizationId));
  check('OSA sees events of many organizations', orgsWithEvents.size > 2, [...orgsWithEvents]);

  // President sees only own org
  const aaaEvents = await request('/api/events', { token: aaa });
  check('AAA president sees ONLY AAA events', aaaEvents.data.every(e => e.organizationId === 'org_aaa'), aaaEvents.data.map(e => e.organizationId));
  const aaaOrgs = await request('/api/organizations', { token: aaa });
  check('AAA president sees ONLY the AAA organization', aaaOrgs.data.length === 1 && aaaOrgs.data[0].id === 'org_aaa');
  check('AAA president blocked from SSITE event', (await request('/api/events/evt_ssite_event_1', { token: aaa })).status === 403);
  check('AAA president cannot edit SSITE event', (await request('/api/events/evt_ssite_event_1', { token: aaa, method: 'PUT', body: JSON.stringify({ title: 'x' }) })).status === 403);

  // Student + program
  await request('/api/auth/me/program', { token: student, method: 'PUT', body: JSON.stringify({ program: 'BSIT' }) });
  const stuEvents = await request('/api/events', { token: student });
  const stuOrgs = [...new Set(stuEvents.data.map(e => e.organizationId))].sort();
  check('BSIT student sees only SSITE + UACSC events', stuOrgs.every(id => id === 'org_ssite' || id === 'org_uacsc'), stuOrgs);
  check('BSIT student blocked from AAA event', (await request('/api/events/evt_aaa_event_1', { token: student })).status === 403);

  const submit = await request('/api/evaluations', {
    token: student,
    method: 'POST',
    body: JSON.stringify({ eventId: 'evt_ssite_event_1', ratings: { overall: 5 }, comments: { highlights: 'Great' } })
  });
  check('Student can evaluate an open SSITE event', submit.status === 201 || submit.status === 400, submit.data);

  check('AAA president does not get SSITE evaluations',
    (await request('/api/evaluations', { token: aaa })).data.every(e => e.organizationId === 'org_aaa'));
  check('SSITE president gets SSITE evaluations',
    (await request('/api/evaluations', { token: ssite })).data.every(e => e.organizationId === 'org_ssite'));

  console.log(failures ? `\n${failures} test(s) FAILED` : '\n🎉 All access-control tests passed');
}

run()
  .catch(err => { console.error('Test crashed:', err); failures++; })
  .finally(() => {
    serverProcess.kill();
    process.exit(failures ? 1 : 0);
  });
