/**
 * =====================================================================
 *  EVALUATION CONTEXT — all dashboard data (orgs, events, slips, plans)
 * =====================================================================
 *  Data is loaded from the backend AFTER login, and the backend only
 *  returns what this user is allowed to see (server/src/access.js):
 *    OSA admin → everything · President → own org · Student → own college + UACSC
 *  When the user logs out, everything is cleared.
 * =====================================================================
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';
import { MOCK_FORM_TEMPLATES } from '../data/mockData';

const EvaluationContext = createContext();

export const EvaluationProvider = ({ children }) => {
  const { currentUser, needsProgram } = useAuth();

  // Start EMPTY (no demo data) — nothing is shown until the backend answers
  const [organizations, setOrganizations] = useState([]);
  const [events, setEvents] = useState([]);
  const [responses, setResponses] = useState([]);
  const [actionPlans, setActionPlans] = useState([]);
  const [formTemplates, setFormTemplates] = useState(MOCK_FORM_TEMPLATES);
  const [isLoadingData, setIsLoadingData] = useState(true);

  // Selected event for quick preview or evaluation
  const [selectedEventId, setSelectedEventId] = useState(null);

  // Load live data from Backend API
  const refreshData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [orgsRes, evtsRes, respsRes, plansRes] = await Promise.allSettled([
        api.organizations.getAll(),
        api.events.getAll(),
        api.evaluations.getAll(),
        api.actionPlans.getAll()
      ]);

      if (orgsRes.status === 'fulfilled' && Array.isArray(orgsRes.value)) {
        setOrganizations(orgsRes.value);
      }
      if (evtsRes.status === 'fulfilled' && Array.isArray(evtsRes.value)) {
        setEvents(evtsRes.value);
      }
      if (respsRes.status === 'fulfilled' && Array.isArray(respsRes.value)) {
        setResponses(respsRes.value);
      }
      if (plansRes.status === 'fulfilled' && Array.isArray(plansRes.value)) {
        setActionPlans(plansRes.value);
      }
    } catch (err) {
      console.warn('Backend API sync notice:', err.message);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Reload whenever a different user logs in (or a student picks a program).
  // Clear everything on logout so the next person sees nothing from the last one.
  useEffect(() => {
    if (!currentUser || needsProgram) {
      setOrganizations([]);
      setEvents([]);
      setResponses([]);
      setActionPlans([]);
      setIsLoadingData(true); // nothing loaded yet for the next user
      return;
    }
    refreshData();
  }, [currentUser?.id, currentUser?.program, needsProgram, refreshData]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check if a student has already submitted for this event (Duplicate prevention)
  const hasStudentEvaluated = (studentId, eventId, excludeResponseId = null) => {
    if (!studentId || !eventId) return false;
    return responses.some(
      r => r.eventId === eventId && r.studentId === studentId && !r.isAnonymous && r.id !== excludeResponseId
    );
  };

  // ==========================================
  // EVALUATION SUBMISSIONS CRUD
  // ==========================================

  // CREATE: Submit a new evaluation
  const submitEvaluation = async (evaluationPayload) => {
    try {
      const newResponse = await api.evaluations.submit(evaluationPayload);
      setResponses(prev => [newResponse, ...prev.filter(r => r.id !== newResponse.id)]);
      return newResponse;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // UPDATE: Edit an existing evaluation
  const updateEvaluation = async (responseId, updatedPayload) => {
    try {
      const updatedResponse = await api.evaluations.update(responseId, updatedPayload);
      setResponses(prev => prev.map(r => (r.id === responseId ? updatedResponse : r)));
      return updatedResponse;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // DELETE: Withdraw or remove an evaluation
  const deleteEvaluation = async (responseId) => {
    setResponses(prev => prev.filter(r => r.id !== responseId));
    try {
      await api.evaluations.delete(responseId);
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // Update response action plan review status or officer remarks
  const updateResponseActionStatus = async (responseId, status, officerRemarks = null) => {
    setResponses(prev => prev.map(r => {
      if (r.id === responseId) {
        return {
          ...r,
          actionPlanStatus: status,
          ...(officerRemarks !== null ? { officerRemarks } : {})
        };
      }
      return r;
    }));

    try {
      await api.evaluations.updateStatus(responseId, status, officerRemarks);
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // ==========================================
  // EVENTS CRUD
  // ==========================================

  // CREATE: Add new event
  const addEvent = async (eventData) => {
    try {
      const created = await api.events.create(eventData);
      setEvents(prev => [created, ...prev.filter(e => e.id !== created.id)]);
      return created;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // UPDATE: Update existing event
  const updateEvent = async (eventId, updatedFields) => {
    setEvents(prev => prev.map(e => {
      if (e.id !== eventId) return e;
      const merged = { ...e, ...updatedFields };
      if (updatedFields.evaluationOpen !== undefined) {
        merged.status = merged.status === 'COMPLETED' ? 'COMPLETED' : (updatedFields.evaluationOpen ? 'ACTIVE' : 'UPCOMING');
      }
      return merged;
    }));
    try {
      const updated = await api.events.update(eventId, updatedFields);
      setEvents(prev => prev.map(e => (e.id === eventId ? updated : e)));
      return updated;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // DELETE: Delete an event
  const deleteEvent = async (eventId) => {
    setEvents(prev => prev.filter(e => e.id !== eventId));
    setResponses(prev => prev.filter(r => r.eventId !== eventId));
    setActionPlans(prev => prev.filter(p => p.eventId !== eventId));

    try {
      await api.events.delete(eventId);
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // Toggle evaluation open/close status
  const toggleEventEvaluation = async (eventId) => {
    setEvents(prev => prev.map(e => {
      if (e.id !== eventId) return e;
      const nextState = !e.evaluationOpen;
      return {
        ...e,
        evaluationOpen: nextState,
        status: e.status === 'COMPLETED' ? 'COMPLETED' : (nextState ? 'ACTIVE' : 'UPCOMING')
      };
    }));
    try {
      const updated = await api.events.toggle(eventId);
      setEvents(prev => prev.map(e => (e.id === eventId ? updated : e)));
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // ==========================================
  // ORGANIZATIONS CRUD
  // ==========================================

  const addOrganization = async (orgData) => {
    try {
      const created = await api.organizations.create(orgData);
      setOrganizations(prev => [...prev.filter(o => o.id !== created.id), created]);
      return created;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  const updateOrganization = async (orgId, updatedFields) => {
    setOrganizations(prev => prev.map(o => (o.id === orgId ? { ...o, ...updatedFields } : o)));
    try {
      const updated = await api.organizations.update(orgId, updatedFields);
      setOrganizations(prev => prev.map(o => (o.id === orgId ? updated : o)));
      return updated;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  const deleteOrganization = async (orgId) => {
    setOrganizations(prev => prev.filter(o => o.id !== orgId));
    setEvents(prev => prev.filter(e => e.organizationId !== orgId));
    try {
      await api.organizations.delete(orgId);
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // ==========================================
  // ACTION PLANS CRUD
  // ==========================================

  const addActionPlan = async (planData) => {
    try {
      const created = await api.actionPlans.create(planData);
      setActionPlans(prev => [created, ...prev.filter(p => p.id !== created.id)]);
      return created;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  const updateActionPlan = async (planId, updatedFields) => {
    setActionPlans(prev => prev.map(p => (p.id === planId ? { ...p, ...updatedFields } : p)));
    try {
      const updated = await api.actionPlans.update(planId, updatedFields);
      setActionPlans(prev => prev.map(p => (p.id === planId ? updated : p)));
      return updated;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  const updateActionPlanStatus = async (planId, status) => {
    setActionPlans(prev => prev.map(p => (p.id === planId ? { ...p, status } : p)));
    try {
      const updated = await api.actionPlans.updateStatus(planId, status);
      setActionPlans(prev => prev.map(p => (p.id === planId ? updated : p)));
      return updated;
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  const deleteActionPlan = async (planId) => {
    setActionPlans(prev => prev.filter(p => p.id !== planId));
    try {
      await api.actionPlans.delete(planId);
    } catch (err) {
      // Server refused or is offline → reload real data and show the error
      console.warn('API notice:', err.message);
      refreshData();
      throw err;
    }
  };

  // Re-load everything from the database
  const resetToDefaultData = () => refreshData();

  return (
    <EvaluationContext.Provider
      value={{
        organizations,
        events,
        responses,
        actionPlans,
        formTemplates,
        selectedEventId,
        setSelectedEventId,
        hasStudentEvaluated,
        refreshData,
        isLoadingData,
        // Evaluations CRUD
        submitEvaluation,
        updateEvaluation,
        deleteEvaluation,
        updateResponseActionStatus,
        // Events CRUD
        addEvent,
        updateEvent,
        deleteEvent,
        toggleEventEvaluation,
        // Organizations CRUD
        addOrganization,
        updateOrganization,
        deleteOrganization,
        // Action Plans CRUD
        addActionPlan,
        updateActionPlan,
        updateActionPlanStatus,
        deleteActionPlan,
        // Utilities
        resetToDefaultData
      }}
    >
      {children}
    </EvaluationContext.Provider>
  );
};

export const useEvaluation = () => useContext(EvaluationContext);
