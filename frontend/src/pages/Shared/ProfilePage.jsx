/**
 * ProfilePage — edit name, phone, language and the saved default location.
 * Location dropdowns cascade Province → District → Sector → Cell → Village via /api/locations.
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import AppShell from '../../components/layout/AppShell';
import TextField from '../../components/common/TextField';
import { SkeletonBlock } from '../../components/common/Skeleton';
import { initialsOf } from '../../components/layout/navConfig';

const LEVELS = ['province', 'district', 'sector', 'cell', 'village'];
const CHILD_PATH = { district: 'districts', sector: 'sectors', cell: 'cells', village: 'villages' };
const LIST_KEY = { province: 'provinces', district: 'districts', sector: 'sectors', cell: 'cells', village: 'villages' };
const EMPTY_LOC = { province: '', district: '', sector: '', cell: '', village: '' };

const locationFrom = (u) => Object.fromEntries(LEVELS.map((k) => [k, u?.defaultLocation?.[k] || '']));

function SummaryRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-sm text-on-surface-variant">{label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-semibold text-on-surface">{children}</dd>
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { t, lang, hydrateLang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(() => ({
    fullName: user?.name || user?.fullName || '',
    phoneNumber: user?.phoneNumber || '',
    preferredLanguage: user?.preferredLanguage || lang,
  }));
  const [loc, setLoc] = useState(() => locationFrom(user));
  const [options, setOptions] = useState({});
  const [locError, setLocError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [assignedName, setAssignedName] = useState('');

  /** Load the option list for one level given its parent code; resolves to the list. */
  const loadLevel = useCallback(async (level, parentCode) => {
    const url = level === 'province' ? '/locations/provinces' : `/locations/${CHILD_PATH[level]}/${parentCode}`;
    const { data } = await api.get(url);
    return data?.data?.[LIST_KEY[level]] ?? [];
  }, []);

  // Fetch the option lists for the saved selection (and provinces) once on mount.
  const [loadTick, setLoadTick] = useState(0);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const next = { province: await loadLevel('province') };
        for (let i = 1; i < LEVELS.length; i++) {
          const parent = loc[LEVELS[i - 1]];
          if (!parent) break;
          next[LEVELS[i]] = await loadLevel(LEVELS[i], parent);
        }
        if (active) {
          setOptions(next);
          setLocError('');
        }
      } catch {
        if (active) setLocError(t('profile.locationError'));
      }
    })();
    return () => { active = false; };
    // Runs on mount and on explicit retry only; later changes load their own child list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTick]);

  // Resolve a leader's assigned location name.
  useEffect(() => {
    const code = user?.assignedLocationId;
    if (!code) return undefined;
    let active = true;
    api.get(`/locations/code/${code}`)
      .then(({ data }) => {
        const found = data?.data?.location ?? data?.data;
        if (active && found?.name) setAssignedName(`${found.name} (${code})`);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.assignedLocationId]);

  const handleField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleLocation = async (level, value) => {
    const index = LEVELS.indexOf(level);
    const nextLoc = { ...EMPTY_LOC };
    LEVELS.slice(0, index).forEach((k) => { nextLoc[k] = loc[k]; });
    nextLoc[level] = value;
    setLoc(nextLoc);

    const child = LEVELS[index + 1];
    setOptions((prev) => {
      const cleared = { ...prev };
      LEVELS.slice(index + 1).forEach((k) => { delete cleared[k]; });
      return cleared;
    });
    if (!value || !child) return;
    try {
      const list = await loadLevel(child, value);
      setOptions((prev) => ({ ...prev, [child]: list }));
      setLocError('');
    } catch {
      setLocError(t('profile.locationError'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const next = {};
    if (!form.fullName.trim()) next.fullName = t('profile.err.nameRequired');
    if (!form.phoneNumber.trim()) next.phoneNumber = t('profile.err.phoneRequired');
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        preferredLanguage: form.preferredLanguage,
        defaultLocation: loc.province
          ? Object.fromEntries(LEVELS.map((k) => [k, loc[k] || null]))
          : null,
      };
      const { data } = await api.put('/auth/profile', payload);
      const saved = data?.data?.user;
      if (saved) updateUser({ ...user, ...saved, name: saved.fullName });
      hydrateLang(saved?.preferredLanguage ?? form.preferredLanguage);
      toast.success(t('toast.profileSaved'));
    } catch (err) {
      toast.error(err.response?.data?.message || t('toast.profileFailed'));
    } finally {
      setSaving(false);
    }
  };

  const name = user?.name || user?.fullName || '';
  const isLeader = (user?.role || '').includes('Leader');
  const active = user?.isActive !== false;

  const selectClass = 'w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-sm focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20 disabled:opacity-60';

  return (
    <AppShell title={t('profile.title')}>
      <div className="grid gap-5 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="space-y-5 lg:col-span-2" noValidate>
          <section className="panel-card space-y-4 p-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-navy">{t('profile.personal')}</h2>
              <p className="text-sm text-on-surface-variant">{t('profile.personalSub')}</p>
            </div>
            <TextField id="pf-name" name="fullName" label={t('profile.fullName')} icon="person" autoComplete="name"
              value={form.fullName} onChange={handleField} error={errors.fullName} />
            <TextField id="pf-phone" name="phoneNumber" type="tel" label={t('profile.phone')} icon="phone" autoComplete="tel"
              value={form.phoneNumber} onChange={handleField} error={errors.phoneNumber} />
            <div>
              <label htmlFor="pf-lang" className="mb-1 block text-sm font-semibold text-on-surface">{t('profile.language')}</label>
              <select id="pf-lang" name="preferredLanguage" value={form.preferredLanguage} onChange={handleField} className={selectClass}>
                <option value="en">English</option>
                <option value="rw">Kinyarwanda</option>
              </select>
            </div>
          </section>

          <section className="panel-card space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-navy">{t('profile.defaultLocation')}</h2>
                <p className="text-sm text-on-surface-variant">{t('profile.defaultLocationSub')}</p>
              </div>
              {loc.province && (
                <button type="button" onClick={() => handleLocation('province', '')} className="shrink-0 text-xs font-semibold text-navy hover:underline">
                  {t('profile.clearLocation')}
                </button>
              )}
            </div>

            {locError && (
              <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-container px-3 py-2 text-sm text-on-danger-container">
                <span>{locError}</span>
                <button type="button" onClick={() => setLoadTick((n) => n + 1)} className="font-bold underline">{t('common.retry')}</button>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {LEVELS.map((level, i) => {
                const list = options[level];
                const parentReady = i === 0 || !!loc[LEVELS[i - 1]];
                return (
                  <div key={level}>
                    <label htmlFor={`pf-${level}`} className="mb-1 block text-sm font-semibold text-on-surface">{t(`profile.${level}`)}</label>
                    {parentReady && !list && !locError ? (
                      <SkeletonBlock className="h-10 w-full" />
                    ) : (
                      <select
                        id={`pf-${level}`}
                        value={loc[level]}
                        disabled={!parentReady || !list}
                        onChange={(e) => handleLocation(level, e.target.value)}
                        className={selectClass}
                      >
                        <option value="">{t('profile.select')}</option>
                        {(list ?? []).map((o) => <option key={o.code} value={o.code}>{o.name}</option>)}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-cta px-8">
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </form>

        <aside className="space-y-5">
          <section className="panel-card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-navy font-display text-lg font-bold text-white">{initialsOf(name)}</span>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold text-navy">{name}</p>
                <p className="text-sm text-on-surface-variant">{user?.role}</p>
              </div>
            </div>
            <h2 className="mb-1 mt-4 text-xs font-bold uppercase tracking-wider text-on-surface-variant">{t('profile.account')}</h2>
            <dl className="divide-y divide-outline-variant/60">
              <SummaryRow label={t('profile.role')}>{user?.role}</SummaryRow>
              <SummaryRow label={t('profile.email')}><span title={t('profile.emailLocked')}>{user?.email}</span></SummaryRow>
              {isLeader && (
                <SummaryRow label={t('profile.assigned')}>
                  {user?.assignedLocationId ? (assignedName || user.assignedLocationId) : t('profile.nationwide')}
                </SummaryRow>
              )}
              <SummaryRow label={t('profile.status')}>
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${active ? 'border-emerald-400 bg-success-container text-on-success-container' : 'border-red-300 bg-danger-container text-on-danger-container'}`}>
                  <span className="material-symbols-outlined icon-fill" style={{ fontSize: '14px' }} aria-hidden="true">{active ? 'check_circle' : 'block'}</span>
                  {active ? t('common.active') : t('common.inactive')}
                </span>
              </SummaryRow>
            </dl>
          </section>

          <button
            type="button"
            onClick={() => { logout(); navigate('/login'); }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger-container/60 py-3 text-sm font-semibold text-danger hover:bg-danger-container"
          >
            <span className="material-symbols-outlined">logout</span>
            {t('profile.signOut')}
          </button>
        </aside>
      </div>
    </AppShell>
  );
}
