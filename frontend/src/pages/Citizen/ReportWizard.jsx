/**
 * ReportWizard — file a new report.
 * Pre-fills the saved default location, offers every jurisdiction tier in the chosen
 * path, checks nearby open duplicates ("Me Too"), and uploads evidence with progress.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import AppShell from '../../components/layout/AppShell';
import { validateFile, formatFileSize, progressHandler } from '../../utils/sizeChecker';
import { compressImage } from '../../utils/imageCompressor';

const CATEGORIES = ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'];
const PUBLIC_CATEGORIES = ['Water', 'Road', 'Electricity'];
const LEVELS = ['province', 'district', 'sector', 'cell', 'village'];
const CHILD_PATH = { district: 'districts', sector: 'sectors', cell: 'cells', village: 'villages' };
const MAX_FILES = 5;
const EMPTY_CODES = { province: '', district: '', sector: '', cell: '', village: '' };
const EMPTY_OPTIONS = { province: [], district: [], sector: [], cell: [], village: [] };

/** Fetch one level of the hierarchy as `{ value, label }` options. */
async function fetchLevel(level, parentCode) {
  const url = level === 'province' ? '/locations/provinces' : `/locations/${CHILD_PATH[level]}/${parentCode}`;
  const { data } = await api.get(url);
  const key = level === 'province' ? 'provinces' : CHILD_PATH[level];
  const list = data?.data?.[key];
  if (!Array.isArray(list)) throw new Error('Unexpected locations response');
  return list.map((item) => ({ value: item.code, label: item.name }));
}

function Select({ id, label, value, onChange, options, disabled }) {
  const { t } = useLanguage();
  return (
    <div>
      <label className="form-label-brand" htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="form-input-brand disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="">{t('wiz.selectOne', 'Select {level}', { level: label })}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <section className="panel-card space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-base font-bold text-navy">{title}</h2>
        {subtitle && <p className="text-sm text-on-surface-variant">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export default function ReportWizard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const pickerRef = useRef(null);
  const cameraRef = useRef(null);

  const [form, setForm] = useState({ title: '', category: '', description: '', isAnonymous: false });
  const [codes, setCodes] = useState(EMPTY_CODES);
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [locStatus, setLocStatus] = useState('loading'); // loading | ready | error
  const [attempt, setAttempt] = useState(0);
  const [targetDepth, setTargetDepth] = useState(null);

  const [files, setFiles] = useState([]); // { id, file, preview }
  const [mediaNotes, setMediaNotes] = useState([]);
  const [mediaErrors, setMediaErrors] = useState([]);

  const [coords, setCoords] = useState(null);
  const [geo, setGeo] = useState({ busy: false, error: '' });

  const [dup, setDup] = useState({ key: '', issues: [], failed: false });
  const [dismissedKey, setDismissedKey] = useState('');
  const [debounced, setDebounced] = useState('');
  const [votingId, setVotingId] = useState('');

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  const defaultLocation = user?.defaultLocation;

  /* ── Load provinces and pre-fill the saved default location ─────────────── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const nextOptions = { ...EMPTY_OPTIONS, province: await fetchLevel('province') };
        const nextCodes = { ...EMPTY_CODES };
        for (let i = 0; i < LEVELS.length; i += 1) {
          const level = LEVELS[i];
          const saved = defaultLocation?.[level];
          if (!saved || !nextOptions[level].some((o) => o.value === saved)) break;
          nextCodes[level] = saved;
          const child = LEVELS[i + 1];
          if (child && defaultLocation?.[child]) nextOptions[child] = await fetchLevel(child, saved);
        }
        if (cancelled) return;
        setOptions(nextOptions);
        setCodes(nextCodes);
        setLocStatus('ready');
      } catch {
        if (!cancelled) setLocStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [attempt, defaultLocation]);

  const retryLocations = () => {
    setLocStatus('loading');
    setAttempt((n) => n + 1);
  };

  const onLevelChange = async (level, value) => {
    const idx = LEVELS.indexOf(level);
    const child = LEVELS[idx + 1];
    setCodes((prev) => {
      const next = { ...prev, [level]: value };
      LEVELS.slice(idx + 1).forEach((l) => { next[l] = ''; });
      return next;
    });
    setOptions((prev) => {
      const next = { ...prev };
      LEVELS.slice(idx + 1).forEach((l) => { next[l] = []; });
      return next;
    });
    setTargetDepth(null);
    if (!value || !child) return;
    try {
      const list = await fetchLevel(child, value);
      setOptions((prev) => ({ ...prev, [child]: list }));
      setLocStatus('ready');
    } catch {
      setLocStatus('error');
    }
  };

  /* ── Derived location + jurisdiction ────────────────────────────────────── */
  const path = useMemo(() => {
    const out = [];
    for (const level of LEVELS) {
      if (!codes[level]) break;
      out.push(codes[level]);
    }
    return out;
  }, [codes]);
  const effectiveDepth = path.length === 0 ? 0 : (targetDepth && targetDepth <= path.length ? targetDepth : Math.min(path.length, 4));
  // Compare at cell level (or sector when no cell is chosen) so a village pick still finds neighbours.
  const duplicateCode = path.length >= 4 ? path[3] : path.length === 3 ? path[2] : '';

  /* ── Nearby open duplicates ─────────────────────────────────────────────── */
  const dupEnabled = PUBLIC_CATEGORIES.includes(form.category) && !form.isAnonymous && Boolean(duplicateCode);
  const dupKey = dupEnabled ? `${form.category}|${duplicateCode}` : '';

  useEffect(() => {
    if (!dupKey) return undefined;
    const id = setTimeout(() => setDebounced(dupKey), 300);
    return () => clearTimeout(id);
  }, [dupKey]);

  useEffect(() => {
    if (!debounced) return undefined;
    let cancelled = false;
    const [category, locationCode] = debounced.split('|');
    api.get('/issues/nearby-open', { params: { category, locationCode } })
      .then(({ data }) => { if (!cancelled) setDup({ key: debounced, issues: data?.data?.issues ?? [], failed: false }); })
      .catch(() => { if (!cancelled) setDup({ key: debounced, issues: [], failed: true }); });
    return () => { cancelled = true; };
  }, [debounced]);

  const dupReady = dupKey && dup.key === dupKey && debounced === dupKey;
  const showDup = Boolean(dupKey) && dismissedKey !== dupKey && (!dupReady || dup.issues.length > 0);

  const toggleVote = async (item) => {
    if (votingId) return;
    setVotingId(item._id);
    try {
      const { data } = await api.post(`/issues/${item._id}/upvote`);
      const { upvoted, upvoteCount } = data?.data ?? {};
      setDup((prev) => ({
        ...prev,
        issues: prev.issues.map((x) => (x._id === item._id ? { ...x, hasUpvoted: upvoted, upvoteCount } : x)),
      }));
    } catch (err) {
      toast.error(err.response?.data?.message ?? t('wiz.dup.failed'));
    } finally {
      setVotingId('');
    }
  };

  /* ── GPS ────────────────────────────────────────────────────────────────── */
  const locateMe = () => {
    if (!navigator.geolocation) {
      setGeo({ busy: false, error: t('wiz.gpsUnsupported') });
      return;
    }
    setGeo({ busy: true, error: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setCoords(Number.isFinite(latitude) && Number.isFinite(longitude) ? { lat: latitude, lng: longitude } : null);
        setGeo({ busy: false, error: '' });
      },
      (err) => setGeo({ busy: false, error: err.code === 1 ? t('wiz.gpsDenied') : t('wiz.gpsUnavailable') }),
      { timeout: 10000, enableHighAccuracy: true },
    );
  };

  /* ── Media ──────────────────────────────────────────────────────────────── */
  const filesRef = useRef(files);
  useEffect(() => { filesRef.current = files; }, [files]);
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.preview)), []);

  const addFiles = async (picked) => {
    const incoming = Array.from(picked ?? []);
    if (!incoming.length) return;
    const nextErrors = [];
    const nextNotes = [];
    const accepted = [];
    let room = MAX_FILES - filesRef.current.length;

    for (const original of incoming) {
      if (room <= 0) {
        nextErrors.push(t('wiz.maxFiles'));
        break;
      }
      const file = await compressImage(original);
      if (file !== original && file.size < original.size) nextNotes.push(t('wiz.compressed', '{name} was compressed.', { name: original.name }));
      const check = validateFile(file);
      if (!check.valid) {
        nextErrors.push(`${original.name}: ${check.error}`);
        continue;
      }
      accepted.push({ id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, file, preview: URL.createObjectURL(file) });
      room -= 1;
    }
    setMediaErrors(nextErrors);
    setMediaNotes(nextNotes);
    setFiles((prev) => [...prev, ...accepted]);
  };

  const removeFile = (id) => {
    setFiles((prev) => {
      const gone = prev.find((f) => f.id === id);
      if (gone) URL.revokeObjectURL(gone.preview);
      return prev.filter((f) => f.id !== id);
    });
  };

  const onPick = (e) => {
    addFiles(e.target.files);
    e.target.value = '';
  };

  /* ── Submit ─────────────────────────────────────────────────────────────── */
  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = t('wiz.err.title');
    if (!form.category) next.category = t('wiz.err.category');
    if (!form.description.trim()) next.description = t('wiz.err.description');
    if (!path.length) next.location = t('wiz.err.location');
    else if (!effectiveDepth) next.target = t('wiz.err.target');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitting || locStatus !== 'ready') return;
    setSubmitError('');
    if (!validate()) return;

    const fd = new FormData();
    fd.append('title', form.title.trim());
    fd.append('category', form.category);
    fd.append('description', form.description.trim());
    fd.append('targetJurisdictionLevel', path[effectiveDepth - 1]);
    fd.append('locationPath', JSON.stringify(path));
    fd.append('isAnonymous', String(form.isAnonymous));
    if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
      fd.append('coordinates', JSON.stringify({ lat: coords.lat, lng: coords.lng }));
    }
    files.forEach((f) => fd.append('media', f.file));

    setSubmitting(true);
    setProgress(0);
    try {
      const { data } = await api.post('/issues', fd, {
        // The client default is JSON, which would flatten the files out of the FormData.
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: progressHandler(setProgress),
      });
      const issue = data?.data?.issue;
      toast.success(t('wiz.success', 'Report submitted. Tracking ID {id}', { id: issue?.trackingId ?? '' }));
      navigate(issue?._id ? `/issue/${issue._id}` : '/dashboard');
    } catch (err) {
      const status = err.response?.status;
      setSubmitError(status === 413 ? t('wiz.err.tooLarge') : (err.response?.data?.message ?? t('wiz.err.generic')));
      setSubmitting(false);
    }
  };

  const labelOf = useCallback((level) => t(`profile.${level}`), [t]);
  const field = (name) => errors[name] && <p role="alert" className="mt-1 text-sm font-medium text-danger">{errors[name]}</p>;
  const blocked = locStatus !== 'ready';

  return (
    <AppShell title={t('wiz.title')}>
      <form onSubmit={submit} noValidate className="mx-auto max-w-2xl space-y-4" aria-describedby="wiz-intro">
        <p id="wiz-intro" className="text-sm text-on-surface-variant">{t('wiz.intro')}</p>

        <Section title={t('wiz.details')}>
          <div>
            <label className="form-label-brand" htmlFor="wiz-title">{t('wiz.issueTitle')}</label>
            <input
              id="wiz-title"
              type="text"
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder={t('wiz.issueTitlePh')}
              className="form-input-brand"
            />
            {field('title')}
          </div>
          <div>
            <label className="form-label-brand" htmlFor="wiz-category">{t('wiz.category')}</label>
            <select
              id="wiz-category"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="form-input-brand"
            >
              <option value="">{t('wiz.categoryPh')}</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t(`wiz.cat.${c}`)}</option>)}
            </select>
            {field('category')}
          </div>
          <div>
            <label className="form-label-brand" htmlFor="wiz-description">{t('wiz.description')}</label>
            <textarea
              id="wiz-description"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder={t('wiz.descriptionPh')}
              className="form-input-brand resize-none"
            />
            {field('description')}
          </div>
        </Section>

        <Section title={t('wiz.location')} subtitle={t('wiz.locationSub')}>
          {locStatus === 'error' && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-danger-container p-3 text-sm font-medium text-danger">
              <span className="material-symbols-outlined" aria-hidden="true">error</span>
              <span className="min-w-0 flex-1">{t('wiz.locLoadError')}</span>
              <button type="button" onClick={retryLocations} className="btn-secondary !py-1.5">{t('common.retry')}</button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LEVELS.map((level, i) => (
              <Select
                key={level}
                id={`wiz-${level}`}
                label={labelOf(level)}
                value={codes[level]}
                onChange={(e) => onLevelChange(level, e.target.value)}
                options={options[level]}
                disabled={locStatus === 'loading' || (i > 0 && !codes[LEVELS[i - 1]]) || options[level].length === 0}
              />
            ))}
          </div>
          {field('location')}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={locateMe} disabled={geo.busy} className="btn-secondary">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">my_location</span>
              {geo.busy ? t('wiz.gpsLocating') : t('wiz.gps')}
            </button>
            {coords && (
              <>
                <span className="rounded-full bg-success-container px-3 py-1 text-xs font-semibold text-on-success-container" data-testid="gps-preview">
                  {t('wiz.gpsSet', 'Pinned: {lat}, {lng}', { lat: coords.lat.toFixed(5), lng: coords.lng.toFixed(5) })}
                </span>
                <button type="button" onClick={() => setCoords(null)} className="text-sm font-semibold text-navy underline">{t('wiz.gpsClear')}</button>
              </>
            )}
          </div>
          {geo.error && <p role="alert" className="text-sm font-medium text-danger">{geo.error}</p>}
        </Section>

        <Section title={t('wiz.target')} subtitle={t('wiz.targetSub')}>
          {path.length === 0 ? (
            <p className="text-sm text-on-surface-variant">{t('wiz.targetNeedLocation')}</p>
          ) : (
            <div role="radiogroup" aria-label={t('wiz.target')} className="space-y-2">
              {path.map((code, i) => {
                const depth = i + 1;
                const checked = effectiveDepth === depth;
                return (
                  <label
                    key={code}
                    className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 ${checked ? 'border-navy bg-navy-soft' : 'border-outline-variant hover:bg-surface-container-lowest'}`}
                  >
                    <input
                      type="radio"
                      name="wiz-target"
                      checked={checked}
                      onChange={() => setTargetDepth(depth)}
                      className="mt-1 h-4 w-4 accent-navy"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-on-surface">
                        {t(`wiz.target.${depth}`)}
                        <span className="ml-2 font-normal text-on-surface-variant">{options[LEVELS[i]].find((o) => o.value === code)?.label}</span>
                      </span>
                      <span className="block text-sm text-on-surface-variant">{t(`wiz.target.${depth}d`)}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          {field('target')}
        </Section>

        <Section title={t('wiz.anon')}>
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              role="switch"
              checked={form.isAnonymous}
              onChange={(e) => setForm((p) => ({ ...p, isAnonymous: e.target.checked }))}
              className="mt-1 h-5 w-5 accent-navy"
            />
            <span className="text-sm text-on-surface-variant">{t('wiz.anonHelp')}</span>
          </label>
        </Section>

        {showDup && (
          <section className="rounded-2xl border border-amber-300 bg-warning-container p-4" aria-live="polite" data-testid="duplicates">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-on-warning-container">{t('wiz.dup.title')}</h2>
                <p className="text-sm text-on-warning-container/80">{dupReady ? t('wiz.dup.sub') : t('wiz.dup.loading')}</p>
              </div>
              <button type="button" onClick={() => setDismissedKey(dupKey)} className="shrink-0 rounded-full px-3 py-1 text-sm font-semibold text-on-warning-container hover:bg-white/50">
                {t('wiz.dup.dismiss')}
              </button>
            </div>
            {dupReady && (
              <ul className="mt-3 space-y-2">
                {dup.issues.map((item) => (
                  <li key={item._id} className="flex items-center gap-3 rounded-xl bg-white p-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-bold text-navy">{item.trackingId}</p>
                      <p className="truncate text-sm font-semibold text-on-surface">{item.title}</p>
                      <p className="text-xs text-on-surface-variant">{t('card.upvotes', '{n} upvotes', { n: item.upvoteCount })}</p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={item.hasUpvoted}
                      disabled={votingId === item._id}
                      onClick={() => toggleVote(item)}
                      className={`inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border px-3 text-sm font-bold ${item.hasUpvoted ? 'border-navy bg-navy text-white' : 'border-navy text-navy hover:bg-navy-soft'}`}
                    >
                      <span className={`material-symbols-outlined ${item.hasUpvoted ? 'icon-fill' : ''}`} style={{ fontSize: '18px' }} aria-hidden="true">thumb_up</span>
                      {item.hasUpvoted ? t('wiz.dup.added') : t('wiz.dup.meToo')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <Section title={t('wiz.media')} subtitle={t('wiz.mediaSub')}>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => cameraRef.current?.click()} disabled={files.length >= MAX_FILES || submitting} className="btn-secondary">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">photo_camera</span>
              {t('wiz.takePhoto')}
            </button>
            <button type="button" onClick={() => pickerRef.current?.click()} disabled={files.length >= MAX_FILES || submitting} className="btn-secondary">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">upload_file</span>
              {t('wiz.chooseFiles')}
            </button>
            <input ref={cameraRef} type="file" accept="image/jpeg,image/png" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPick} data-testid="camera-input" />
            <input ref={pickerRef} type="file" accept="image/jpeg,image/png,video/mp4,video/quicktime,video/3gpp" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onPick} data-testid="file-input" />
          </div>

          {mediaErrors.map((m) => <p key={m} role="alert" className="text-sm font-medium text-danger">{m}</p>)}
          {mediaNotes.map((m) => <p key={m} className="text-sm font-medium text-success">{m}</p>)}

          {files.length > 0 && (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {files.map(({ id, file, preview }) => (
                <li key={id} className="relative overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
                  {file.type.startsWith('video') ? (
                    <video src={preview} muted className="h-20 w-full object-cover" />
                  ) : (
                    <img src={preview} alt={file.name} className="h-20 w-full object-cover" />
                  )}
                  <p className="truncate px-1 py-0.5 text-[11px] text-on-surface-variant">{formatFileSize(file.size)}</p>
                  <button
                    type="button"
                    onClick={() => removeFile(id)}
                    disabled={submitting}
                    aria-label={t('wiz.remove', 'Remove {name}', { name: file.name })}
                    className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden="true">close</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {submitError && <p role="alert" className="rounded-xl bg-danger-container px-4 py-3 text-sm font-medium text-danger">{submitError}</p>}

        {submitting && files.length > 0 && (
          <div role="progressbar" aria-label={t('wiz.progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2.5 overflow-hidden rounded-full bg-surface-container-high">
            <div className="h-full bg-cta transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        )}

        <button type="submit" disabled={submitting || blocked} className="btn-cta w-full !py-3" data-testid="wizard-submit">
          {submitting ? t('wiz.submitting', 'Uploading {n}%', { n: progress }) : t('wiz.submit')}
        </button>
      </form>
    </AppShell>
  );
}
