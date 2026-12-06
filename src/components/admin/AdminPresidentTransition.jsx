/**
 * =====================================================================
 *  OSA → PRESIDENT HANDOVER (end of term)
 * =====================================================================
 *  When a president's term is done, OSA gives the organization's OFFICIAL
 *  ACCOUNT to the next president:
 *     1. OSA picks the organization and types the new president's name,
 *        username, email and password.
 *     2. The old president's login stops working immediately.
 *     3. The old president signs up again on the normal "Create Account"
 *        page as a STUDENT and has no access to the organization any more.
 *
 *  Backend: server/src/routes/admin.js  +  server/src/presidency.js
 *  (OSA / role ADMIN only — enforced on the SERVER, not just in this screen)
 * =====================================================================
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '../../services/api';
import { useEvaluation } from '../../context/EvaluationContext';
import {
  Users, Search, UserPlus, Lock, Eye, EyeOff, AlertTriangle, CheckCircle2, ShieldCheck, AlertCircle
} from 'lucide-react';

// Same rules as the server (server/src/presidency.js)
const USERNAME_RULE = /^[a-z0-9._]{4,30}$/;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// Random password with at least one letter and one number
function generatePassword() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = letters + digits;
  const rnd = new Uint32Array(12);
  crypto.getRandomValues(rnd);
  const body = Array.from(rnd.slice(0, 10), n => all[n % all.length]).join('');
  return body + letters[rnd[10] % letters.length] + digits[rnd[11] % digits.length];
}

function validate(form) {
  if (form.name.trim().length < 3) return "Please enter the new president's full name.";
  if (!USERNAME_RULE.test(form.username.trim().toLowerCase())) {
    return 'Username must be 4–30 characters: lowercase letters, numbers, dot (.) or underscore (_).';
  }
  if (!EMAIL_RULE.test(form.email.trim())) return 'Please enter a valid email address.';
  if (form.password.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
    return 'Password must contain at least one letter and one number.';
  }
  if (!form.confirmed) return 'Please tick the confirmation box to continue.';
  return '';
}

export default function AdminPresidentTransition() {
  const { refreshData } = useEvaluation();

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');

  const [openOrgId, setOpenOrgId] = useState(null);   // which row's form is open
  const [form, setForm] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [result, setResult] = useState(null);          // handover slip shown after success
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setRows(await api.admin.getPresidents());
    } catch (err) {
      setLoadError(err.message || 'Could not load the presidents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(r =>
      [r.name, r.shortCode, r.presidentName, r.account?.name, r.account?.username, r.account?.email]
        .some(v => (v || '').toLowerCase().includes(q))
    );
  }, [rows, search]);

  const openForm = (row) => {
    setResult(null);
    setFormError('');
    setShowPassword(false);
    setOpenOrgId(row.organizationId);
    setForm({
      name: '',
      username: row.account?.username || `${row.shortCode.toLowerCase()}.president`,
      email: '',
      password: '',
      title: `${row.shortCode} President`,
      confirmed: false
    });
  };

  const closeForm = () => { setOpenOrgId(null); setForm(null); setFormError(''); };

  const setField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e, row) => {
    e.preventDefault();
    const problem = validate(form);
    if (problem) { setFormError(problem); return; }

    setSaving(true);
    setFormError('');
    try {
      const res = await api.admin.transferPresidency(row.organizationId, {
        name: form.name,
        username: form.username,
        email: form.email,
        password: form.password,
        title: form.title
      });
      // The password is only kept here (in this browser tab) so OSA can hand it over; the server stores only a hash.
      setResult({
        shortCode: res.shortCode,
        orgName: row.name,
        previous: res.previous,
        name: res.account.name,
        username: res.account.username,
        email: res.account.email,
        password: form.password
      });
      closeForm();
      await load();
      refreshData?.();   // other OSA pages show the new president's name
    } catch (err) {
      setFormError(err.message || 'The handover failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const copySlip = async () => {
    if (!result) return;
    const text =
      `${result.orgName} (${result.shortCode}) — official account\n` +
      `President: ${result.name}\nUsername: ${result.username}\nPassword: ${result.password}\nEmail: ${result.email}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ===== Header ===== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">
            <Users className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">President Handover (End of Term)</h2>
            <p className="text-sm text-slate-600">
              When a term is done, give the organization's official account to the next president.
              The previous president's login stops working immediately, and they can register again
              as a normal student.
            </p>
          </div>
        </div>

        <ol className="mt-4 grid sm:grid-cols-3 gap-3 text-xs text-slate-700">
          <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="font-bold text-slate-900">1. Hand over.</span> Pick the organization and enter the new
            president's name, username, email and password.
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="font-bold text-slate-900">2. Old access ends.</span> The previous president is signed
            out and can no longer open the organization's dashboard.
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="font-bold text-slate-900">3. Register as student.</span> The previous president uses
            "Create Account" on the sign-in page with their own student details.
          </li>
        </ol>
      </div>

      {/* ===== Handover slip (after success) ===== */}
      {result && (
        <div role="status" className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-emerald-900">
                Handover complete — {result.shortCode} now belongs to {result.name}
              </h3>
              {result.previous ? (
                <p className="text-sm text-emerald-800 mt-1">
                  <span className="font-semibold">{result.previous.name}</span> (@{result.previous.username}) was signed
                  out and no longer has access. They can now use <span className="font-semibold">Create Account</span> to
                  register as a student.
                </p>
              ) : (
                <p className="text-sm text-emerald-800 mt-1">A new president account was created for this organization.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-4 font-mono text-sm space-y-1.5">
            <div><span className="text-slate-500">Organization: </span>{result.orgName}</div>
            <div><span className="text-slate-500">President: </span>{result.name}</div>
            <div><span className="text-slate-500">Username: </span><b>{result.username}</b></div>
            <div><span className="text-slate-500">Password: </span><b>{result.password}</b></div>
            <div><span className="text-slate-500">Email: </span>{result.email}</div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={copySlip}
              className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 cursor-pointer"
            >
              {copied ? 'Copied!' : 'Copy login details'}
            </button>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-sm font-bold hover:bg-emerald-100 cursor-pointer"
            >
              Done — hide these details
            </button>
          </div>

          <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              The password is shown only here and is not stored in readable form. Give it to the new president privately.
              To read <b>past encrypted evaluations</b>, the new president also needs the organization's Key Vault passphrase
              (the outgoing president knows it too, so share it only with the new president).
            </span>
          </div>
        </div>
      )}

      {/* ===== Search ===== */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search organization, president name, username or email..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
        />
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {loadError}
          <button onClick={load} className="ml-auto underline font-semibold cursor-pointer">Try again</button>
        </div>
      )}

      {/* ===== Organization list ===== */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
        {loading && <div className="p-6 text-sm text-slate-500">Loading organizations...</div>}
        {!loading && filtered.length === 0 && !loadError && (
          <div className="p-6 text-sm text-slate-500">No organizations match your search.</div>
        )}

        {filtered.map((row) => {
          const isOpen = openOrgId === row.organizationId;
          return (
            <div key={row.organizationId} className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold tracking-wide">
                      {row.shortCode}
                    </span>
                    <span className="font-semibold text-slate-900 text-sm truncate">{row.name}</span>
                  </div>
                  {row.account ? (
                    <p className="text-xs text-slate-600 mt-1.5">
                      Current president: <span className="font-semibold text-slate-800">{row.account.name}</span>
                      {' · '}<span className="font-mono">@{row.account.username}</span>
                      {' · '}{row.account.email}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-700 mt-1.5">No president account yet for this organization.</p>
                  )}
                </div>

                {!isOpen && (
                  <button
                    type="button"
                    onClick={() => openForm(row)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-bold hover:bg-rose-700 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    {row.account ? 'End term & hand over' : 'Create president account'}
                  </button>
                )}
              </div>

              {/* ----- Inline form (no popup) ----- */}
              {isOpen && form && (
                <form
                  onSubmit={(e) => handleSubmit(e, row)}
                  className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/40 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-rose-600" />
                    New president for {row.shortCode}
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" /> <span>{formError}</span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Full name
                      <input
                        type="text" value={form.name} autoFocus
                        onChange={(e) => setField('name', e.target.value)}
                        placeholder="e.g. Juan Dela Cruz"
                        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-normal normal-case text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Title
                      <input
                        type="text" value={form.title}
                        onChange={(e) => setField('title', e.target.value)}
                        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-normal normal-case text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Username
                      <input
                        type="text" value={form.username}
                        onChange={(e) => setField('username', e.target.value.toLowerCase())}
                        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-normal normal-case text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                    </label>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Email
                      <input
                        type="email" value={form.email}
                        onChange={(e) => setField('email', e.target.value)}
                        placeholder="new.president@ua.edu.ph"
                        className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-normal normal-case text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Password
                      <div className="mt-1 flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showPassword ? 'text' : 'password'} value={form.password}
                            onChange={(e) => setField('password', e.target.value)}
                            placeholder="At least 8 characters, letters and numbers"
                            autoComplete="new-password"
                            className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono font-normal normal-case text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(v => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => { setField('password', generatePassword()); setShowPassword(true); }}
                          className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                        >
                          Generate
                        </button>
                      </div>
                    </label>
                  </div>

                  <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                    <input
                      type="checkbox" checked={form.confirmed}
                      onChange={(e) => setField('confirmed', e.target.checked)}
                      className="mt-1 w-4 h-4 accent-rose-600"
                    />
                    <span>
                      I confirm that the term of{' '}
                      <b>{row.account ? row.account.name : 'the previous president'}</b> has ended. Their login to{' '}
                      {row.shortCode} will stop working immediately and cannot be undone.
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit" disabled={saving}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      {saving ? 'Saving...' : 'Complete handover'}
                    </button>
                    <button
                      type="button" onClick={closeForm} disabled={saving}
                      className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
