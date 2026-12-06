/**
 * =====================================================================
 *  APP SHELL — decides WHICH DASHBOARD each user sees
 * =====================================================================
 *  Flow:
 *   1. Not logged in                → Login page (src/components/auth/LoginView.jsx)
 *   2. Student without program yet  → Login page step 2 "What is your program?"
 *   3. Logged in                    → automatically opens the home tab for the role
 *                                     (see getHomeTabForRole below)
 *
 *   ROLE            HOME TAB              COMPONENT
 *   ADMIN (OSA)     admin_governance      components/admin/AdminGovernance.jsx  (+ "All Events" tab)
 *   UACSC_OFFICER   uacsc_overview        components/council/UacscDashboard.jsx
 *   RSO_OFFICER     rso_dashboard         components/officer/RsoDashboard.jsx  (own org ONLY)
 *   STUDENT         student_events        components/student/StudentEventsView.jsx
 *
 *  Each section below only renders for its own role, and the backend only
 *  sends data the user is allowed to see (server/src/access.js).
 * =====================================================================
 */
import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CryptoProvider } from './context/CryptoContext';
import { EvaluationProvider, useEvaluation } from './context/EvaluationContext';
import Navbar from './components/common/Navbar';
import LoginView from './components/auth/LoginView';

// Student Components
import StudentEventsView from './components/student/StudentEventsView';
import EvaluationForm from './components/student/EvaluationForm';
import MySlipsView from './components/student/MySlipsView';

// Officer Components
import RsoDashboard from './components/officer/RsoDashboard';
import EvaluationsListInline from './components/officer/EvaluationsListInline';
import EccKeyVaultPanel from './components/officer/EccKeyVaultPanel';
import ActionPlansPanel from './components/officer/ActionPlansPanel';

// Council Components
import UacscDashboard from './components/council/UacscDashboard';

// Admin Components
import AdminGovernance from './components/admin/AdminGovernance';
import AdminAllEvents from './components/admin/AdminAllEvents';
import AdminPresidentTransition from './components/admin/AdminPresidentTransition';

// Branding (footer) — [EDIT: LOGO] in src/config/organizationConfig.js
import { BRANDING, UNIVERSITY_CONFIG } from './config/organizationConfig';

// Cryptography Playground
import EccPlayground from './components/crypto/EccPlayground';

// [EDIT: REDIRECT] Where each role lands right after login (automatic redirect)
export function getHomeTabForRole(role) {
  switch (role) {
    case 'ADMIN': return 'admin_governance';
    case 'UACSC_OFFICER': return 'uacsc_overview';
    case 'RSO_OFFICER': return 'rso_dashboard';
    case 'STUDENT': return 'student_events';
    default: return null;
  }
}

function FullScreenMessage({ children }) {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white space-y-4 px-6 text-center">
      {children}
    </div>
  );
}

function AppContent() {
  const { currentUser, isLoadingAuth, needsProgram, logout, isStudent, isRSO, isUACSC, isAdmin } = useAuth();
  const { events, organizations, isLoadingData } = useEvaluation();

  // Active Tab
  const [activeTab, setActiveTab] = useState(null);

  // AUTOMATIC REDIRECT: whenever a (different) user logs in, open their home dashboard
  useEffect(() => {
    if (!currentUser) {
      setActiveTab(null);
      return;
    }
    setActiveTab(getHomeTabForRole(currentUser.role));
  }, [currentUser?.id, currentUser?.role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Active Event for evaluation
  const [targetEvent, setTargetEvent] = useState(null);
  const [editingResponse, setEditingResponse] = useState(null);

  // Forget the selected event when the user changes
  useEffect(() => {
    setTargetEvent(null);
    setEditingResponse(null);
  }, [currentUser?.id]);

  // Default target event
  useEffect(() => {
    if (events && events.length > 0 && !targetEvent) {
      if (currentUser?.organizationId) {
        const orgEvt = events.find(e => e.organizationId === currentUser.organizationId);
        setTargetEvent(orgEvt || events[0]);
      } else {
        setTargetEvent(events[0]);
      }
    }
  }, [events, currentUser, targetEvent]);

  const spinner = (text) => (
    <FullScreenMessage>
      <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
      <p className="text-sm font-semibold tracking-wider text-slate-300">{text}</p>
    </FullScreenMessage>
  );

  // Loading screen while verifying token
  if (isLoadingAuth) {
    return spinner(`Loading ${UNIVERSITY_CONFIG.name} Evaluation System...`);
  }

  // Not logged in, OR a student who still has to pick their program → Login page
  if (!currentUser || needsProgram) {
    return <LoginView />;
  }

  // Wait for this user's data to arrive before drawing a dashboard
  if (isLoadingData) {
    return spinner('Loading your dashboard...');
  }

  // A president whose organization cannot be found: show a clear message
  // (never fall back to some other organization's dashboard)
  if ((isRSO || isUACSC) && !organizations.some(o => o.id === currentUser.organizationId)) {
    return (
      <FullScreenMessage>
        <p className="text-lg font-bold">Your organization could not be found.</p>
        <p className="text-sm text-slate-300 max-w-md">
          This account is not linked to an existing organization. Please contact the Office of Student Affairs.
        </p>
        <button onClick={logout} className="px-4 py-2 rounded-xl bg-white text-slate-900 text-sm font-bold cursor-pointer">
          Sign out
        </button>
      </FullScreenMessage>
    );
  }

  const handleStartEvaluation = (event) => {
    setTargetEvent(event);
    setEditingResponse(null);
    setActiveTab('student_eval_form');
  };

  const handleBackToEvents = () => {
    setEditingResponse(null);
    setActiveTab('student_events');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="portal-main flex-1 max-w-screen-2xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        {/* STUDENT VIEWS */}
        {isStudent && (
          <>
            {activeTab === 'student_events' && (
              <StudentEventsView
                onSelectEvent={handleStartEvaluation}
                onViewSlip={(response) => {
                  const evt = events.find(e => e.id === response.eventId) || events[0];
                  setTargetEvent(evt);
                  setEditingResponse(response);
                  setActiveTab('student_eval_form');
                }}
              />
            )}

            {activeTab === 'student_eval_form' && targetEvent && (
              <EvaluationForm
                event={targetEvent}
                editingResponse={editingResponse}
                onBackToEvents={handleBackToEvents}
              />
            )}

            {activeTab === 'student_my_slips' && (
              <MySlipsView
                onSelectSlip={(response) => {
                  const evt = events.find(e => e.id === response.eventId) || events[0];
                  setTargetEvent(evt);
                  setEditingResponse(response);
                  setActiveTab('student_eval_form');
                }}
                onEditSlip={(response) => {
                  const evt = events.find(e => e.id === response.eventId) || events[0];
                  setTargetEvent(evt);
                  setEditingResponse(response);
                  setActiveTab('student_eval_form');
                }}
              />
            )}

            {activeTab === 'crypto_inspector' && (
              <EccPlayground />
            )}
          </>
        )}

        {/* RSO OFFICER VIEWS (Locked to their authorized organization) */}
        {isRSO && (
          <>
            {activeTab === 'rso_dashboard' && (
              <RsoDashboard
                onNavigateToEvaluations={() => setActiveTab('rso_evaluations')}
                onNavigateToKeyVault={() => setActiveTab('rso_key_vault')}
              />
            )}

            {activeTab === 'rso_evaluations' && (
              <EvaluationsListInline />
            )}

            {activeTab === 'rso_action_plans' && (
              <ActionPlansPanel />
            )}

            {activeTab === 'rso_key_vault' && (
              <EccKeyVaultPanel />
            )}
          </>
        )}

        {/* UACSC COUNCIL VIEWS */}
        {isUACSC && (
          <>
            <UacscDashboard
              activeSubTab={
                activeTab === 'uacsc_rankings'
                  ? 'rankings'
                  : activeTab === 'uacsc_calendar'
                  ? 'calendar'
                  : 'overview'
              }
              setActiveSubTab={(sub) => {
                if (sub === 'rankings') setActiveTab('uacsc_rankings');
                else if (sub === 'calendar') setActiveTab('uacsc_calendar');
                else setActiveTab('uacsc_overview');
              }}
            />
          </>
        )}

        {/* UNIVERSITY ADMIN VIEWS (OSA Director oversees OSA, UACSC, and all RSOs) */}
        {isAdmin && activeTab === 'admin_all_events' && <AdminAllEvents />}
        {isAdmin && activeTab === 'admin_transitions' && <AdminPresidentTransition />}
        {isAdmin && activeTab !== 'admin_all_events' && activeTab !== 'admin_transitions' && (
          <>
            <AdminGovernance
              activeSubTab={
                activeTab === 'admin_rso_registry'
                  ? 'registry'
                  : activeTab === 'admin_templates'
                  ? 'templates'
                  : activeTab === 'admin_audit_logs'
                  ? 'audit_logs'
                  : 'overview'
              }
              setActiveSubTab={(sub) => {
                if (sub === 'events') setActiveTab('admin_all_events');
                else if (sub === 'registry') setActiveTab('admin_rso_registry');
                else if (sub === 'templates') setActiveTab('admin_templates');
                else if (sub === 'audit_logs') setActiveTab('admin_audit_logs');
                else setActiveTab('admin_governance');
              }}
            />
          </>
        )}
      </main>

      {/* University Footer */}
      <footer className="mt-auto border-t border-slate-200/80 bg-white py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {/* [EDIT: LOGO] footer texts → BRANDING in src/config/organizationConfig.js */}
            <span className="font-bold text-slate-800">{BRANDING.systemName}</span>
            <span>• {UNIVERSITY_CONFIG.name}</span>
          </div>
          <div className="flex items-center gap-3">
            {/* [EDIT: FOOTER] green badge text below */}
            <span className="text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Zero-Modals • Native NIST P-256 ECC • Prisma ORM PostgreSQL Backend
            </span>
            <span>{BRANDING.footerText}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CryptoProvider>
        <EvaluationProvider>
          <AppContent />
        </EvaluationProvider>
      </CryptoProvider>
    </AuthProvider>
  );
}
