/**
 * LeaderDashboard — triage workspace for Province/District/Sector/Cell leaders (full actions)
 * and the Country Leader (oversight: view, comment, escalate).
 * Master-detail: list on the left, selected issue on the right (>= lg); on smaller screens
 * the list and the detail swap, with a "Back to list" button. The open issue lives in `?issue=`.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import AppShell from '../../components/layout/AppShell';
import StatusBadge from '../../components/common/StatusBadge';
import SlaBadge from '../../components/common/SlaBadge';
import EmptyState from '../../components/common/EmptyState';
import Skeleton, { SkeletonCard } from '../../components/common/Skeleton';
import useLocationNames from '../../components/issues/useLocationNames';
import IssueDetailPanel from '../../components/leader/IssueDetailPanel';
import { fetchLocations } from '../../utils/locations';
import { LEVELS, leaderDepth, canManageTeam } from '../../utils/roles';
import { errorMessage, blobErrorMessage } from '../../utils/apiErrors';

const STATUSES = [
  ['Pending', 'status.pending'],
  ['In Progress', 'status.inProgress'],
  ['Reported to Higher Level', 'status.reported'],
  ['Solved', 'status.solved'],
  ['Archived', 'status.archived'],
];
const CATEGORIES = ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'];
const CATEGORY_KEY = { Water: 'cat.water', Road: 'cat.road', Electricity: 'cat.electricity', Security: 'cat.security', 'Social Welfare': 'cat.social' };
const EMPTY = { status: '', category: '', sub: '', search: '', from: '', to: '', overdue: false, sort: 'newest' };

function Kpi({ label, value, icon, active, onClick, tone }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-w-0 rounded-2xl border p-3 text-left transition-colors ${active ? 'border-navy bg-navy text-white' : `border-outline-variant bg-white hover:bg-surface-container-low ${tone ?? ''}`}`}
    >
      <span className="flex items-center justify-between gap-1">
        <span className="truncate text-xs font-semibold opacity-90">{label}</span>
        <span className="material-symbols-outlined shrink-0 opacity-70" style={{ fontSize: '18px' }} aria-hidden="true">{icon}</span>
      </span>
      <span className="mt-1 block font-display text-2xl font-bold">{value ?? '–'}</span>
    </button>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${active ? 'border-navy bg-navy text-white' : 'border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container'}`}
    >
      {children}
    </button>
  );
}

function IssueRow({ issue, selected, onOpen }) {
  const { t } = useLanguage();
  const names = useLocationNames(issue.locationPath);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(issue._id)}
        aria-current={selected ? 'true' : undefined}
        className={`w-full min-w-0 rounded-2xl border p-3 text-left transition-colors ${selected ? 'border-navy bg-navy-soft' : 'border-outline-variant bg-white hover:bg-surface-container-low'}`}
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-xs font-bold text-navy">{issue.trackingId}</span>
          <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-semibold text-on-surface-variant">{issue.category}</span>
          {issue.isAnonymous && <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-navy">{t('ldr.anonymous')}</span>}
          {issue.assignedTo && <span className="rounded-full bg-secondary-fixed px-2 py-0.5 text-[11px] font-semibold text-on-secondary-fixed">{t('ldr.delegated')}</span>}
        </span>
        <span className="mt-1 block line-clamp-2 break-words text-sm font-semibold text-on-background">{issue.title}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={issue.status} />
          <SlaBadge status={issue.status} createdAt={issue.createdAt} />
        </span>
        <span className="mt-1.5 flex items-center gap-1 text-xs text-on-surface-variant">
          <span className="material-symbols-outlined shrink-0" style={{ fontSize: '14px' }} aria-hidden="true">location_on</span>
          <span className="truncate">{names.length ? names.slice(-3).join(' › ') : t('card.noLocation')}</span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-0.5">
            <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">thumb_up</span>
            {issue.upvoteCount ?? 0}
          </span>
        </span>
      </button>
    </li>
  );
}

export default function LeaderDashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const issueId = searchParams.get('issue') ?? '';

  const depth = leaderDepth(user?.role) ?? 0;
  const childLevel = LEVELS[depth];
  const parentCode = depth === 0 ? '' : user?.assignedLocationId ?? '';

  const [filters, setFilters] = useState(EMPTY);
  const [searchText, setSearchText] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [tick, setTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState(null);
  const [subs, setSubs] = useState({ list: [], failed: false });
  const [locState, setLocState] = useState({ key: '', items: [], failed: false });
  const [listState, setListState] = useState({ key: '', issues: [], failed: false });
  const [detail, setDetail] = useState({ key: '', issue: null, status: 0 });
  const [locTick, setLocTick] = useState(0);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  // Debounce the free-text search into the filters.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.search === searchText.trim() ? f : { ...f, search: searchText.trim() })), 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const params = useMemo(() => {
    const p = {};
    if (filters.status) p.status = filters.status;
    if (filters.category) p.category = filters.category;
    if (filters.sub) p[childLevel] = filters.sub;
    if (filters.search) p.search = filters.search;
    if (filters.from) p.from = filters.from;
    if (filters.to) p.to = filters.to;
    if (filters.overdue) p.overdue = 'true';
    return p;
  }, [filters, childLevel]);

  // Stats (scoped to the viewer by the server).
  useEffect(() => {
    let cancelled = false;
    api.get('/issues/stats')
      .then(({ data }) => { if (!cancelled) setStats(data?.data ?? null); })
      .catch(() => { if (!cancelled) setStats(null); });
    return () => { cancelled = true; };
  }, [tick]);

  // Sub-location chips: one level below the leader's own tier.
  const locKey = `${childLevel}|${parentCode}|${locTick}`;
  useEffect(() => {
    if (!childLevel) return undefined;
    let cancelled = false;
    fetchLocations(childLevel, parentCode)
      .then((items) => { if (!cancelled) setLocState({ key: locKey, items, failed: false }); })
      .catch(() => { if (!cancelled) setLocState({ key: locKey, items: [], failed: true }); });
    return () => { cancelled = true; };
  }, [childLevel, parentCode, locKey]);

  // Subordinates: delegation targets and assignee names.
  useEffect(() => {
    if (!canManageTeam(user?.role)) return undefined;
    let cancelled = false;
    api.get('/users/subordinates')
      .then(({ data }) => { if (!cancelled) setSubs({ list: data?.data?.leaders ?? [], failed: false }); })
      .catch(() => { if (!cancelled) setSubs({ list: [], failed: true }); });
    return () => { cancelled = true; };
  }, [user?.role]);

  // Issue list.
  const listKey = `${JSON.stringify(params)}|${filters.sort}|${tick}`;
  useEffect(() => {
    let cancelled = false;
    api.get('/issues', { params: { ...params, sort: filters.sort } })
      .then(({ data }) => { if (!cancelled) setListState({ key: listKey, issues: data?.data?.issues ?? [], failed: false }); })
      .catch((err) => {
        if (cancelled) return;
        toast.error(errorMessage(err, t('ldr.listFailed')));
        setListState({ key: listKey, issues: [], failed: true });
      });
    return () => { cancelled = true; };
  }, [params, filters.sort, listKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Selected issue (fresh copy with the full timeline).
  const detailKey = `${issueId}|${tick}`;
  useEffect(() => {
    if (!issueId) return undefined;
    let cancelled = false;
    api.get(`/issues/${issueId}`)
      .then(({ data }) => { if (!cancelled) setDetail({ key: detailKey, issue: data?.data?.issue ?? null, status: 200 }); })
      .catch((err) => { if (!cancelled) setDetail({ key: detailKey, issue: null, status: err.response?.status ?? 0 }); });
    return () => { cancelled = true; };
  }, [issueId, detailKey]);

  const listLoading = listState.key !== listKey;
  const locLoading = Boolean(childLevel) && locState.key !== locKey;
  const detailLoading = Boolean(issueId) && detail.key !== detailKey;
  const issues = listLoading ? [] : listState.issues;

  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const openIssue = (id) => setSearchParams({ issue: id });
  const closeIssue = () => setSearchParams({});
  const clearAll = () => { setFilters(EMPTY); setSearchText(''); };
  const kpiFilter = (status) => set({ status: filters.status === status ? '' : status, overdue: false });

  const hasFilters = Boolean(filters.status || filters.category || filters.sub || filters.search || filters.from || filters.to || filters.overdue);
  const drawerActive = Boolean(filters.from || filters.to || filters.overdue || filters.sort !== 'newest');

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get('/issues/export.csv', { params, responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `tubwire-issues-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(t('ldr.exported'));
    } catch (err) {
      toast.error(await blobErrorMessage(err, t('ldr.exportFailed')));
    } finally {
      setExporting(false);
    }
  };

  const detailIssue = detailLoading ? null : detail.issue;
  const showWorkspaceTop = !issueId; // below lg, KPIs and filters give way to the detail view

  const renderDetail = () => {
    if (!issueId) {
      return (
        <EmptyState icon="touch_app" title={t('ldr.selectTitle')} description={t('ldr.selectBody')} className="hidden lg:flex" />
      );
    }
    if (detailLoading) return <Skeleton variant="detail" />;
    if (!detailIssue) {
      const forbidden = detail.status === 403;
      const missing = detail.status === 404 || detail.status === 400;
      return (
        <EmptyState
          icon={forbidden ? 'lock' : missing ? 'search_off' : 'cloud_off'}
          title={forbidden ? t('detail.forbidden.title') : missing ? t('detail.notFound.title') : t('detail.error.title')}
          description={forbidden ? t('detail.forbidden.body') : missing ? t('detail.notFound.body') : ''}
          actionLabel={forbidden || missing ? t('ldr.backToList') : t('common.retry')}
          onAction={forbidden || missing ? closeIssue : refresh}
        />
      );
    }
    return (
      <IssueDetailPanel
        key={detailIssue._id}
        issue={detailIssue}
        user={user}
        subordinates={subs.list}
        subsError={subs.failed}
        onBack={closeIssue}
        onChanged={refresh}
        onLeft={() => { closeIssue(); refresh(); }}
      />
    );
  };

  return (
    <AppShell title={t('ldr.title')}>
      {/* Printed council summary (hidden on screen) */}
      <section className="print-only mb-4" aria-hidden="true">
        <h2 className="font-display text-2xl font-bold">{t('ldr.print.title')}</h2>
        <p className="text-sm">{user?.name} · {user?.role} · {new Date().toLocaleDateString()}</p>
        {stats && (
          <p className="mt-2 text-sm">
            {t('ldr.kpi.total')}: {stats.total} · {t('ldr.kpi.pending')}: {stats.pending} · {t('ldr.kpi.inProgress')}: {stats.inProgress} · {t('ldr.kpi.solved')}: {stats.solved} · {t('ldr.kpi.overdue')}: {stats.overdue}
          </p>
        )}
        <table className="mt-3 w-full text-left text-xs">
          <thead><tr><th>{t('ldr.print.id')}</th><th>{t('ldr.print.issue')}</th><th>{t('ldr.print.category')}</th><th>{t('ldr.print.status')}</th></tr></thead>
          <tbody>
            {issues.map((i) => (
              <tr key={i._id}><td>{i.trackingId}</td><td>{i.title}</td><td>{i.category}</td><td>{i.status}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className={`no-print space-y-4 ${showWorkspaceTop ? '' : 'hidden lg:block lg:space-y-4'}`}>
        {user?.role === 'Country Leader' && (
          <p className="inline-flex items-center gap-1 rounded-full bg-navy-soft px-3 py-1.5 text-sm font-semibold text-navy">
            <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">visibility</span>
            {t('ldr.oversight')}
          </p>
        )}

        {/* KPI cards */}
        {stats === null ? (
          <Skeleton variant="kpi" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t('ldr.kpi.label')}>
              <Kpi label={t('ldr.kpi.total')} value={stats.total} icon="assignment" active={!filters.status && !filters.overdue} onClick={() => set({ status: '', overdue: false })} />
              <Kpi label={t('ldr.kpi.pending')} value={stats.pending} icon="schedule" active={filters.status === 'Pending'} onClick={() => kpiFilter('Pending')} />
              <Kpi label={t('ldr.kpi.inProgress')} value={stats.inProgress} icon="autorenew" active={filters.status === 'In Progress'} onClick={() => kpiFilter('In Progress')} />
              <Kpi label={t('ldr.kpi.solved')} value={stats.solved} icon="check_circle" active={filters.status === 'Solved'} onClick={() => kpiFilter('Solved')} />
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <Chip active={filters.status === 'Reported to Higher Level'} onClick={() => kpiFilter('Reported to Higher Level')}>{t('ldr.kpi.reported')}: {stats.reportedToHigherLevel ?? 0}</Chip>
              <Chip active={filters.status === 'Archived'} onClick={() => kpiFilter('Archived')}>{t('ldr.kpi.archived')}: {stats.archived ?? 0}</Chip>
              <Chip active={filters.overdue} onClick={() => set({ overdue: !filters.overdue, status: '' })}>{t('ldr.kpi.overdue')}: {stats.overdue ?? 0}</Chip>
              {stats.avgSatisfaction != null && (
                <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-secondary-fixed px-3 text-sm font-semibold text-on-secondary-fixed">
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }} aria-hidden="true">star</span>
                  {t('ldr.kpi.rating', 'Avg rating {n}', { n: Number(stats.avgSatisfaction).toFixed(1) })}
                </span>
              )}
            </div>
          </>
        )}

        {/* Filters */}
        <section className="panel-card space-y-3 p-3" aria-label={t('ldr.filters')}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" aria-hidden="true">search</span>
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('dash.search')}
                aria-label={t('dash.searchLabel')}
                className="form-input-brand pl-10"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} className="btn-secondary relative flex-1 sm:flex-none">
                <span className="material-symbols-outlined" aria-hidden="true">tune</span>
                {t('ldr.moreFilters')}
                {drawerActive && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-cta" aria-hidden="true" />}
              </button>
              <button type="button" onClick={exportCsv} disabled={exporting} className="btn-secondary flex-1 sm:flex-none">
                <span className="material-symbols-outlined" aria-hidden="true">download</span>
                {exporting ? t('common.loading') : t('common.exportCsv')}
              </button>
              <button type="button" onClick={() => window.print()} className="btn-secondary flex-1 sm:flex-none">
                <span className="material-symbols-outlined" aria-hidden="true">print</span>
                {t('ldr.print')}
              </button>
            </div>
          </div>

          {drawer && (
            <div className="grid gap-3 rounded-xl bg-surface-container-low p-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="f-from" className="form-label-brand">{t('ldr.from')}</label>
                <input id="f-from" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} className="form-input-brand py-2" />
              </div>
              <div>
                <label htmlFor="f-to" className="form-label-brand">{t('ldr.to')}</label>
                <input id="f-to" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} className="form-input-brand py-2" />
              </div>
              <div>
                <label htmlFor="f-sort" className="form-label-brand">{t('dash.sort')}</label>
                <select id="f-sort" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} className="form-input-brand py-2">
                  <option value="newest">{t('dash.sort.newest')}</option>
                  <option value="oldest">{t('dash.sort.oldest')}</option>
                  <option value="upvotes">{t('dash.sort.upvotes')}</option>
                </select>
              </div>
              <label className="flex min-h-11 items-center gap-2 self-end text-sm font-semibold text-on-surface">
                <input type="checkbox" checked={filters.overdue} onChange={(e) => set({ overdue: e.target.checked })} className="h-5 w-5 accent-navy" />
                {t('ldr.overdueOnly')}
              </label>
            </div>
          )}

          <div className="space-y-2">
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label={t('dash.tabs')}>
              <Chip active={!filters.status} onClick={() => set({ status: '' })}>{t('dash.tab.all')}</Chip>
              {STATUSES.map(([value, key]) => (
                <Chip key={value} active={filters.status === value} onClick={() => set({ status: filters.status === value ? '' : value })}>{t(key)}</Chip>
              ))}
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label={t('ldr.category')}>
              <Chip active={!filters.category} onClick={() => set({ category: '' })}>{t('ldr.allCategories')}</Chip>
              {CATEGORIES.map((c) => (
                <Chip key={c} active={filters.category === c} onClick={() => set({ category: filters.category === c ? '' : c })}>{t(CATEGORY_KEY[c], c)}</Chip>
              ))}
            </div>
            {childLevel && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label={t(`profile.${childLevel}`)} data-testid="sub-chips">
                <Chip active={!filters.sub} onClick={() => set({ sub: '' })}>{t('ldr.allOf', 'All {level}', { level: t(`ldr.level.${childLevel}`) })}</Chip>
                {locLoading && <span className="self-center text-xs text-on-surface-variant">{t('common.loading')}</span>}
                {locState.failed && !locLoading && (
                  <button type="button" onClick={() => setLocTick((n) => n + 1)} className="min-h-9 shrink-0 rounded-full border border-danger px-3 text-sm font-semibold text-danger">
                    {t('ldr.locFailed')} · {t('common.retry')}
                  </button>
                )}
                {!locLoading && locState.items.map((loc) => (
                  <Chip key={loc.code} active={filters.sub === loc.code} onClick={() => set({ sub: filters.sub === loc.code ? '' : loc.code })}>{loc.name}</Chip>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Master-detail */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <section className={`no-print min-w-0 ${issueId ? 'hidden lg:block' : ''}`} aria-label={t('ldr.list')}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-navy">{t('ldr.list')} <span className="text-sm font-semibold text-on-surface-variant" data-testid="result-count">({issues.length})</span></h2>
            {hasFilters && <button type="button" onClick={clearAll} className="min-h-9 text-sm font-bold text-navy underline">{t('ldr.clearFilters')}</button>}
          </div>
          {listLoading ? (
            <div className="space-y-3"><SkeletonCard /><SkeletonCard /><SkeletonCard /></div>
          ) : listState.failed ? (
            <EmptyState icon="cloud_off" title={t('detail.error.title')} actionLabel={t('common.retry')} onAction={refresh} />
          ) : issues.length === 0 ? (
            <EmptyState icon="inbox" title={t('ldr.empty.title')} description={t(hasFilters ? 'ldr.empty.filtered' : 'ldr.empty.body')} actionLabel={hasFilters ? t('ldr.clearFilters') : undefined} onAction={hasFilters ? clearAll : undefined} />
          ) : (
            <ul className="space-y-2 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-1" data-testid="issue-list">
              {issues.map((issue) => (
                <IssueRow key={issue._id} issue={issue} selected={issue._id === issueId} onOpen={openIssue} />
              ))}
            </ul>
          )}
        </section>

        <section className={`min-w-0 ${issueId ? '' : 'hidden lg:block'} lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto`} aria-label={t('ldr.detail')}>
          {renderDetail()}
        </section>
      </div>
    </AppShell>
  );
}
