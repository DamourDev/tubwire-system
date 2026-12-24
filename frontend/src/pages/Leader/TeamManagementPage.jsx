/**
 * TeamManagementPage (/leader/team)
 *  - Province / District / Sector leaders: list + create + activate/deactivate direct subordinates.
 *  - Country Leader: read-only nationwide directory.
 *  - Cell Leader: explanation only (villages have no separate login tier).
 */

import { useEffect, useMemo, useState } from 'react';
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
import { LEADER_ROLES, LEVELS, canManageTeam, childRoleOf, leaderDepth, sameId, userIdOf } from '../../utils/roles';
import { errorMessage } from '../../utils/apiErrors';

const BLANK = { fullName: '', email: '', phoneNumber: '', password: '', assignedLocationId: '', preferredLanguage: 'en' };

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

function CreateForm({ role, parentCode, childLevel, onCreated }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locTick, setLocTick] = useState(0);
  const [loc, setLoc] = useState({ key: '', items: [], failed: false });

  const locKey = `${childLevel}|${parentCode}|${locTick}`;
  useEffect(() => {
    let cancelled = false;
    fetchLocations(childLevel, parentCode)
      .then((items) => { if (!cancelled) setLoc({ key: locKey, items, failed: false }); })
      .catch(() => { if (!cancelled) setLoc({ key: locKey, items: [], failed: true }); });
    return () => { cancelled = true; };
  }, [childLevel, parentCode, locKey]);
  const locLoading = loc.key !== locKey;

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = t('profile.err.nameRequired');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = t('team.err.email');
    if (!form.phoneNumber.trim()) next.phoneNumber = t('profile.err.phoneRequired');
    if (form.password.length < 6) next.password = t('team.err.password');
    if (!form.assignedLocationId) next.assignedLocationId = t('team.err.location');
    return next;
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api.post('/users/subordinates', {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        password: form.password,
        assignedLocationId: form.assignedLocationId,
        preferredLanguage: form.preferredLanguage,
      });
      toast.success(t('team.created', '{role} created.', { role }));
      setForm(BLANK);
      onCreated();
    } catch (err) {
      const message = errorMessage(err, t('team.createFailed'));
      setFormError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div>
      <label htmlFor={`team-${name}`} className="form-label-brand">{label}</label>
      <input id={`team-${name}`} value={form[name]} onChange={set(name)} disabled={busy} className="form-input-brand" aria-invalid={Boolean(errors[name])} {...props} />
      {errors[name] && <p className="mt-1 text-sm font-semibold text-danger">{errors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="panel-card space-y-3 p-4" aria-label={t('team.create', 'Create {role}', { role })}>
      <h2 className="font-display text-lg font-bold text-navy">{t('team.create', 'Create {role}', { role })}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {field('fullName', t('profile.fullName'), { autoComplete: 'off' })}
        {field('email', t('profile.email'), { type: 'email', autoComplete: 'off' })}
        {field('phoneNumber', t('profile.phone'), { type: 'tel', autoComplete: 'off' })}
        {field('password', t('team.password'), { type: 'password', autoComplete: 'new-password' })}
        <div>
          <label htmlFor="team-location" className="form-label-brand">{t(`ldr.level.${childLevel}`)}</label>
          {loc.failed && !locLoading ? (
            <div className="flex items-center gap-2 rounded-xl border border-danger px-3 py-2 text-sm text-danger" role="alert">
              <span className="min-w-0 flex-1">{t('profile.locationError')}</span>
              <button type="button" onClick={() => setLocTick((n) => n + 1)} className="font-bold underline">{t('common.retry')}</button>
            </div>
          ) : (
            <select id="team-location" value={form.assignedLocationId} onChange={set('assignedLocationId')} disabled={busy || locLoading} className="form-input-brand" aria-invalid={Boolean(errors.assignedLocationId)}>
              <option value="">{locLoading ? t('common.loading') : t('profile.select')}</option>
              {loc.items.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          )}
          {errors.assignedLocationId && <p className="mt-1 text-sm font-semibold text-danger">{errors.assignedLocationId}</p>}
        </div>
        <div>
          <label htmlFor="team-lang" className="form-label-brand">{t('profile.language')}</label>
          <select id="team-lang" value={form.preferredLanguage} onChange={set('preferredLanguage')} disabled={busy} className="form-input-brand">
            <option value="en">English</option>
            <option value="rw">Kinyarwanda</option>
          </select>
        </div>
      </div>
      {formError && <p role="alert" className="rounded-xl bg-danger-container px-3 py-2 text-sm font-semibold text-on-danger-container">{formError}</p>}
      <button type="submit" disabled={busy || locLoading} className="btn-cta w-full sm:w-auto">{busy ? t('common.saving') : t('team.createBtn')}</button>
    </form>
  );
}

export default function TeamManagementPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();

  const role = user?.role;
  const depth = leaderDepth(role);
  const manager = canManageTeam(role);
  const national = role === 'Country Leader';
  const childRole = childRoleOf(role);

  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ key: '', leaders: [], failed: false });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [toggleBusy, setToggleBusy] = useState(false);

  const enabled = manager || national;
  const key = `${role}|${tick}`;
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    api.get('/users/subordinates')
      .then(({ data }) => { if (!cancelled) setState({ key, leaders: data?.data?.leaders ?? [], failed: false }); })
      .catch(() => { if (!cancelled) setState({ key, leaders: [], failed: true }); });
    return () => { cancelled = true; };
  }, [enabled, key]);

  const loading = enabled && state.key !== key;
  const myId = userIdOf(user);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.leaders.filter((l) => {
      if (roleFilter && l.role !== roleFilter) return false;
      if (activeFilter === 'active' && l.isActive === false) return false;
      if (activeFilter === 'inactive' && l.isActive !== false) return false;
      if (q && !`${l.fullName} ${l.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.leaders, search, roleFilter, activeFilter]);

  const applyToggle = async () => {
    const { leader, next } = confirm;
    setToggleBusy(true);
    setBusyId(leader._id);
    try {
      await api.patch(`/users/subordinates/${leader._id}/status`, { isActive: next });
      toast.success(t(next ? 'team.activated' : 'team.deactivated', next ? '{name} activated.' : '{name} deactivated.', { name: leader.fullName }));
      setConfirm(null);
      setTick((n) => n + 1);
    } catch (err) {
      toast.error(errorMessage(err, t('team.toggleFailed')));
      setConfirm(null);
    } finally {
      setToggleBusy(false);
      setBusyId('');
    }
  };

  if (role === 'Cell Leader') {
    return (
      <AppShell title={t('team.title')}>
        <EmptyState icon="holiday_village" title={t('team.cell.title')} description={t('team.cell.body')} />
      </AppShell>
    );
  }
  if (!enabled) {
    return <AppShell title={t('team.title')}><EmptyState icon="lock" title={t('detail.forbidden.title')} /></AppShell>;
  }

  const roleChips = national ? LEADER_ROLES.slice(1) : LEADER_ROLES.slice(depth + 1, 5);

  return (
    <AppShell title={t('team.title')}>
      <div className="space-y-4">
        <p className="text-sm text-on-surface-variant">{t(national ? 'team.sub.national' : 'team.sub', 'Create and manage the {role}s under you.', { role: childRole })}</p>

        {manager && (
          <CreateForm
            key={role}
            role={childRole}
            parentCode={user.assignedLocationId}
            childLevel={LEVELS[depth]}
            onCreated={() => setTick((n) => n + 1)}
          />
        )}

        <section className="panel-card space-y-3 p-3 sm:p-4" aria-label={t('team.list')}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <h2 className="font-display text-lg font-bold text-navy sm:flex-1">
              {t('team.list')} <span className="text-sm font-semibold text-on-surface-variant" data-testid="team-count">({visible.length})</span>
            </h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('team.search')}
              aria-label={t('team.search')}
              className="form-input-brand sm:max-w-xs"
            />
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            <Chip active={!roleFilter} onClick={() => setRoleFilter('')}>{t('team.allRoles')}</Chip>
            {roleChips.map((r) => <Chip key={r} active={roleFilter === r} onClick={() => setRoleFilter(roleFilter === r ? '' : r)}>{r}</Chip>)}
            <span className="mx-1 w-px shrink-0 bg-outline-variant" aria-hidden="true" />
            <Chip active={activeFilter === ''} onClick={() => setActiveFilter('')}>{t('dash.tab.all')}</Chip>
            <Chip active={activeFilter === 'active'} onClick={() => setActiveFilter(activeFilter === 'active' ? '' : 'active')}>{t('common.active')}</Chip>
            <Chip active={activeFilter === 'inactive'} onClick={() => setActiveFilter(activeFilter === 'inactive' ? '' : 'inactive')}>{t('common.inactive')}</Chip>
          </div>

          {loading ? (
            <Skeleton />
          ) : state.failed ? (
            <EmptyState icon="cloud_off" title={t('detail.error.title')} actionLabel={t('common.retry')} onAction={() => setTick((n) => n + 1)} />
          ) : visible.length === 0 ? (
            <EmptyState icon="group" title={t('team.empty.title')} description={t('team.empty.body')} />
          ) : (
            <ul className="space-y-2" data-testid="team-list">
              {visible.map((leader) => {
                const active = leader.isActive !== false;
                const direct = sameId(leader.supervisorId, myId);
                return (
                  <li key={leader._id} className="flex flex-col gap-2 rounded-xl border border-outline-variant p-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="break-words font-semibold text-on-surface">{leader.fullName}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? 'bg-success-container text-on-success-container' : 'bg-archived-container text-archived'}`}>
                          {active ? t('common.active') : t('common.inactive')}
                        </span>
                      </p>
                      <p className="break-all text-xs text-on-surface-variant">{leader.email}{leader.phoneNumber ? ` · ${leader.phoneNumber}` : ''}</p>
                      <p className="text-xs font-semibold text-navy">
                        {leader.role}{leader.assignedLocationId ? <> · <LocationName code={leader.assignedLocationId} /></> : null}
                      </p>
                    </div>
                    {manager && (
                      <button
                        type="button"
                        disabled={!direct || busyId === leader._id}
                        title={direct ? undefined : t('team.notDirect')}
                        onClick={() => (active ? setConfirm({ leader, next: false }) : setConfirm({ leader, next: true }))}
                        className={`min-h-10 shrink-0 rounded-xl border px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-danger text-danger hover:bg-danger-container' : 'border-success text-success hover:bg-success-container'}`}
                      >
                        {active ? t('team.deactivate') : t('team.activate')}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {confirm && (
        <ConfirmDialog
          title={t(confirm.next ? 'team.activateTitle' : 'team.deactivateTitle')}
          message={t(confirm.next ? 'team.activateBody' : 'team.deactivateBody', '', { name: confirm.leader.fullName })}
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
