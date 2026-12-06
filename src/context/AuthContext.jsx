/**
 * =====================================================================
 *  AUTH CONTEXT — who is logged in
 * =====================================================================
 *  Provides to every component (via useAuth()):
 *    currentUser        → the logged-in user (from the backend)
 *    login / logout
 *    needsProgram       → true for a STUDENT who still has to answer
 *                         "What is your program?" in this session
 *    saveProgram(code)  → saves the student's program (backend decides
 *                         which orgs they can see from it)
 *    isStudent / isRSO / isUACSC / isAdmin  → role flags
 *
 *  NOTE: There is intentionally NO "switch profile" feature anymore.
 *  Each person must log in with their own account, so a president can
 *  never jump into another organization's dashboard.
 * =====================================================================
 */
import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { ROLES } from '../data/mockData';

const AuthContext = createContext();

// sessionStorage key: student already answered the program question this session
const PROGRAM_CONFIRMED_KEY = 'program_confirmed';

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [programConfirmed, setProgramConfirmed] = useState(
    () => sessionStorage.getItem(PROGRAM_CONFIRMED_KEY) === 'yes'
  );

  // On page load: if a token is saved, ask the backend who it belongs to
  useEffect(() => {
    async function initAuth() {
      const token = localStorage.getItem('auth_token');
      if (token) {
        try {
          const user = await api.auth.me();
          setCurrentUser(user);
        } catch {
          localStorage.removeItem('auth_token');
          setCurrentUser(null);
        }
      }
      setIsLoadingAuth(false);
    }
    initAuth();
  }, []);

  // Login: the backend returns { token, user }. user.role decides the dashboard (see App.jsx)
  const login = async (username, password) => {
    const res = await api.auth.login(username, password);
    localStorage.setItem('auth_token', res.token);
    // A student must answer the program question on every new login
    sessionStorage.removeItem(PROGRAM_CONFIRMED_KEY);
    setProgramConfirmed(false);
    setCurrentUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    sessionStorage.removeItem(PROGRAM_CONFIRMED_KEY);
    setProgramConfirmed(false);
    setCurrentUser(null);
  };

  // Student picked a program → save it on the backend, then open the dashboard
  const saveProgram = async (programCode) => {
    const updated = await api.auth.saveProgram(programCode);
    setCurrentUser(updated);
    sessionStorage.setItem(PROGRAM_CONFIRMED_KEY, 'yes');
    setProgramConfirmed(true);
    return updated;
  };

  const role = currentUser?.role;
  const isStudent = role === ROLES.STUDENT;
  const isAdmin = role === ROLES.ADMIN;
  const isUACSC = role === ROLES.UACSC;
  const isRSO = role === ROLES.RSO;
  const isOfficer = isRSO || isUACSC;

  // UI-only helper (the real check is on the server: server/src/access.js)
  const canAccessOrgData = (organizationId) => {
    if (!currentUser) return false;
    if (isAdmin) return true;
    if ((isRSO || isUACSC) && currentUser.organizationId === organizationId) return true;
    return false;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoadingAuth,
        login,
        logout,
        saveProgram,
        needsProgram: isStudent && (!programConfirmed || !currentUser?.program),
        canAccessOrgData,
        isStudent,
        isAdmin,
        isUACSC,
        isRSO,
        isOfficer
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
