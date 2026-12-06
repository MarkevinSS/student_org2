/**
 * =====================================================================
 *  LOGIN PAGE  (2 steps)
 * =====================================================================
 *  Sign up — "Create an account" link shows the student sign-up form
 *           (src/components/auth/SignUpForm.jsx). After signing up, the
 *           student comes back here with the username filled in.
 *
 *  Step 1 — Sign in (username or email + password)
 *           After login the user is sent AUTOMATICALLY to their dashboard
 *           based on their role (see getHomeTabForRole in src/App.jsx):
 *             OSA admin  → OSA Governance (all organizations & events)
 *             UACSC      → UACSC Council dashboard
 *             President  → their OWN organization dashboard only
 *             Student    → Step 2 below
 *
 *  Step 2 — STUDENTS ONLY: "What is your program?"
 *           The chosen program decides which organizations' events they see
 *           (their college's orgs + UACSC). Program list is in
 *           src/config/organizationConfig.js → PROGRAMS
 *
 *  Texts / logo on this page come from src/config/organizationConfig.js:
 *    UNIVERSITY_CONFIG (name, motto) and BRANDING (logo, portal title, footer)
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  UNIVERSITY_CONFIG,
  BRANDING,
  PROGRAMS,
  INITIAL_ORGANIZATIONS,
  getOrganizationIdsForProgram,
  getOrganizationTagForProgram,
  REGISTRATION,
  getCollegeForProgram
} from '../../config/organizationConfig';
import SignUpForm from './SignUpForm';
import { Lock, User, ArrowRight, AlertCircle, GraduationCap, Building2, LogOut, CheckCircle2 } from 'lucide-react';

// ---------------------------------------------------------------------
// Logo block — shows BRANDING.logoUrl image if set, otherwise BRANDING.logoText
// [EDIT: LOGO] change it in src/config/organizationConfig.js → BRANDING
// ---------------------------------------------------------------------
//  - The image is shown as a circle (fits the round UA seal). For a square logo,
//    change "rounded-full" below to "rounded-xl".
//  - If the image file can't be found, the text box is shown instead of a broken icon.
//    (Check: the file must be in the project's public/ folder, e.g. public/ua_logo.png)
// ---------------------------------------------------------------------
export function BrandLogo({ size = 'w-14 h-14', textSize = 'text-xl' }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (BRANDING.logoUrl && !imageFailed) {
    return (
      <img
        src={BRANDING.logoUrl}
        alt={`${UNIVERSITY_CONFIG.name} logo`}
        className={`${size} rounded-full object-contain bg-white shadow-md`}
        onError={() => {
          console.warn(`Logo not found at "${BRANDING.logoUrl}". Put the file in the public/ folder.`);
          setImageFailed(true);
        }}
      />
    );
  }
  // [EDIT: LOGIN-COLORS] colors of the text logo box (Tailwind classes: from-… via-… to-…)
  return (
    <div className={`${size} rounded-xl bg-gradient-to-tr from-blue-700 via-indigo-700 to-amber-500 text-white flex items-center justify-center font-black ${textSize} shadow-md ring-2 ring-white`}>
      {BRANDING.logoText}
    </div>
  );
}

export default function LoginView() {
  const { login, logout, currentUser, needsProgram, saveProgram } = useAuth();

  // Step 1 state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // If the server ended this login (e.g. OSA handed the account to a new president), say why
  const [error, setError] = useState(() => sessionStorage.getItem('session_notice') || '');
  useEffect(() => { sessionStorage.removeItem('session_notice'); }, []);
  const [success, setSuccess] = useState('');

  // 'signin' or 'signup' (the student sign-up form)
  const [mode, setMode] = useState('signin');

  // Called by SignUpForm after the account is saved → back to Sign In
  const handleRegistered = (newUsername, message) => {
    setMode('signin');
    setUsername(newUsername);
    setPassword('');
    setError('');
    setSuccess(message || 'Account created! You can now sign in.');
  };

  // Step 2 state (pre-select the program the student used last time)
  const [program, setProgram] = useState(currentUser?.program || '');

  const showProgramStep = Boolean(currentUser && needsProgram);

  // Group programs by college for the dropdown
  const programsByCollege = useMemo(() => {
    const groups = {};
    for (const p of PROGRAMS) {
      (groups[p.college] = groups[p.college] || []).push(p);
    }
    return groups;
  }, []);

  // Preview: which orgs this student will see with the chosen program
  const previewOrgs = useMemo(() => {
    if (!getCollegeForProgram(program)) return [];
    const visibleIds = new Set(getOrganizationIdsForProgram(program));
    return INITIAL_ORGANIZATIONS.filter(o => visibleIds.has(o.id));
  }, [program]);

  const handleLogin = async (e) => {
    e?.preventDefault();
    if (!username.trim() || !password) {
      setError('Please enter both your username and password.');
      return;
    }
    setIsLoading(true);
    setError('');
    setSuccess('');
    try {
      const user = await login(username.trim(), password);
      if (user.role === 'STUDENT') setProgram(user.program || '');
      // Redirect to the right dashboard happens automatically in App.jsx
    } catch (err) {
      setError(err.message || 'Invalid username or password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleProgram = async (e) => {
    e?.preventDefault();
    if (!program) {
      setError('Please choose your program.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      await saveProgram(program);
    } catch (err) {
      setError(err.message || 'Could not save your program. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // [EDIT: LOGIN-COLORS] login page background = "from-slate-900 via-indigo-950 to-slate-900" below,
  // Sign In button = "bg-indigo-600 hover:bg-indigo-700"
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex flex-col justify-center items-center px-4 py-12 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full relative z-10 space-y-6">
        {/* ===== Brand Header ([EDIT: UNIVERSITY] / [EDIT: LOGO] in organizationConfig.js) ===== */}
        <div className="text-center space-y-2 flex flex-col items-center">
          <BrandLogo />
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {UNIVERSITY_CONFIG.name}
          </h1>
          <p className="text-amber-300 text-xs sm:text-sm font-medium italic">"{UNIVERSITY_CONFIG.motto}"</p>
          <p className="text-slate-300 text-xs">{BRANDING.portalTitle}</p>
        </div>

        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100/20">
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && !showProgramStep && mode === 'signin' && (
            <div role="status" className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{success} Enter your password to continue.</span>
            </div>
          )}

          {!showProgramStep && mode === 'signup' ? (
            /* ============ STUDENT SIGN-UP (src/components/auth/SignUpForm.jsx) ============ */
            <SignUpForm
              onRegistered={handleRegistered}
              onCancel={() => { setMode('signin'); setError(''); }}
            />
          ) : !showProgramStep ? (
            /* ===================== STEP 1: SIGN IN ===================== */
            <>
              <h2 className="text-lg font-bold text-slate-900 mb-1">Sign in to your account</h2>
              <p className="text-xs text-slate-500 mb-6">
                You will be taken to your own dashboard automatically.
              </p>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-username" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Username or Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="w-4 h-4" />
                    </div>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. ssite.president"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full mt-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* [EDIT: SIGNUP] hidden when REGISTRATION.enabled is false */}
              {REGISTRATION.enabled && (
                <p className="mt-5 text-center text-xs text-slate-500">
                  New student?{' '}
                  <button
                    type="button"
                    onClick={() => { setMode('signup'); setError(''); setSuccess(''); }}
                    className="font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    Create an account
                  </button>
                </p>
              )}
            </>
          ) : (
            /* ============ STEP 2 (STUDENTS): WHAT IS YOUR PROGRAM? ============ */
            <>
              <div className="flex items-center gap-2 mb-1">
                <GraduationCap className="w-5 h-5 text-indigo-600" />
                <h2 className="text-lg font-bold text-slate-900">What is your program?</h2>
              </div>
              <p className="text-xs text-slate-500 mb-5">
                Hi {currentUser?.name?.split(' ')[0] || 'there'}! Choose your program so we can show the events of the
                organizations in your department, together with the UACSC.
              </p>

              <form onSubmit={handleProgram} className="space-y-4">
                <div>
                  <label htmlFor="login-program" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Program
                  </label>
                  <select
                    id="login-program"
                    required
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="" disabled>Select your program...</option>
                    {Object.entries(programsByCollege).map(([college, list]) => (
                      <optgroup key={college} label={college}>
                        {list.map(p => (
                          <option key={p.code} value={p.code}>{p.code} — {p.name}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {/* Preview of the organizations they will see */}
                {previewOrgs.length > 0 && (
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100">
                    <p className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      You will see events from:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {previewOrgs.map(o => (
                        <span key={o.id} className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${o.palette?.badge || 'bg-white text-slate-700 border-slate-200'}`}>
                          {getOrganizationTagForProgram(program, o)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || !program}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>{isLoading ? 'Saving...' : 'Continue to My Events'}</span>
                  {!isLoading && <ArrowRight className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={logout}
                  className="w-full text-xs text-slate-500 hover:text-rose-600 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Not you? Sign out
                </button>
              </form>
            </>
          )}
        </div>

        {/* [EDIT: LOGO] footer text → BRANDING.footerText */}
        <p className="text-center text-xs text-slate-400">{BRANDING.footerText}</p>
      </div>
    </div>
  );
}
