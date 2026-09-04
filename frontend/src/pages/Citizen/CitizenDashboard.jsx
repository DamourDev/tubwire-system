/**
 * CitizenDashboard — citizen issue feed (Screen 2 of stitch_design.html)
 *
 * Features:
 * - Emerald-800 top navigation bar with profile avatar
 * - Horizontal scrollable filter pills (All / Pending / In Progress / Solved)
 * - Bottom navigation bar (Feed / Map / Notifications / Profile)
 * - Issues feed from GET /api/issues mapped to IssueCard
 * - Floating amber-500 (+) FAB → /report
 * - Re-Escalate modal overlay (triggered from IssueCard for "Solved" issues)
 */

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';
import IssueCard from '../../components/issues/IssueCard';
import ReEscalateModal from './ReEscalateModal';

const FILTERS = ['All', 'Pending', 'In Progress', 'Solved'];

const NAV_ITEMS = [
  { id: 'nav-feed',          label: 'Feed',          icon: 'rss_feed',      path: '/dashboard' },
  { id: 'nav-map',           label: 'Map',           icon: 'map',           path: '/map' },
  { id: 'nav-notifications', label: 'Notifications', icon: 'notifications', path: '/notifications' },
  { id: 'nav-profile',       label: 'Profile',       icon: 'person',        path: '/profile' },
];

/* ── Skeleton card for loading state ──────────────────── */
function SkeletonCard() {
  return (
    <div className="bg-surface-container-lowest rounded-lg border border-outline-variant p-md shadow-card space-y-sm">
      <div className="flex items-center gap-2">
        <div className="skeleton w-10 h-10 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <div className="skeleton h-4 rounded w-2/3" />
          <div className="skeleton h-3 rounded w-1/3" />
        </div>
        <div className="skeleton h-6 rounded-full w-16" />
      </div>
      <div className="skeleton h-28 rounded" />
      <div className="skeleton h-3 rounded w-full" />
      <div className="flex justify-between">
        <div className="skeleton h-3 rounded w-1/4" />
        <div className="skeleton h-3 rounded w-1/3" />
      </div>
    </div>
  );
}

/* ── Main Dashboard ───────────────────────────────────── */
export default function CitizenDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [issues, setIssues]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [escalateIssue, setEscalateIssue] = useState(null);
  const [activeNav, setActiveNav]     = useState('Feed');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      const statusMap = {
        All: '',
        Pending: 'Pending',
        'In Progress': 'In Progress',
        Solved: 'Solved'
      };

      const selectedStatus = statusMap[activeFilter];
      if (selectedStatus) params.status = selectedStatus;

      const { data } = await api.get('/issues', { params });
      setIssues(Array.isArray(data) ? data : (data?.data?.issues ?? data?.issues ?? []));
    } catch {
      setError('Failed to load issues. Pull down to retry.');
    } finally {
      setLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => { fetchIssues(); }, [fetchIssues]);

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <div className="min-h-screen bg-background text-on-background font-sans flex flex-col pb-24">
      <AppHeader variant="dashboard" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* ── Main Canvas ──────────────────────────────── */}
      <main className="grow px-container-padding max-w-4xl mx-auto w-full space-y-md pt-6">

        {/* Greeting */}
        <div className="animate-fade-in">
          <p className="text-label-md text-on-surface-variant">
            Welcome back, <span className="text-primary font-semibold">{user?.name?.split(' ')[0] ?? 'Citizen'}</span>
          </p>
          <p className="text-label-sm text-on-surface-variant">Your community reports</p>
        </div>

        {/* Filter pills */}
        <section className="overflow-x-auto no-scrollbar pb-2" aria-label="Filter issues">
          <div className="flex gap-sm w-max">
            {FILTERS.map((f) => (
              <button
                key={f}
                id={`filter-${f.toLowerCase().replace(' ', '-')}`}
                onClick={() => setActiveFilter(f)}
                className={`filter-pill ${activeFilter === f ? 'filter-pill-active' : 'filter-pill-inactive'}`}
                aria-pressed={activeFilter === f}
              >
                {f}
              </button>
            ))}
          </div>
        </section>

        {/* Issue feed */}
        <section className="space-y-md" aria-label="Issue feed">
          {error && (
            <div className="flex items-center gap-2 bg-error-container text-on-error-container
                            rounded-lg px-md py-sm text-body-md animate-fade-in">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>error</span>
              {error}
              <button onClick={fetchIssues} className="ml-auto text-label-md font-semibold underline">Retry</button>
            </div>
          )}

          {loading ? (
            Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)
          ) : issues.length === 0 ? (
            <div className="panel-card animate-fade-in p-6 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
                <span className="material-symbols-outlined" style={{ fontSize: '30px' }}>inbox</span>
              </div>
              <h3 className="text-lg font-semibold text-on-background">No reports yet</h3>
              <p className="mt-2 text-sm text-on-surface-variant">
                {activeFilter !== 'All' ? `There are no ${activeFilter.toLowerCase()} issues in your feed right now.` : 'Your community report feed is empty. Share the first issue to get started.'}
              </p>
              <button
                onClick={() => navigate('/report')}
                className="btn-primary mt-5"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>add</span>
                Report your first issue
              </button>
            </div>
          ) : (
            issues.map((issue) => (
              <IssueCard
                key={issue._id ?? issue.id}
                issue={issue}
                onReEscalate={setEscalateIssue}
              />
            ))
          )}
        </section>
      </main>

      {/* ── Floating Action Button ────────────────────── */}
      <button
        id="citizen-fab-report"
        onClick={() => navigate('/report')}
        aria-label="Create new report"
        className="fixed bottom-20 right-4 md:right-auto md:left-1/2 md:ml-75
                   w-14 h-14 rounded-full bg-secondary-container text-on-secondary-container
                   shadow-fab flex items-center justify-center
                   hover:scale-110 active:scale-95 transition-all duration-200 z-40"
      >
        <span className="material-symbols-outlined icon-fill text-display-lg">add</span>
      </button>

      {/* ── Bottom Navigation ─────────────────────────── */}
      <nav
        className="fixed bottom-0 left-0 w-full z-50 flex justify-around items-center
                   px-2 py-3 pb-safe bg-surface-container border-t border-outline-variant
                   shadow-nav rounded-t-xl md:hidden"
        aria-label="Bottom navigation"
      >
        {NAV_ITEMS.map(({ id, label, icon, path }) => {
          const isActive = activeNav === label;
          return (
            <button
              key={id}
              id={id}
              onClick={() => { setActiveNav(label); if (label === 'Feed') return; navigate(path); }}
              className={`flex flex-col items-center justify-center transition-all duration-200
                ${isActive
                  ? 'bg-secondary-container text-on-secondary-container rounded-full px-5 py-1 scale-90'
                  : 'text-on-surface-variant hover:text-primary'
                }`}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className={`material-symbols-outlined ${isActive ? 'icon-fill' : ''}`}>
                {icon}
              </span>
              <span className="text-xs mt-0.5 font-medium">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── Re-Escalate Modal ─────────────────────────── */}
      {escalateIssue && (
        <ReEscalateModal
          issue={escalateIssue}
          onClose={() => setEscalateIssue(null)}
        />
      )}
    </div>
  );
}
