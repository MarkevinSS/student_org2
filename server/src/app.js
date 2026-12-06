/**
 * =====================================================================
 *  EXPRESS APP (all API routes) — shared by:
 *    • server/src/server.js  → local development (npm run dev, port 5000)
 *    • api/index.js          → Vercel serverless function (production)
 *  Add new routes HERE so they work in both places.
 * =====================================================================
 */
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import orgRoutes from './routes/organizations.js';
import eventRoutes from './routes/events.js';
import evalRoutes from './routes/evaluations.js';
import actionPlanRoutes from './routes/actionPlans.js';
import cryptoRoutes from './routes/crypto.js';
import adminRoutes from './routes/admin.js';
import { prisma } from './db.js';

const app = express();

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));

// Health check — open https://<your-site>/api/health to test the deployment.
// "database": "connected" + "accounts" > 0 means everything is set up.
app.get('/api/health', async (req, res) => {
  let database = 'connected';
  let accounts = null;
  try {
    accounts = await prisma.user.count();
  } catch (err) {
    database = 'ERROR: ' + (err.message || '').split('\n').filter(Boolean).slice(-1)[0];
  }
  res.status(database === 'connected' ? 200 : 500).json({
    status: 'online',
    system: 'University of the Assumption — StudEval Backend',
    database,
    accounts,
    jwtSecretSet: Boolean(process.env.JWT_SECRET),
    time: new Date().toISOString()
  });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/organizations', orgRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/evaluations', evalRoutes);
app.use('/api/action-plans', actionPlanRoutes);
app.use('/api/crypto', cryptoRoutes);
app.use('/api/admin', adminRoutes); // OSA only: president handover

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error: ' + (err.message || 'Unknown') });
});

export default app;
