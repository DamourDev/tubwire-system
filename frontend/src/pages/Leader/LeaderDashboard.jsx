/**
 * LeaderDashboard — unified administrative console (Screen 4 of stitch_design.html)
 *
 * Fixes applied:
 * - Text overflow: truncate + line-clamp on metric labels and issue titles
 * - Card sizing: consistent min-height, responsive font sizes
 * - Escalate button: calls POST /api/issues/:id/re-escalate with a feedback note
 * - Status update: fixed PATCH → PUT to match issueRoutes.js
 * - Issue list: visible on desktop via a proper left panel column
 * - Stats: now fetches from /api/issues/stats (escalated count added)
 * - Notes: sends { textNote } matching the backend addNote controller
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import StatusBadge from '../../components/common/StatusBadge';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';

/* ── Metric widget ────────────────────────────────────── */
function MetricWidget({ label, value, accent, icon }) {
  return (
    <div className={`p-3 rounded-xl border shadow-sm flex flex-col justify-between min-h-24 ${accent}`}>
      <div className="flex items-start justify-between gap-1 mb-1">
        <span className="font-sans font-semibold text-xs sm:text-label-sm leading-tight line-clamp-2" title={label}>
          {label}
        </span>
        <span className="material-symbols-outlined icon-fill opacity-50 shrink-0" style={{ fontSize: '18px' }}>
          {icon}
        </span>
      </div>
      <span className="font-display font-bold text-xl sm:text-headline-md mt-auto truncate" title={value?.toLocaleString() || ''}>
        {value !== null && value !== undefined ? value.toLocaleString() : '—'}
      </span>
    </div>
  );
}

/* ── Skeleton metric ──────────────────────────────────── */
function MetricSkeleton() {
  return <div className="p-3 rounded-xl border border-outline-variant min-h-24 animate-pulse bg-surface-container" />;
}

/* ── Timeline message bubble ──────────────────────────── */
function TimelineItem({ note, isLast }) {
  const { authorRole = '', authorName = '', textNote = '', content = '', createdAt, timestamp } = note;
  const isLeader = authorRole.toLowerCase().includes('leader') || authorRole.toLowerCase().includes('admin');
  const initials = authorName
    ? authorName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';
  const time = (createdAt || timestamp)
    ? new Date(createdAt || timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const bodyText = textNote || content || '';

  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center shrink-0">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-label-sm
          ${isLeader ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-on-surface-variant'}`}>
          {isLeader ? initials : <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>person</span>}
        </div>
        {!isLast && <div className="w-0.5 flex-1 bg-outline-variant mt-2" />}
      </div>

      <div className={`rounded-lg rounded-tl-none border border-outline-variant p-3 grow mb-3
        ${isLeader ? 'bg-surface-container-low' : 'bg-surface-bright'}`}>
        <div className="flex justify-between items-baseline mb-1 gap-2">
          <span className={`text-label-sm font-semibold truncate ${isLeader ? 'text-primary' : 'text-on-surface-variant'}`}>
            [{authorRole || 'System'}] {authorName}
          </span>
          <span className="text-label-sm text-on-surface-variant ml-2 shrink-0">{time}</span>
        </div>
        <p className="text-sm text-on-background leading-snug">{bodyText}</p>
      </div>
    </div>
  );
}

/* ── Escalate Modal ───────────────────────────────────── */
function EscalateModal({ issue, onClose, onSuccess }) {
  const [feedbackNote, setFeedbackNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!feedbackNote.trim()) {
      setError('Please provide a reason for escalation.');
      return;
    }
    setLoading(true);
    try {
      await api.post(`/issues/${issue._id ?? issue.id}/re-escalate`, { feedbackNote: feedbackNote.trim() });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Escalation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-surface-container-lowest rounded-3xl shadow-2xl border border-outline-variant w-full max-w-md p-lg">
        <div className="flex items-center justify-between mb-md">
          <h2 className="font-display font-semibold text-headline-sm text-on-background">
            Escalate Issue
          </h2>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p className="text-sm text-on-surface-variant mb-md">
          Escalating <span className="font-semibold text-on-background">"{issue.title}"</span> to the higher jurisdiction level.
          Please provide a reason.
        </p>

        <form onSubmit={handleSubmit} className="space-y-md">
          <textarea
            rows={3}
            placeholder="Describe why this issue needs escalation…"
            value={feedbackNote}
            onChange={(e) => setFeedbackNote(e.target.value)}
            className="w-full rounded-xl border border-outline-variant bg-surface-container px-4 py-3
                       font-sans text-sm text-on-background resize-none
                       focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          {error && (
            <p className="text-sm text-error flex items-center gap-1">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }}>error</span>
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-full border border-outline-variant text-on-surface font-semibold text-sm hover:bg-surface-container transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 rounded-full bg-error text-on-error font-semibold text-sm
                         hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {loading ? 'Escalating…' : 'Escalate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main dashboard ───────────────────────────────────── */
export default function LeaderDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? ''; // '' = overview, 'reports', 'escalated'

  const [stats, setStats]                   = useState({ total: null, pending: null, solved: null, escalated: null });
  const [sectors, setSectors]               = useState([]);
  const [activeSector, setActiveSector]     = useState('All');
  const [issues, setIssues]                 = useState([]);
  const [selectedIssue, setSelectedIssue]   = useState(null);
  const [notes, setNotes]                   = useState([]);
  const [newNote, setNewNote]               = useState('');
  const [statusValue, setStatusValue]       = useState('');
  const [loading, setLoading]               = useState(true);
  const [sendingNote, setSendingNote]       = useState(false);
  const [sidebarOpen, setSidebarOpen]       = useState(false);
  const [escalateModal, setEscalateModal]   = useState(null);
  const timelineRef = useRef(null);

  // Fetch stats
  useEffect(() => {
    api.get('/issues/stats').then(({ data }) => {
      const d = data?.data ?? data;
      setStats({
        total:    d.total     ?? 0,
        pending:  d.pending   ?? 0,
        solved:   d.solved    ?? 0,
        escalated: d.escalated ?? 0,
      });
    }).catch(() => setStats({ total: 0, pending: 0, solved: 0, escalated: 0 }));
  }, []);

  // Fetch sectors for filter chips
  useEffect(() => {
    api.get('/locations/sectors', { params: { parent: user?.assignedLocationId } })
      .then(({ data }) => setSectors(Array.isArray(data) ? data : []))
      .catch(() => setSectors([]));
  }, [user]);

  // Fetch issues when filter changes
  const fetchIssues = useCallback(async () => {
    setLoading(true);
    const params = {};
    if (activeSector !== 'All') params.sector = activeSector;
    try {
      const { data } = await api.get('/issues', { params });
      const rawList = Array.isArray(data) ? data : (data?.data?.issues ?? data?.issues ?? []);
      setIssues(rawList);
      if (rawList.length > 0 && !selectedIssue) {
        setSelectedIssue(rawList[0]);
        setStatusValue(rawList[0].status ?? 'Pending');
      }
    } catch {
      setIssues([]);
    } finally {
      setLoading(false);
    }
  }, [activeSector]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchIssues(); }, [fetchIssues]);

  // Filter issues based on active tab from URL
  const filteredIssues = useMemo(() => {
    if (activeTab === 'escalated') {
      return issues.filter((i) => i.status === 'Reported to Higher Level');
    }
    // 'reports' and overview show all issues
    return issues;
  }, [issues, activeTab]);

  // Fetch notes when selected issue changes
  useEffect(() => {
    if (!selectedIssue) return;
    setStatusValue(selectedIssue.status ?? 'Pending');
    api.get(`/issues/${selectedIssue._id ?? selectedIssue.id}/notes`)
      .then(({ data }) => {
        // Notes may be on the issue object or returned as array
        const noteList = Array.isArray(data)
          ? data
          : (data?.data?.notes ?? data?.notes ?? selectedIssue.notes ?? []);
        setNotes(noteList);
      })
      .catch(() => setNotes(selectedIssue?.notes ?? []));
  }, [selectedIssue]);

  // Auto-scroll timeline
  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    }
  }, [notes]);

  const handleSelectIssue = (issue) => {
    setSelectedIssue(issue);
    setNotes(issue.notes ?? []);
    setStatusValue(issue.status ?? 'Pending');
  };

  const handleStatusChange = async (newStatus) => {
    setStatusValue(newStatus);
    try {
      // Backend route is PUT (not PATCH)
      await api.put(`/issues/${selectedIssue._id ?? selectedIssue.id}/status`, { status: newStatus });
      setIssues((prev) =>
        prev.map((iss) =>
          (iss._id ?? iss.id) === (selectedIssue._id ?? selectedIssue.id)
            ? { ...iss, status: newStatus }
            : iss
        )
      );
      setSelectedIssue((prev) => prev ? { ...prev, status: newStatus } : prev);
    } catch { /* optimistic update already applied */ }
  };

  const handleSendNote = async () => {
    if (!newNote.trim() || !selectedIssue) return;
    setSendingNote(true);
    try {
      const { data } = await api.post(`/issues/${selectedIssue._id ?? selectedIssue.id}/notes`, {
        textNote: newNote.trim(), // backend field is textNote
      });
      // Backend returns { data: { issue } } with notes array inside
      const addedNote = data?.data?.issue?.notes?.slice(-1)[0] ?? {
        textNote: newNote,
        authorRole: user?.role,
        authorName: user?.name,
        createdAt: new Date().toISOString(),
      };
      setNotes((prev) => [...prev, addedNote]);
      setNewNote('');
    } catch { /* keep note input for retry */ }
    finally { setSendingNote(false); }
  };

  const handleEscalateSuccess = () => {
    // Refresh issues and stats after escalation
    fetchIssues();
    api.get('/issues/stats').then(({ data }) => {
      const d = data?.data ?? data;
      setStats({
        total:     d.total     ?? 0,
        pending:   d.pending   ?? 0,
        solved:    d.solved    ?? 0,
        escalated: d.escalated ?? 0,
      });
    }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans pb-12">
      <AppHeader variant="dashboard" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="p-container-padding md:max-w-7xl md:mx-auto space-y-gutter pt-8">
        {/* ── Leader greeting ──────────────────────── */}
        <section className="rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-md shadow-[0_20px_60px_-28px_rgba(15,23,42,0.2)]">
          <p className="text-label-md font-semibold text-primary">Operational overview</p>
          <p className="mt-1 text-sm text-on-surface-variant">
            Review open reports, keep the timeline updated, and route issues to the right level.
          </p>
        </section>

        {/* ── Metric widgets ───────────────────────── */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-sm" aria-label="Statistics">
          {loading ? (
            <><MetricSkeleton /><MetricSkeleton /><MetricSkeleton /><MetricSkeleton /></>
          ) : (
            <>
              <MetricWidget
                label="Total Reports"
                value={stats.total}
                icon="assignment"
                accent="bg-surface-container-low text-on-background border-outline-variant"
              />
              <MetricWidget
                label="Pending"
                value={stats.pending}
                icon="pending"
                accent="bg-amber-50 text-amber-900 border-amber-200"
              />
              <MetricWidget
                label="Solved"
                value={stats.solved}
                icon="task_alt"
                accent="bg-emerald-50 text-emerald-900 border-emerald-200"
              />
              <MetricWidget
                label="Escalated"
                value={stats.escalated}
                icon="arrow_upward"
                accent="bg-purple-50 text-purple-900 border-purple-200"
              />
            </>
          )}
        </section>

        {/* ── Sector filters ───────────────────────── */}
        <section className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Filter by sector">
          {['All', ...sectors.map((s) => s.label ?? s)].map((s) => (
            <button
              key={s}
              id={`leader-sector-${s.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => setActiveSector(s)}
              className={`filter-pill ${activeSector === s ? 'filter-pill-active' : 'filter-pill-inactive'}`}
              aria-pressed={activeSector === s}
            >
              {s}
            </button>
          ))}
        </section>

        {/* ── Main three-column grid ───────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter">

          {/* ── Issue list panel (desktop left column) ── */}
          <section
            className="md:col-span-1 bg-surface-container-lowest rounded-3xl border border-outline-variant/70
                       shadow-[0_20px_60px_-28px_rgba(15,23,42,0.2)] flex flex-col overflow-hidden"
            aria-label="Issue list"
          >
            <div className="p-md border-b border-outline-variant bg-surface-bright flex items-center justify-between">
              <h3 className="font-display font-semibold text-headline-sm text-on-background">
                {activeTab === 'escalated' ? 'Escalated Issues' : activeTab === 'reports' ? 'Issue Reports' : 'All Issues'}
              </h3>
              <span className="text-label-sm text-on-surface-variant">{filteredIssues.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-outline-variant/40">
              {loading ? (
                <div className="p-md space-y-2">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-14 rounded-lg bg-surface-container animate-pulse" />
                  ))}
                </div>
              ) : issues.length === 0 ? (
                <div className="p-md text-center text-on-surface-variant text-sm">No issues found.</div>
              ) : (
                filteredIssues.map((issue) => {
                  const isSelected = (selectedIssue?._id ?? selectedIssue?.id) === (issue._id ?? issue.id);
                  return (
                    <button
                      key={issue._id ?? issue.id}
                      onClick={() => handleSelectIssue(issue)}
                      className={`w-full text-left px-md py-3 transition-all duration-150
                        ${isSelected ? 'bg-brand-soft border-l-4 border-l-brand' : 'hover:bg-surface-container border-l-4 border-l-transparent'}`}
                    >
                      <p className="font-semibold text-label-md text-on-background truncate">{issue.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <StatusBadge status={issue.status} />
                        <span className="text-xs text-on-surface-variant truncate">{issue.category}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* ── Issue detail + timeline ──────────────── */}
          <div className="md:col-span-3 flex flex-col gap-gutter">

            {/* ── Issue detail panel ────────────────── */}
            <section
              className="bg-surface-container-lowest rounded-3xl border border-outline-variant/70
                         shadow-[0_20px_60px_-28px_rgba(15,23,42,0.2)] overflow-hidden flex flex-col"
              aria-label="Issue detail"
            >
              {selectedIssue ? (
                <>
                  {/* Issue header */}
                  <div className="p-md border-b border-outline-variant bg-surface-bright">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {selectedIssue.urgent && (
                        <span className="bg-error/10 text-error text-label-sm font-semibold px-2 py-1 rounded-md shrink-0">
                          URGENT
                        </span>
                      )}
                      <span className="text-on-surface-variant text-label-sm shrink-0">
                        #{(selectedIssue._id ?? selectedIssue.id ?? '').slice(-6).toUpperCase()}
                      </span>
                      <StatusBadge status={selectedIssue.status} size="md" />
                    </div>
                    <h2 className="font-display font-semibold text-headline-md text-on-background line-clamp-2">
                      {selectedIssue.title}
                    </h2>
                    <p className="text-body-md text-on-surface-variant mt-1 line-clamp-3">
                      {selectedIssue.description ?? '—'}
                    </p>
                  </div>

                  {/* Media */}
                  {selectedIssue.mediaUrl && (
                    <div className="relative h-48 bg-surface-container-low w-full border-b border-outline-variant">
                      <img
                        src={selectedIssue.mediaUrl}
                        alt={`Evidence for ${selectedIssue.title}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* Actions */}
                  <div className="p-md bg-surface-bright flex flex-col sm:flex-row gap-3 flex-wrap">
                    {/* Status selector */}
                    <div className="relative w-full sm:w-auto sm:min-w-45">
                      <select
                        id="leader-status-select"
                        value={statusValue}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="bg-surface-container border border-outline-variant rounded-lg px-3 py-3
                                   font-sans font-semibold text-label-md text-on-background
                                   focus:border-primary focus:ring-1 focus:ring-primary w-full appearance-none pr-8"
                        aria-label="Update issue status"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Reported to Higher Level">Reported to Higher Level</option>
                        <option value="Solved">Solved</option>
                      </select>
                      <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2
                                       text-on-surface-variant pointer-events-none" style={{ fontSize: '18px' }}>
                        expand_more
                      </span>
                    </div>

                    {/* Escalate button */}
                    <button
                      id="leader-escalate-btn"
                      onClick={() => setEscalateModal(selectedIssue)}
                      className="flex items-center justify-center gap-2 px-5 py-3
                                 bg-error/10 text-error border border-error/30
                                 font-sans font-semibold text-label-md rounded-lg
                                 hover:bg-error hover:text-on-error transition-all duration-200 active:scale-[0.98]"
                    >
                      <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>
                        arrow_upward
                      </span>
                      Escalate
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-xl text-center p-md">
                  <span className="material-symbols-outlined text-outline mb-md" style={{ fontSize: '48px' }}>
                    inbox
                  </span>
                  <p className="text-body-md text-on-surface-variant">
                    {loading ? 'Loading issues…' : 'Select an issue from the list to view details.'}
                  </p>
                </div>
              )}
            </section>

            {/* ── Timeline panel ────────────────────── */}
            <section
              className="bg-surface-container-lowest rounded-3xl border border-outline-variant/70
                         shadow-[0_20px_60px_-28px_rgba(15,23,42,0.2)] p-md flex flex-col"
              style={{ minHeight: '320px' }}
              aria-label="Action timeline"
            >
              <h3 className="font-display font-semibold text-headline-sm text-on-background
                             border-b border-outline-variant pb-3 mb-4">
                Action Timeline
              </h3>

              <div ref={timelineRef} className="grow overflow-y-auto space-y-1 pr-1 no-scrollbar max-h-72">
                {notes.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-lg text-center">
                    <span className="material-symbols-outlined text-outline" style={{ fontSize: '32px' }}>
                      chat_bubble_outline
                    </span>
                    <p className="text-label-sm text-on-surface-variant">No activity yet.</p>
                  </div>
                ) : (
                  notes.map((note, i) => (
                    <TimelineItem
                      key={note._id ?? i}
                      note={note}
                      isLast={i === notes.length - 1}
                    />
                  ))
                )}
              </div>

              {/* Quick reply */}
              <div className="mt-4 pt-3 border-t border-outline-variant flex gap-2">
                <input
                  id="leader-note-input"
                  type="text"
                  placeholder="Add update…"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendNote()}
                  className="bg-surface-container-low border border-outline-variant rounded-full
                             px-4 py-2 font-sans text-sm w-full
                             focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  disabled={sendingNote || !selectedIssue}
                />
                <button
                  id="leader-send-note-btn"
                  onClick={handleSendNote}
                  disabled={sendingNote || !newNote.trim() || !selectedIssue}
                  className="bg-primary text-on-primary w-10 h-10 rounded-full flex items-center justify-center shrink-0
                             hover:bg-primary-container transition-colors disabled:opacity-50 active:scale-95"
                  aria-label="Send note"
                >
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>send</span>
                </button>
              </div>
            </section>

          </div>
        </div>
      </main>

      {/* ── Escalate Modal ───────────────────────── */}
      {escalateModal && (
        <EscalateModal
          issue={escalateModal}
          onClose={() => setEscalateModal(null)}
          onSuccess={handleEscalateSuccess}
        />
      )}
    </div>
  );
}
