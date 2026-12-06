/**
 * =====================================================================
 *  AUTH ROUTES  (/api/auth/...)
 * =====================================================================
 *  POST /api/auth/login        → username/email + password → { token, user }
 *  GET  /api/auth/me           → the logged-in user's profile
 *  PUT  /api/auth/me/program   → STUDENT saves the program they picked after login
 *  GET  /api/auth/accounts     → list of all accounts (OSA ADMIN ONLY)
 *  POST /api/auth/register     → a STUDENT creates their own account (sign-up page)
 *
 *  The `user.role` returned at login decides which dashboard opens
 *  (see src/App.jsx → getHomeTabForRole).
 * =====================================================================
 */
import express from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../db.js';
import { generateToken, authenticateToken, requireRoles } from '../middleware/auth.js';
import { PROGRAMS, REGISTRATION, getCollegeForProgram } from '../../../src/config/organizationConfig.js';

const router = express.Router();

// Never send the password hash to the browser
const safe = (user) => {
  if (!user) return null;
  const { password: _ignored, ...rest } = user;
  return rest;
};

// ---------------------------------------------------------------------
// LOGIN
// ---------------------------------------------------------------------
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const login = String(username).trim().toLowerCase();

    // Lookup user by username OR email
    const user = await prisma.user.findFirst({
      where: { OR: [{ username: login }, { email: login }] }
    });

    // Passwords are stored as bcrypt hashes (see server/src/seed.js).
    // (The old "plain text password" shortcut was removed: it let someone
    //  log in by sending the stored hash itself.)
    const passwordMatches = user ? await bcrypt.compare(String(password), user.password).catch(() => false) : false;

    if (!user || !passwordMatches) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    res.json({ token: generateToken(user), user: safe(user) });
  } catch (err) {
    console.error('Login error:', err);
    // Show setup problems (missing JWT_SECRET / database) clearly instead of a generic message
    const setupProblem = /JWT_SECRET|database|DATABASE_URL|connect/i.test(err.message || '');
    res.status(500).json({ error: setupProblem ? err.message.split('\n')[0] : 'Internal server error during login' });
  }
});

// ---------------------------------------------------------------------
// STUDENT SIGN-UP  ([EDIT: SIGNUP] rules live in src/config/organizationConfig.js)
// Always creates a STUDENT. The student then signs in normally.
// ---------------------------------------------------------------------
const USERNAME_RULE = /^[a-z0-9._]{4,30}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];

router.post('/register', async (req, res) => {
  try {
    if (!REGISTRATION.enabled) {
      return res.status(403).json({ error: 'Student sign-up is currently closed. Please contact the OSA.' });
    }

    const body = req.body || {};
    const name = String(body.name || '').trim().replace(/\s+/g, ' ');
    const username = String(body.username || '').trim().toLowerCase();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const studentId = String(body.studentId || '').trim();
    const program = String(body.program || '');
    const yearLevel = String(body.yearLevel || '');

    // ---- Validation (each message is shown on the sign-up form) ----
    if (name.length < 3) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!USERNAME_RULE.test(username)) {
      return res.status(400).json({ error: 'Username must be 4–30 characters: lowercase letters, numbers, dot (.) or underscore (_).' });
    }
    if (!EMAIL_RULE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (REGISTRATION.allowedEmailDomains.length &&
        !REGISTRATION.allowedEmailDomains.some(d => email.endsWith('@' + d))) {
      return res.status(400).json({ error: 'Please use your school email (' + REGISTRATION.allowedEmailDomains.map(d => '@' + d).join(' or ') + ').' });
    }
    if (password.length < REGISTRATION.minPasswordLength) {
      return res.status(400).json({ error: `Password must be at least ${REGISTRATION.minPasswordLength} characters.` });
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({ error: 'Password must contain at least one letter and one number.' });
    }
    if (!/^[A-Za-z0-9-]{4,20}$/.test(studentId)) {
      return res.status(400).json({ error: 'Please enter your student ID number (e.g. 2023-10492).' });
    }
    const college = getCollegeForProgram(program);
    if (!college) return res.status(400).json({ error: 'Please choose your program.' });
    if (!YEAR_LEVELS.includes(yearLevel)) return res.status(400).json({ error: 'Please choose your year level.' });

    // ---- Duplicates ----
    const taken = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }, { studentId }] },
      select: { username: true, email: true, studentId: true }
    });
    if (taken) {
      const what = taken.username === username ? 'username' : taken.email === email ? 'email' : 'student ID';
      return res.status(409).json({ error: `That ${what} is already registered. Try signing in instead.` });
    }

    await prisma.user.create({
      data: {
        id: 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        username,
        email,
        name,
        password: await bcrypt.hash(password, 10),
        role: 'STUDENT',           // sign-up can never create a president or admin
        organizationId: null,
        studentId,
        program,
        department: college,
        yearLevel,
        avatar: '🎓',
        title: 'Student'
      }
    });

    res.status(201).json({ message: 'Account created! You can now sign in.', username });
  } catch (err) {
    // Unique constraint hit at the same moment by someone else
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'That username or email is already registered.' });
    }
    console.error('Register error:', err);
    // Show SETUP problems clearly on the sign-up form (instead of a vague message).
    // NOTE: use status 500 (not 502/503/504): the website treats those as "backend not running".
    if (err.name === 'PrismaClientInitializationError' || ['P1000', 'P1001', 'P1002', 'P1017'].includes(err.code)) {
      return res.status(500).json({
        error: 'The server cannot reach the database. Check DATABASE_URL / DIRECT_URL in the .env file and that the database is running.'
      });
    }
    if (['P2021', 'P2022'].includes(err.code)) {
      return res.status(500).json({
        error: 'The database tables are missing or outdated. Stop the server and run: npm run db:push  then  npm run seed'
      });
    }
    res.status(500).json({ error: 'Could not create the account. Please try again.' });
  }
});

// ---------------------------------------------------------------------
// CURRENT USER
// ---------------------------------------------------------------------
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(safe(user));
  } catch (err) {
    console.error('Fetch me error:', err);
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
});

// ---------------------------------------------------------------------
// STUDENT PROGRAM (asked right after a student logs in)
// Saves the program code + its college as the student's department.
// ---------------------------------------------------------------------
router.put('/me/program', authenticateToken, requireRoles('STUDENT'), async (req, res) => {
  try {
    const { program } = req.body || {};
    const college = getCollegeForProgram(program);
    if (!college) {
      return res.status(400).json({
        error: 'Unknown program. Choose one of: ' + PROGRAMS.map(p => p.code).join(', ')
      });
    }
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { program, department: college }
    });
    res.json(safe(updated));
  } catch (err) {
    console.error('Save program error:', err);
    res.status(500).json({ error: 'Failed to save program' });
  }
});

// ---------------------------------------------------------------------
// ACCOUNT LIST — OSA admin only (was public before, which exposed every
// president's username to anyone who opened the site)
// ---------------------------------------------------------------------
router.get('/accounts', authenticateToken, requireRoles('ADMIN'), async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true, username: true, name: true, email: true, role: true,
        organizationId: true, title: true, avatar: true, adviser: true,
        studentId: true, department: true, program: true, yearLevel: true
      },
      orderBy: { role: 'asc' }
    });
    res.json(users);
  } catch (err) {
    console.error('Fetch accounts error:', err);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

export default router;
