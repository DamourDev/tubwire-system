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
      <main className="grow px-4 max-w-6xl mx-auto w-full space-y-6 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Main Feed */}
          <div className="lg:col-span-2 space-y-6">
            {/* Greeting Section with Stats */}
            <div className="animate-fade-in bg-gradient-to-r from-brand-soft to-primary-container/30 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-headline-sm font-semibold text-primary">
                    Welcome back, {user?.name?.split(' ')[0] ?? 'Citizen'}!
                  </p>
                  <p className="text-body-md text-on-surface-variant">Your community dashboard</p>
                </div>
                <div className="text-right">
                  <p className="text-label-sm text-on-surface-variant">Total Reports</p>
                  <p className="text-headline-md font-bold text-primary">{issues.length}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mt-4">
                <div className="text-center">
                  <div className="w-3 h-3 bg-secondary-container rounded-full mx-auto mb-1"></div>
                  <p className="text-xs text-on-surface-variant">Pending</p>
                  <p className="text-sm font-semibold">{issues.filter(i => i.status === 'Pending').length}</p>
                </div>
                <div className="text-center">
                  <div className="w-3 h-3 bg-surface-variant rounded-full mx-auto mb-1"></div>
                  <p className="text-xs text-on-surface-variant">In Progress</p>
                  <p className="text-sm font-semibold">{issues.filter(i => i.status === 'In Progress').length}</p>
                </div>
                <div className="text-center">
                  <div className="w-3 h-3 bg-primary-container rounded-full mx-auto mb-1"></div>
                  <p className="text-xs text-on-surface-variant">Resolved</p>
                  <p className="text-sm font-semibold">{issues.filter(i => i.status === 'Solved').length}</p>
                </div>
              </div>
            </div>

            {/* Filter pills */}
            <section className="overflow-x-auto no-scrollbar pb-2" aria-label="Filter issues">
              <div className="flex gap-3 w-max">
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
            <section className="space-y-4" aria-label="Issue feed">
              {error && (
                <div className="flex items-center gap-2 bg-error-container text-on-error-container
                                rounded-lg px-4 py-3 text-body-md animate-fade-in">
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>error</span>
                  {error}
                  <button onClick={fetchIssues} className="ml-auto text-label-md font-semibold underline">Retry</button>
                </div>
              )}

              {loading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
              ) : issues.length === 0 ? (
                <div className="panel-card animate-fade-in p-8 text-center">
                  <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
                    <span className="material-symbols-outlined" style={{ fontSize: '36px' }}>inbox</span>
                  </div>
                  <h3 className="text-headline-sm font-semibold text-on-background mb-2">No Reports Found</h3>
                  <p className="text-body-md text-on-surface-variant mb-6 max-w-sm mx-auto">
                    {activeFilter !== 'All' 
                      ? `There are no ${activeFilter.toLowerCase()} issues in your feed right now.` 
                      : 'Your community report feed is empty. Be the first to report an issue and help improve your neighborhood.'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      onClick={() => navigate('/report')}
                      className="btn-primary"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>add</span>
                      Report First Issue
                    </button>
                    <button
                      onClick={() => navigate('/map')}
                      className="btn-secondary"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>map</span>
                      Browse Map
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {issues.map((issue) => (
                    <IssueCard
                      key={issue._id ?? issue.id}
                      issue={issue}
                      onReEscalate={setEscalateIssue}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column - Sidebar Info */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Actions Panel */}
            <div className="panel-card p-6">
              <h3 className="text-headline-sm font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined icon-fill text-primary">flash_on</span>
                Quick Actions
              </h3>
              <div className="space-y-3">
                <button
                  onClick={() => navigate('/report')}
                  className="w-full btn-primary justify-start"
                >
                  <span className="material-symbols-outlined">add_circle</span>
                  Report New Issue
                </button>
                <button
                  onClick={() => navigate('/map')}
                  className="w-full btn-secondary justify-start"
                >
                  <span className="material-symbols-outlined">map</span>
                  View Community Map
                </button>
                <button
                  onClick={() => navigate('/notifications')}
                  className="w-full btn-secondary justify-start"
                >
                  <span className="material-symbols-outlined">notifications</span>
                  Check Updates
                </button>
              </div>
            </div>

            {/* Community Tips Panel */}
            <div className="panel-card p-6">
              <h3 className="text-headline-sm font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined icon-fill text-secondary">tips_and_updates</span>
                Community Tips
              </h3>
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-primary mt-0.5" style={{ fontSize: '16px' }}>photo_camera</span>
                  <div>
                    <p className="font-medium text-on-background">Include Photos</p>
                    <p className="text-on-surface-variant">Clear photos help leaders understand and prioritize your issue.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-primary mt-0.5" style={{ fontSize: '16px' }}>location_on</span>
                  <div>
                    <p className="font-medium text-on-background">Precise Location</p>
                    <p className="text-on-surface-variant">Select the exact location for faster response times.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-primary mt-0.5" style={{ fontSize: '16px' }}>description</span>
                  <div>
                    <p className="font-medium text-on-background">Clear Description</p>
                    <p className="text-on-surface-variant">Detailed descriptions help leaders take appropriate action.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="panel-card p-6">
              <h3 className="text-headline-sm font-semibold mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined icon-fill text-tertiary">history</span>
                Recent Activity
              </h3>
              <div className="space-y-3">
                {issues.slice(0, 3).map((issue) => (
                  <div key={issue._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-container transition-colors cursor-pointer"
                       onClick={() => navigate(`/issue/${issue._id}`)}>
                    <div className={`w-3 h-3 rounded-full ${
                      issue.status === 'Solved' ? 'bg-primary-container' : 
                      issue.status === 'In Progress' ? 'bg-surface-variant' : 'bg-secondary-container'
                    }`}></div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{issue.title}</p>
                      <p className="text-xs text-on-surface-variant">{issue.status}</p>
                    </div>
                    <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: '16px' }}>
                      chevron_right
                    </span>
                  </div>
                ))}
                {issues.length === 0 && (
                  <p className="text-sm text-on-surface-variant text-center py-4">No recent activity</p>
                )}
              </div>
            </div>
          </div>
        </div>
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
