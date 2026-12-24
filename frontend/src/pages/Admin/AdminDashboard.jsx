/**
 * AdminDashboard — the "1 + 5" bootstrap checklist, leader creation and the user directory.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Skeleton from '../../components/common/Skeleton';
import LocationName from '../../components/issues/LocationName';
import { fetchLocations } from '../../utils/locations';
import { LEADER_ROLES, LEVELS, LEADER_DEPTH, sameId, userIdOf } from '../../utils/roles';
import { errorMessage } from '../../utils/apiErrors';

const ROLE_FILTERS = ['Citizen', ...LEADER_ROLES, 'Admin'];
const PAGE_SIZE = 10;
const BLANK = { fullName: '', email: '', phoneNumber: '', password: '', role: 'Province Leader', chain: [] };

function SlotCard({ title, slot, onAssign, t }) {
  const leader = slot.leader;
  const assigned = Boolean(slot.assigned);
  return (
    <li className={`flex min-w-0 flex-col gap-2 rounded-2xl border-2 p-3 ${assigned ? 'border-emerald-500 bg-success-container/40' : 'border-dashed border-amber-500 bg-warning-container/50'}`} data-testid={assigned ? 'slot-assigned' : 'slot-missing'}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate font-display text-base font-bold text-navy">{title}</h3>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${assigned ? 'bg-success text-white' : 'bg-cta text-cta-text'}`}>
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: '14px' }} aria-hidden="true">{assigned ? 'check_circle' : 'error'}</span>
          {assigned ? t('adm.assigned') : t('adm.missing')}
        </span>
      </div>
      {assigned && leader ? (
        <div className="min-w-0 text-sm">
          <p className="break-words font-semibold text-on-surface">{leader.fullName}</p>
          <p className="break-all text-xs text-on-surface-variant">{leader.email}</p>
          <p className={`mt-1 text-xs font-bold ${leader.isActive ? 'text-success' : 'text-archived'}`}>{leader.isActive ? t('common.active') : t('common.inactive')}</p>
        </div>
      ) : (
        <button type="button" onClick={onAssign} className="btn-cta mt-auto w-full">{t('adm.assign')}</button>
      )}
    </li>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const formRef = useRef(null);
  const myId = userIdOf(user);

  // Checklist
  const [boot, setBoot] = useState({ data: null, failed: false, loading: true });
  // Directory
  const [dir, setDir] = useState({ key: '', users: [], pagination: null, failed: false });
  const [query, setQuery] = useState({ search: '', role: '', active: '', page: 1 });
  const [searchText, setSearchText] = useState('');
  const [tick, setTick] = useState(0);
  // Create form
  const [form, setForm] = useState(BLANK);
  const [options, setOptions] = useState({}); // level -> {key, items, failed}
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [creating, setCreating] = useState(false);
  const [optTick, setOptTick] = useState(0);
  // Toggle
  const [confirm, setConfirm] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const refreshAll = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    api.get('/users/admin/bootstrap-status')
      .then(({ data }) => { if (!cancelled) setBoot({ data: data?.data ?? null, failed: false, loading: false }); })
      .catch(() => { if (!cancelled) setBoot({ data: null, failed: true, loading: false }); });
    return () => { cancelled = true; };
  }, [tick]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery((q) => (q.search === searchText.trim() ? q : { ...q, search: searchText.trim(), page: 1 })), 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const dirKey = `${JSON.stringify(query)}|${tick}`;
  useEffect(() => {
    let cancelled = false;
    const params = { page: query.page, limit: PAGE_SIZE };
    if (query.search) params.search = query.search;
    if (query.role) params.role = query.role;
    if (query.active) params.active = query.active;
    api.get('/users/admin/directory', { params })
      .then(({ data }) => { if (!cancelled) setDir({ key: dirKey, users: data?.data?.users ?? [], pagination: data?.data?.pagination ?? null, failed: false }); })
      .catch(() => { if (!cancelled) setDir({ key: dirKey, users: [], pagination: null, failed: true }); });
    return () => { cancelled = true; };
  }, [query, dirKey]);
  const dirLoading = dir.key !== dirKey;

  // Location option chain for the selected role: province -> district -> sector -> cell.
  const needed = LEADER_DEPTH[form.role] ?? 0; // how many levels the role needs
  const chainKey = (level) => `${level}|${form.chain.slice(0, LEVELS.indexOf(level)).join('/')}|${optTick}`;

  useEffect(() => {
    let cancelled = false;
    for (let i = 0; i < needed; i += 1) {
      const level = LEVELS[i];
      const parent = i === 0 ? '' : form.chain[i - 1];
      if (i > 0 && !parent) break;
      const key = `${level}|${form.chain.slice(0, i).join('/')}|${optTick}`;
      fetchLocations(level, parent)
        .then((items) => { if (!cancelled) setOptions((o) => ({ ...o, [level]: { key, items, failed: false } })); })
        .catch(() => { if (!cancelled) setOptions((o) => ({ ...o, [level]: { key, items: [], failed: true } })); });
    }
    return () => { cancelled = true; };
  }, [needed, form.chain, optTick]);

  const setField = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const setRole = (e) => setForm((f) => ({ ...f, role: e.target.value, chain: [] }));
  const setChain = (index, value) => setForm((f) => ({ ...f, chain: [...f.chain.slice(0, index), value] }));

  const prefill = (role, provinceCode) => {
    setForm({ ...BLANK, role, chain: provinceCode ? [provinceCode] : [] });
    setErrors({});
    setFormError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = t('profile.err.nameRequired');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = t('team.err.email');
    if (!form.phoneNumber.trim()) next.phoneNumber = t('profile.err.phoneRequired');
    if (form.password.length < 6) next.password = t('team.err.password');
    if (needed > 0 && !form.chain[needed - 1]) next.location = t('adm.err.location');
    return next;
  };

  const create = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setCreating(true);
    try {
      await api.post('/auth/admin/create-leader', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        password: form.password,
        role: form.role,
        assignedLocationId: form.role === 'Country Leader' ? null : form.chain[needed - 1],
      });
      toast.success(t('adm.created', '{role} created.', { role: form.role }));
      setForm(BLANK);
      refreshAll();
    } catch (err) {
      const message = errorMessage(err, t('adm.createFailed'));
      setFormError(message);
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  const applyToggle = async () => {
    const { target, next } = confirm;
    setToggleBusy(true);
    try {
      await api.patch(`/users/admin/${target._id}/status`, { isActive: next });
      toast.success(t(next ? 'team.activated' : 'team.deactivated', next ? '{name} activated.' : '{name} deactivated.', { name: target.fullName }));
      refreshAll();
    } catch (err) {
      toast.error(errorMessage(err, t('team.toggleFailed')));
    } finally {
      setToggleBusy(false);
      setConfirm(null);
    }
  };

  const setFilter = (patch) => setQuery((q) => ({ ...q, ...patch, page: 1 }));
  const country = boot.data?.countryLeader;
  const summary = boot.data?.summary;
  const pagination = dir.pagination;

  return (
    <AppShell title={t('adm.title')}>
      <div className="space-y-5">
        <nav className="flex flex-wrap gap-2" aria-label={t('adm.quick')}>
          {[['/map', 'map', 'nav.map'], ['/notifications', 'notifications', 'nav.notifications'], ['/profile', 'person', 'nav.profile']].map(([to, icon, key]) => (
            <Link key={to} to={to} className="btn-secondary min-h-10">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">{icon}</span>
              {t(key)}
            </Link>
          ))}
        </nav>

        {/* Bootstrap checklist */}
        <section className="panel-card space-y-3 p-4" aria-label={t('adm.checklist')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-navy">{t('adm.checklist')}</h2>
            {summary && (
              <span className="rounded-full bg-navy-soft px-3 py-1 text-xs font-bold text-navy" data-testid="checklist-summary">
                {t('adm.progress', '{n} of {total} provinces assigned', { n: summary.assignedProvinces, total: summary.totalProvinces })}
              </span>
            )}
          </div>
          {boot.loading ? (
            <Skeleton />
          ) : boot.failed || !boot.data ? (
            <EmptyState icon="cloud_off" title={t('detail.error.title')} actionLabel={t('common.retry')} onAction={refreshAll} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SlotCard title={t('adm.country')} slot={{ assigned: country.exists, leader: country.leader }} onAssign={() => prefill('Country Leader')} t={t} />
              {boot.data.provinces.map((p) => (
                <SlotCard key={p.code} title={p.name} slot={p} onAssign={() => prefill('Province Leader', p.code)} t={t} />
              ))}
            </ul>
          )}
        </section>

        {/* Create leader */}
        <form ref={formRef} onSubmit={create} noValidate className="panel-card space-y-3 p-4" aria-label={t('adm.create')}>
          <h2 className="font-display text-lg font-bold text-navy">{t('adm.create')}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[['fullName', t('profile.fullName'), {}], ['email', t('profile.email'), { type: 'email' }], ['phoneNumber', t('profile.phone'), { type: 'tel' }], ['password', t('team.password'), { type: 'password', autoComplete: 'new-password' }]].map(([name, label, props]) => (
              <div key={name}>
                <label htmlFor={`adm-${name}`} className="form-label-brand">{label}</label>
                <input id={`adm-${name}`} value={form[name]} onChange={setField(name)} disabled={creating} autoComplete="off" className="form-input-brand" aria-invalid={Boolean(errors[name])} {...props} />
                {errors[name] && <p className="mt-1 text-sm font-semibold text-danger">{errors[name]}</p>}
              </div>
            ))}
            <div>
              <label htmlFor="adm-role" className="form-label-brand">{t('profile.role')}</label>
              <select id="adm-role" value={form.role} onChange={setRole} disabled={creating} className="form-input-brand">
                {LEADER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            {Array.from({ length: needed }, (_, i) => {
              const level = LEVELS[i];
              const opt = options[level];
              const ready = opt && opt.key === chainKey(level);
              const parentMissing = i > 0 && !form.chain[i - 1];
              return (
                <div key={level}>
                  <label htmlFor={`adm-${level}`} className="form-label-brand">{t(`ldr.level.${level}`)}</label>
                  {ready && opt.failed ? (
                    <div className="flex items-center gap-2 rounded-xl border border-danger px-3 py-2 text-sm text-danger" role="alert">
                      <span className="min-w-0 flex-1">{t('profile.locationError')}</span>
                      <button type="button" onClick={() => setOptTick((n) => n + 1)} className="font-bold underline">{t('common.retry')}</button>
                    </div>
                  ) : (
                    <select id={`adm-${level}`} value={form.chain[i] ?? ''} onChange={(e) => setChain(i, e.target.value)} disabled={creating || parentMissing || !ready} className="form-input-brand">
                      <option value="">{parentMissing ? '—' : ready ? t('profile.select') : t('common.loading')}</option>
                      {ready && opt.items.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          {errors.location && <p className="text-sm font-semibold text-danger">{errors.location}</p>}
          {formError && <p role="alert" className="rounded-xl bg-danger-container px-3 py-2 text-sm font-semibold text-on-danger-container" data-testid="create-error">{formError}</p>}
          <button type="submit" disabled={creating} className="btn-cta w-full sm:w-auto">{creating ? t('common.saving') : t('adm.createBtn')}</button>
        </form>

        {/* Directory */}
        <section className="panel-card space-y-3 p-3 sm:p-4" aria-label={t('adm.directory')}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <h2 className="font-display text-lg font-bold text-navy sm:flex-1">
              {t('adm.directory')} {pagination && <span className="text-sm font-semibold text-on-surface-variant" data-testid="dir-total">({pagination.total})</span>}
            </h2>
            <input type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder={t('adm.search')} aria-label={t('adm.search')} className="form-input-brand sm:max-w-xs" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label={t('adm.roleFilter')} value={query.role} onChange={(e) => setFilter({ role: e.target.value })} className="form-input-brand py-2">
              <option value="">{t('team.allRoles')}</option>
              {ROLE_FILTERS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select aria-label={t('adm.activeFilter')} value={query.active} onChange={(e) => setFilter({ active: e.target.value })} className="form-input-brand py-2">
              <option value="">{t('adm.anyStatus')}</option>
              <option value="true">{t('common.active')}</option>
              <option value="false">{t('common.inactive')}</option>
            </select>
          </div>

          {dirLoading ? (
            <Skeleton />
          ) : dir.failed ? (
            <EmptyState icon="cloud_off" title={t('detail.error.title')} actionLabel={t('common.retry')} onAction={refreshAll} />
          ) : dir.users.length === 0 ? (
            <EmptyState icon="group_off" title={t('team.empty.title')} description={t('team.empty.body')} />
          ) : (
            <ul className="space-y-2" data-testid="dir-list">
              {dir.users.map((u) => {
                const active = u.isActive !== false;
                const self = sameId(u._id, myId);
                return (
                  <li key={u._id} className="flex flex-col gap-2 rounded-xl border border-outline-variant p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="break-words font-semibold text-on-surface">{u.fullName}</span>
                        {self && <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-bold text-navy">{t('adm.you')}</span>}
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? 'bg-success-container text-on-success-container' : 'bg-archived-container text-archived'}`}>{active ? t('common.active') : t('common.inactive')}</span>
                      </p>
                      <p className="break-all text-xs text-on-surface-variant">{u.email}{u.phoneNumber ? ` · ${u.phoneNumber}` : ''}</p>
                      <p className="text-xs font-semibold text-navy">{u.role}{u.assignedLocationId ? <> · <LocationName code={u.assignedLocationId} /></> : null}</p>
                    </div>
                    <button
                      type="button"
                      disabled={self}
                      title={self ? t('adm.selfLock') : undefined}
                      onClick={() => setConfirm({ target: u, next: !active })}
                      className={`min-h-10 shrink-0 rounded-xl border px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-danger text-danger hover:bg-danger-container' : 'border-success text-success hover:bg-success-container'}`}
                    >
                      {active ? t('team.deactivate') : t('team.activate')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {pagination && pagination.pages > 1 && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <button type="button" disabled={query.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))} className="btn-secondary">
                <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>{t('adm.prev')}
              </button>
              <span className="text-sm font-semibold text-on-surface-variant" data-testid="dir-page">{t('adm.page', 'Page {n} of {total}', { n: pagination.page, total: pagination.pages })}</span>
              <button type="button" disabled={query.page >= pagination.pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))} className="btn-secondary">
                {t('adm.next')}<span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {confirm && (
        <ConfirmDialog
          title={t(confirm.next ? 'team.activateTitle' : 'team.deactivateTitle')}
          message={t(confirm.next ? 'team.activateBody' : 'team.deactivateBody', '', { name: confirm.target.fullName })}
          confirmLabel={t(confirm.next ? 'team.activate' : 'team.deactivate')}
          danger={!confirm.next}
          busy={toggleBusy}
          onConfirm={applyToggle}
          onCancel={() => setConfirm(null)}
        />
      )}
    </AppShell>
  );
}
