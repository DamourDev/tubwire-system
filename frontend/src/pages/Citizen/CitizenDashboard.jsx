/**
 * CitizenDashboard — the citizen's own reports: status tabs with live counts, search,
 * sort, decision bar on Solved cards (confirm or re-escalate) and the amber report FAB.
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import AppShell from '../../components/layout/AppShell';
import IssueCard from '../../components/issues/IssueCard';
import ConfirmArchiveModal from '../../components/issues/ConfirmArchiveModal';
import EmptyState from '../../components/common/EmptyState';
import { SkeletonCard } from '../../components/common/Skeleton';
import ReEscalateModal from './ReEscalateModal';

const TABS = [
  { id: 'all', status: '', labelKey: 'dash.tab.all', stat: 'total' },
  { id: 'pending', status: 'Pending', labelKey: 'dash.tab.pending', stat: 'pending' },
  { id: 'inProgress', status: 'In Progress', labelKey: 'dash.tab.inProgress', stat: 'inProgress' },
  { id: 'reported', status: 'Reported to Higher Level', labelKey: 'dash.tab.reported', stat: 'reportedToHigherLevel' },
  { id: 'solved', status: 'Solved', labelKey: 'dash.tab.solved', stat: 'solved' },
  { id: 'archived', status: 'Archived', labelKey: 'dash.tab.archived', stat: 'archived' },
];
const SORTS = [
  { id: 'newest', labelKey: 'dash.sort.newest' },
  { id: 'oldest', labelKey: 'dash.sort.oldest' },
  { id: 'upvotes', labelKey: 'dash.sort.upvotes' },
];

export default function CitizenDashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState('all');
  const [sort, setSort] = useState('newest');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState({ key: '', issues: [], failed: false });
  const [stats, setStats] = useState(null);
  const [confirmIssue, setConfirmIssue] = useState(null);
  const [escalateIssue, setEscalateIssue] = useState(null);

  // Debounce the search box into the query.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const status = TABS.find((x) => x.id === tab)?.status ?? '';
  const key = `${status}|${sort}|${search}|${tick}`;
  const loading = result.key !== key;

  useEffect(() => {
    let cancelled = false;
    const params = { sort };
    if (status) params.status = status;
    if (search) params.search = search;
    api.get('/issues', { params })
      .then(({ data }) => {
        if (!cancelled) setResult({ key, issues: data?.data?.issues ?? [], failed: false });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, issues: [], failed: true });
      });
    return () => { cancelled = true; };
  }, [key, status, sort, search]);

  useEffect(() => {
    let cancelled = false;
    api.get('/issues/stats')
      .then(({ data }) => { if (!cancelled) setStats(data?.data ?? null); })
      .catch(() => { if (!cancelled) toast.error(t('dash.error')); });
    return () => { cancelled = true; };
  }, [tick, toast, t]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const firstName = (user?.name ?? '').split(' ')[0] || '';
  const filtered = Boolean(status || search);

  return (
    <AppShell title={t('dash.title')}>
      <div className="mb-4">
        <h2 className="font-display text-xl font-bold text-navy">{t('dash.welcome', 'Hello, {name}', { name: firstName })}</h2>
        <p className="text-sm text-on-surface-variant">{t('dash.subtitle')}</p>
      </div>

      {/* Status tabs: scroll sideways instead of clipping on narrow screens */}
      <div className="-mx-4 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0" role="tablist" aria-label={t('dash.tabs')}>
        <div className="flex w-max gap-2 pb-2">
          {TABS.map((x) => {
            const active = tab === x.id;
            const count = stats?.[x.stat];
            return (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(x.id)}
                className={`flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${active ? 'border-navy bg-navy text-white' : 'border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container'}`}
              >
                {t(x.labelKey)}
                {count !== undefined && (
                  <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-white/20' : 'bg-surface-container-high'}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" style={{ fontSize: '20px' }} aria-hidden="true">search</span>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('dash.search')}
            aria-label={t('dash.searchLabel')}
            className="form-input-brand !rounded-full !py-2 pl-10 pr-4 !text-sm"
          />
        </div>
        <div className="flex shrink-0 rounded-full border border-outline-variant bg-white p-0.5" role="group" aria-label={t('dash.sort')}>
          {SORTS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={sort === x.id}
              onClick={() => setSort(x.id)}
              className={`min-h-9 flex-1 whitespace-nowrap rounded-full px-3 text-xs font-semibold sm:flex-none ${sort === x.id ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant'}`}
            >
              {t(x.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <section className="mt-4 space-y-3" aria-label={t('dash.title')} aria-busy={loading}>
        {loading ? (
          Array.from({ length: 3 }, (_, i) => <SkeletonCard key={i} lines={3} />)
        ) : result.failed ? (
          <EmptyState icon="cloud_off" title={t('dash.error')} actionLabel={t('common.retry')} onAction={reload} />
        ) : result.issues.length === 0 ? (
          <EmptyState
            icon="inbox"
            title={t('dash.empty.title')}
            description={filtered ? t('dash.empty.filtered') : t('dash.empty.none')}
            actionLabel={t('dash.empty.cta')}
            onAction={() => navigate('/report')}
          />
        ) : (
          result.issues.map((issue) => (
            <IssueCard
              key={issue._id}
              issue={issue}
              onClick={() => navigate(`/issue/${issue._id}`)}
              onConfirm={setConfirmIssue}
              onReEscalate={setEscalateIssue}
            />
          ))
        )}
      </section>

      {/* FAB sits above the mobile bottom nav (about 4rem tall) plus the device safe area */}
      <button
        type="button"
        onClick={() => navigate('/report')}
        aria-label={t('dash.fab')}
        title={t('dash.fab')}
        data-testid="report-fab"
        className="fixed right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-cta text-cta-text shadow-fab transition-transform hover:scale-105 active:scale-95 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 md:right-6"
      >
        <span className="material-symbols-outlined icon-fill" style={{ fontSize: '30px' }} aria-hidden="true">add</span>
      </button>

      {confirmIssue && <ConfirmArchiveModal issue={confirmIssue} onClose={() => setConfirmIssue(null)} onDone={reload} />}
      {escalateIssue && <ReEscalateModal issue={escalateIssue} onClose={() => setEscalateIssue(null)} onDone={reload} />}
    </AppShell>
  );
}
