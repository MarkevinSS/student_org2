/**
 * =====================================================================
 *  STUDENT SIGN-UP FORM  ("Create an account" on the login page)
 * =====================================================================
 *  - Creates a STUDENT account only (presidents/OSA can't sign up).
 *  - Saved in the database by POST /api/auth/register
 *    (server/src/routes/auth.js → "STUDENT SIGN-UP").
 *  - After success the student is sent back to the Sign In form with
 *    their username already filled in.
 *
 *  [EDIT: SIGNUP] Rules (on/off, allowed email domains, password length):
 *     src/config/organizationConfig.js → REGISTRATION
 *  Programs in the dropdown: PROGRAMS in the same file.
 * =====================================================================
 */
import React, { useMemo, useState } from 'react';
import { api } from '../../services/api';
import { PROGRAMS, REGISTRATION } from '../../config/organizationConfig';
import { AlertCircle, ArrowLeft, UserPlus, Eye, EyeOff } from 'lucide-react';

const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];

const inputClass =
  'w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all';
const labelClass = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';

export default function SignUpForm({ onRegistered, onCancel }) {
  const [form, setForm] = useState({
    name: '', username: '', email: '', studentId: '',
    program: '', yearLevel: '', password: '', confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => {
    const value = key === 'username' ? e.target.value.toLowerCase().replace(/\s/g, '') : e.target.value;
    setForm(f => ({ ...f, [key]: value }));
    setError('');
  };

  const programsByCollege = useMemo(() => {
    const groups = {};
    for (const p of PROGRAMS) (groups[p.college] = groups[p.college] || []).push(p);
    return groups;
  }, []);

  // Checks done in the browser first (the server checks everything again)
  const validate = () => {
    if (form.name.trim().length < 3) return 'Please enter your full name.';
    if (!/^[a-z0-9._]{4,30}$/.test(form.username)) {
      return 'Username must be 4–30 characters: lowercase letters, numbers, dot (.) or underscore (_).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Please enter a valid email address.';
    if (!/^[A-Za-z0-9-]{4,20}$/.test(form.studentId.trim())) return 'Please enter your student ID number (letters, numbers or dash, 4–20 characters, e.g. 2023-10492).';
    if (!form.program) return 'Please choose your program.';
    if (!form.yearLevel) return 'Please choose your year level.';
    if (form.password.length < REGISTRATION.minPasswordLength) {
      return `Password must be at least ${REGISTRATION.minPasswordLength} characters.`;
    }
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return 'Password must contain at least one letter and one number.';
    }
    if (form.password !== form.confirmPassword) return 'Passwords do not match.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setIsLoading(true);
    try {
      const { confirmPassword: _skip, ...data } = form;
      const res = await api.auth.register({ ...data, name: data.name.trim(), email: data.email.trim(), studentId: data.studentId.trim() });
      onRegistered(res.username, res.message);
    } catch (err) {
      setError(err.message || 'Could not create the account. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const emailHint = REGISTRATION.allowedEmailDomains.length
    ? `Use your school email (${REGISTRATION.allowedEmailDomains.map(d => '@' + d).join(' or ')})`
    : 'e.g. juan.delacruz@ua.edu.ph';

  return (
    <>
      <div className="flex items-center gap-2 mb-1">
        <UserPlus className="w-5 h-5 text-indigo-600" />
        <h2 className="text-lg font-bold text-slate-900">Create a student account</h2>
      </div>
      <p className="text-xs text-slate-500 mb-5">
        For students only. Organization presidents get their accounts from the OSA.
      </p>

      {error && (
        <div role="alert" className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label htmlFor="su-name" className={labelClass}>Full name</label>
          <input id="su-name" autoComplete="name" value={form.name} onChange={set('name')}
            placeholder="Juan M. Dela Cruz" className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="su-username" className={labelClass}>Username</label>
            <input id="su-username" autoComplete="username" value={form.username} onChange={set('username')}
              placeholder="juan.delacruz" className={inputClass} />
          </div>
          <div>
            <label htmlFor="su-studentid" className={labelClass}>Student ID</label>
            <input id="su-studentid" value={form.studentId} onChange={set('studentId')}
              placeholder="2023-10492" className={inputClass} />
          </div>
        </div>

        <div>
          <label htmlFor="su-email" className={labelClass}>Email</label>
          <input id="su-email" type="email" autoComplete="email" value={form.email} onChange={set('email')}
            placeholder={emailHint} className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="su-program" className={labelClass}>Program</label>
            <select id="su-program" value={form.program} onChange={set('program')} className={`${inputClass} cursor-pointer`}>
              <option value="" disabled>Select...</option>
              {Object.entries(programsByCollege).map(([college, list]) => (
                <optgroup key={college} label={college}>
                  {list.map(p => <option key={p.code} value={p.code}>{p.code} — {p.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="su-year" className={labelClass}>Year level</label>
            <select id="su-year" value={form.yearLevel} onChange={set('yearLevel')} className={`${inputClass} cursor-pointer`}>
              <option value="" disabled>Select...</option>
              {YEAR_LEVELS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="su-password" className={labelClass}>Password</label>
          <div className="relative">
            <input id="su-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              value={form.password} onChange={set('password')}
              placeholder={`At least ${REGISTRATION.minPasswordLength} characters, with a number`} className={`${inputClass} pr-10`} />
            <button type="button" onClick={() => setShowPassword(s => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="su-confirm" className={labelClass}>Confirm password</label>
          <input id="su-confirm" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
            value={form.confirmPassword} onChange={set('confirmPassword')}
            placeholder="Type the password again" className={inputClass} />
        </div>

        <button type="submit" disabled={isLoading}
          className="w-full mt-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
          {isLoading ? 'Creating account...' : 'Create Account'}
        </button>

        <button type="button" onClick={onCancel}
          className="w-full text-xs text-slate-500 hover:text-indigo-700 flex items-center justify-center gap-1 cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" />
          Already have an account? Sign in
        </button>
      </form>
    </>
  );
}
