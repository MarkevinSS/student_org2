/**
 * =====================================================================
 *  TOP NAVBAR  (shown after login)
 * =====================================================================
 *  - Logo + portal name       → [EDIT: LOGO] BRANDING in src/config/organizationConfig.js
 *  - University name / motto  → [EDIT: UNIVERSITY] UNIVERSITY_CONFIG
 *  - Menu buttons per role    → see the {isStudent && ...}, {isRSO && ...},
 *                               {isUACSC && ...}, {isAdmin && ...} blocks below
 *  - Tab ids must match the ones handled in src/App.jsx
 * =====================================================================
 */
import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useEvaluation } from '../../context/EvaluationContext';
import { ROLES } from '../../data/mockData';
import { UNIVERSITY_CONFIG } from '../../config/organizationConfig';
import { BrandLogo } from '../auth/LoginView';
import OrganizationLogo from './OrganizationLogo';
import { LogOut } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab }) {
  const { currentUser, logout, isAdmin, isUACSC, isRSO, isStudent } = useAuth();
  const { organizations } = useEvaluation();

  // The logged-in president's OWN organization (no fallback to another org)
  const currentOrg = organizations.find(o => o.id === currentUser?.organizationId);

  const getRoleBadge = (role) => {
    switch (role) {
      case ROLES.ADMIN:
      case 'ADMIN':
        return { label: 'University Admin (OSA)', bg: 'bg-rose-100 text-rose-800 border-rose-200' };
      case ROLES.UACSC:
      case 'UACSC_OFFICER':
        return { label: 'UACSC President', bg: 'bg-blue-100 text-blue-900 border-blue-200' };
      case ROLES.RSO:
      case 'RSO_OFFICER':
        return { 
          label: `${currentOrg?.shortCode || 'RSO'} President`, 
          bg: currentOrg?.palette?.badge || 'bg-slate-100 text-slate-800 border-slate-300' 
        };
      case ROLES.STUDENT:
      case 'STUDENT':
        return { label: 'Student Participant', bg: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      default:
        return { label: 'User', bg: 'bg-slate-100 text-slate-800' };
    }
  };

  const badge = getRoleBadge(currentUser?.role);
  const organizationTheme = isRSO && currentOrg?.palette ? {
    '--org-primary': currentOrg.palette.primary,
    '--org-primary-hover': currentOrg.palette.primaryHover,
    '--org-tint': currentOrg.palette.light,
    '--org-border': currentOrg.palette.border,
    '--org-ink': currentOrg.palette.text
  } : undefined;

  return (
    <header style={organizationTheme} className={`portal-themed-header sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs ${isRSO ? 'is-rso-header' : ''}`}>
      {/* Top bar: university name & motto ([EDIT: UNIVERSITY]) */}
      <div className="bg-slate-900 text-slate-300 text-xs px-4 py-2 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-bold text-white tracking-wide">{UNIVERSITY_CONFIG.name}</span>
            <span className="text-amber-400 font-medium italic text-[11px] hidden sm:inline">
              ({UNIVERSITY_CONFIG.motto})
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1.5 pl-3 border-l border-slate-700">
            <span className="text-slate-400 text-[11px]">Backend:</span>
            <span className="text-emerald-400 font-mono text-[11px] font-semibold">Prisma + PostgreSQL</span>
          </div>
        </div>

        {/* (The old "Switch Profile" / "Inspect RSO" dropdowns were removed on purpose:
             they let anyone jump into another organization's dashboard.
             Each user now only sees their own dashboard after logging in.) */}
        {currentUser?.role === 'STUDENT' && currentUser?.program && (
          <span className="text-[11px] text-slate-400">
            Program: <strong className="text-slate-200">{currentUser.program}</strong> • {currentUser.department}
          </span>
        )}
      </div>

      {/* Main Navigation Bar */}
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="portal-header-row flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="portal-brand flex items-center gap-3">
            {/* [EDIT: LOGO] → BRANDING.logoUrl / BRANDING.logoText */}
            {isRSO && currentOrg ? (
              <OrganizationLogo shortCode={currentOrg.shortCode} name={currentOrg.name} className="h-11 w-11 rounded-2xl" />
            ) : isUACSC ? (
              <OrganizationLogo shortCode="UACSC" name="UACSC" className="h-11 w-11 rounded-2xl" />
            ) : (
              <BrandLogo size="w-11 h-11" textSize="text-lg" />
            )}
            <div className="portal-brand-copy">
              <span className="portal-brand-title font-extrabold text-slate-900 tracking-tight text-sm sm:text-base block">
                {isRSO ? `${currentOrg?.name || 'RSO'} Portal` : isUACSC ? 'UACSC Student Council' : isAdmin ? 'OSA Governance' : 'Student Events Portal'}
              </span>
              <span className="portal-brand-subtitle text-[10px] sm:text-xs text-slate-500 font-medium block">
                {isRSO ? `${currentOrg?.shortCode} • ${currentOrg?.college || 'Student Organization'}` : 'University Event Evaluation System'}
              </span>
            </div>
          </div>

          {/* [EDIT: MENU] menu button labels per role are below */}
          <nav className="portal-nav flex items-center gap-1 bg-slate-100/70 p-1 rounded-xl border border-slate-200/60">
            {isStudent && (
              <>
                <button
                  onClick={() => setActiveTab('student_events')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'student_events' || activeTab === 'student_eval_form'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/50'
                  }`}
                >
                  Campus Events
                </button>
                <button
                  onClick={() => setActiveTab('student_my_slips')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'student_my_slips'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/50'
                  }`}
                >
                  My Slips & Certificates
                </button>
                <button
                  onClick={() => setActiveTab('crypto_inspector')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'crypto_inspector'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/50'
                  }`}
                >
                  ECC Playground
                </button>
              </>
            )}

            {isRSO && (
              <>
                <button
                  onClick={() => setActiveTab('rso_dashboard')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'rso_dashboard'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {currentOrg?.shortCode} Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('rso_evaluations')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'rso_evaluations'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Responses & Decryption
                </button>
                <button
                  onClick={() => setActiveTab('rso_action_plans')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'rso_action_plans'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Action Plans
                </button>
                <button
                  onClick={() => setActiveTab('rso_key_vault')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'rso_key_vault'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Key Vault
                </button>
              </>
            )}

            {isUACSC && (
              <>
                <button
                  onClick={() => setActiveTab('uacsc_overview')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'uacsc_overview'
                      ? 'bg-blue-800 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  UACSC Overview
                </button>
                <button
                  onClick={() => setActiveTab('uacsc_rankings')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'uacsc_rankings'
                      ? 'bg-blue-800 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  18 RSOs Standings
                </button>
                <button
                  onClick={() => setActiveTab('uacsc_calendar')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'uacsc_calendar'
                      ? 'bg-blue-800 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Events Calendar
                </button>
              </>
            )}

            {isAdmin && (
              <>
                <button
                  onClick={() => setActiveTab('admin_all_events')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_all_events'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  All Events
                </button>
                <button
                  onClick={() => setActiveTab('admin_governance')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_governance'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  OSA Governance
                </button>
                <button
                  onClick={() => setActiveTab('admin_rso_registry')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_rso_registry'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  RSO Registry (18 Orgs)
                </button>
                <button
                  onClick={() => setActiveTab('admin_templates')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_templates'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Templates
                </button>
                <button
                  onClick={() => setActiveTab('admin_audit_logs')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_audit_logs'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Audit Logs
                </button>
                <button
                  onClick={() => setActiveTab('admin_transitions')}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    activeTab === 'admin_transitions'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  President Handover
                </button>
              </>
            )}
          </nav>

          {/* Current User Badge & Logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end text-right">
              <span className="text-xs font-bold text-slate-800">{currentUser?.name}</span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${badge.bg}`}>
                {badge.label}
              </span>
            </div>
            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shadow-xs">
              {currentUser?.avatar || '👤'}
            </div>

            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200/70 transition-all cursor-pointer flex items-center gap-1 text-xs font-semibold"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

