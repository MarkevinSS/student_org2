/**
 * =====================================================================
 *  BACKEND ENTRY POINT for LOCAL development (Express + Prisma + PostgreSQL)
 * =====================================================================
 *  Start everything:      npm run dev      (backend :5000 + website :5173)
 *  Backend only:          npm run dev:backend
 *
 *  The routes themselves live in server/src/app.js (shared with Vercel: api/index.js)
 *
 *  Where things are:
 *    server/src/routes/auth.js           → login, current user, student program
 *    server/src/access.js                → WHO CAN SEE WHICH ORGANIZATION (role rules)
 *    server/src/routes/events.js         → events (scoped per role)
 *    server/src/routes/evaluations.js    → evaluation slips
 *    server/src/routes/organizations.js  → organizations
 *    server/src/routes/actionPlans.js    → action plans
 *    server/src/routes/crypto.js         → ECC key vaults + audit logs
 *    server/src/seed.js                  → demo accounts + starting data
 *    prisma/schema.prisma                → database tables
 * =====================================================================
 */
// Load .env FIRST so JWT_SECRET / PORT are available to every module below
import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { prisma } from './db.js';

const PORT = process.env.PORT || 5000;

// Startup check: is the database ready for this version of the code?
prisma.user.findFirst({ select: { id: true, program: true } })
  .then(u => { if (!u) console.warn('⚠️  Database has no accounts yet. Run: npm run seed'); })
  .catch(err => {
    console.error('\n❌ Database is not ready for this version of the code.');
    console.error('   Stop the server (Ctrl + C) and run:  npm run db:push   then   npm run seed\n');
    console.error('   Details:', err.message.split('\n').slice(-3).join(' '));
  });

// NOTE: we create the HTTP server ourselves instead of app.listen(), because in
// Express 5 the app.listen() callback also runs when the port FAILS to open,
// which printed "Backend running" even though nothing was listening.
const server = http.createServer(app);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} is already used by another program (often an old "npm run dev").`);
    console.error('   Fix: close other terminals / restart VS Code, OR use another port:');
    console.error('        put  PORT=5050  in the .env file, then run "npm run dev" again.\n');
  } else if (err.code === 'EACCES') {
    console.error(`\n❌ Windows does not allow port ${PORT} (it is reserved by the system).`);
    console.error('   Fix: put  PORT=5050  in the .env file, then run "npm run dev" again.\n');
  } else {
    console.error('❌ Backend failed to start:', err);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`🚀 StudEval Backend running on http://localhost:${PORT}`);
});

// Log unexpected errors instead of letting the backend die mid-request
process.on('unhandledRejection', (err) => console.error('Unhandled error:', err));

