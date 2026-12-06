/**
 * =====================================================================
 *  VERCEL SERVERLESS ENTRY
 * =====================================================================
 *  On Vercel there is no always-running server. Every request to /api/...
 *  is sent here (see the "rewrites" in vercel.json) and handled by the same
 *  Express app used locally (server/src/app.js).
 *
 *  Environment variables (DATABASE_URL, DIRECT_URL, JWT_SECRET) are set in
 *  Vercel → Project → Settings → Environment Variables, NOT in .env.
 * =====================================================================
 */
import app from '../server/src/app.js';

export default app;
