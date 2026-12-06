/**
 * =====================================================================
 *  OSA ADMIN — ALL EVENTS OF ALL ORGANIZATIONS
 * =====================================================================
 *  Only the OSA admin can open this page (tab "All Events" in the navbar).
 *  The backend returns every event to the OSA account only
 *  (server/src/access.js), so presidents and students never get this list.
 *
 *  Shows: every event, filterable by organization / status, with the
 *  number of evaluations and average rating, and an open/close switch.
 * =====================================================================
 */
import React, { useMemo, useState } from 'react';
import { useEvaluation } from '../../context/EvaluationContext';
import { computeEventStats } from '../../utils/analytics';
import { Calendar, MapPin, Search, Building2, Users, Star, Filter } from 'lucide-react';

export default function AdminAllEvents() {
  const { organizations, events, responses, toggleEventEvaluation } = useEvaluation();

  const [orgFilter, setOrgFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const orgById = useMemo(() => Object.fromEntries(organizations.map(o => [o.id, o])), [organizations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter(e => orgFilter === 'ALL' || e.organizationId === orgFilter)
      .filter(e => statusFilter === 'ALL' || e.status === statusFilter)
      .filter(e => !q || e.title.toLowerCase().includes(q) || (e.venue || '').toLowerCase().includes(q))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [events, orgFilter, statusFilter, search]);

  // Count of events per org for the dropdown
  const countByOrg = useMemo(() => {
    const c = {};
    for (const e of events) c[e.organizationId] = (c[e.organizationId] || 0) + 1;
    return c;
  }, [events]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-100">
          Office of Student Affairs (OSA)
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">All Organization Events</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {events.length} events across {organizations.length} organizations. Only the OSA can see this list.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search event title or venue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-slate-400" />
          <select
            aria-label="Filter by organization"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 cursor-pointer"
          >
            <option value="ALL">All organizations</option>
            {organizations.map(o => (
              <option key={o.id} value={o.id}>{o.shortCode} — {o.name} ({countByOrg[o.id] || 0})</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 cursor-pointer"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active (evaluation open)</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      {/* Events table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Organization</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Date & Venue</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Evaluations</th>
              <th className="px-4 py-3 text-right">Avg rating</th>
              <th className="px-4 py-3 text-right">Evaluation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(evt => {
              const org = orgById[evt.organizationId];
              const stats = computeEventStats(responses, evt.id);
              return (
                <tr key={evt.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${org?.palette?.badge || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                      {org?.shortCode || evt.organizationId}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{evt.title}</div>
                    <div className="text-xs text-slate-500">{evt.category}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400" />{evt.date} • {evt.time}</div>
                    <div className="flex items-center gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5 text-slate-400" />{evt.venue}</div>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700">{evt.status}</td>
                  <td className="px-4 py-3 text-right">
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-400" />{stats.total}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="inline-flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500" />{stats.total ? stats.overallAverage : '—'}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleEventEvaluation(evt.id).catch(() => {})}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        evt.evaluationOpen ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {evt.evaluationOpen ? 'Open' : 'Closed'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">No events match these filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
