/**
 * LandingPage — public entry: hero, Report → Track → Resolve strip, live platform status.
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import AppHeader from '../../components/layout/AppHeader';
import { SkeletonBlock } from '../../components/common/Skeleton';

const STEPS = [
  { key: 'report', icon: 'campaign' },
  { key: 'track', icon: 'timeline' },
  { key: 'resolve', icon: 'task_alt' },
];

function Stat({ label, value, loading, muted }) {
  return (
    <div className="rounded-xl bg-white/10 p-4 text-center">
      {loading ? (
        <SkeletonBlock className="mx-auto h-8 w-16 bg-white/20" />
      ) : (
        <p className={`font-display font-bold ${muted ? 'text-base leading-8 text-white/80' : 'text-3xl text-white'}`}>{value}</p>
      )}
      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/70">{label}</p>
    </div>
  );
}

export default function LandingPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/issues/public-stats')
      .then(({ data }) => active && setStats(data?.data ?? null))
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, []);

  const loading = !stats && !failed;
  const hours = stats?.avgResponseTimeHours;
  const num = (n) => (typeof n === 'number' ? n.toLocaleString() : '—');

  return (
    <div className="min-h-screen bg-canvas text-on-background">
      <AppHeader variant="public" />

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20 lg:gap-16 lg:px-8">
          <div className="animate-fade-in">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-soft px-3 py-1 text-xs font-bold text-navy">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">location_on</span>
              {t('landing.badge')}
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight text-navy sm:text-5xl lg:text-6xl">
              {t('landing.headline')}
            </h1>
            <p className="mt-4 max-w-xl text-body-lg text-on-surface-variant">{t('landing.sub')}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-cta px-8 py-3 text-base">{t('landing.getStarted')}</Link>
              <Link to="/login" className="btn-secondary px-8 py-3 text-base">{t('landing.signIn')}</Link>
            </div>
          </div>

          {/* Steps */}
          <ol className="grid gap-3 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3" aria-label="Report, Track, Resolve">
            {STEPS.map((step, i) => (
              <li key={step.key} className="panel-card relative p-5">
                <span className="absolute right-4 top-4 font-display text-3xl font-bold text-surface-container-highest">{i + 1}</span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container">
                  <span className="material-symbols-outlined" aria-hidden="true">{step.icon}</span>
                </span>
                <h2 className="mt-3 font-display text-lg font-semibold text-navy">{t(`landing.step.${step.key}`)}</h2>
                <p className="mt-1 text-sm text-on-surface-variant">{t(`landing.step.${step.key}Desc`)}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Live status */}
        <section className="bg-navy" aria-labelledby="live-status">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <h2 id="live-status" className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white/80">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
              {t('landing.stats.title')}
            </h2>
            {failed ? (
              <p className="text-sm text-white/80">{t('landing.stats.unavailable')}</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat loading={loading} label={t('landing.stats.total')} value={num(stats?.total)} />
                <Stat loading={loading} label={t('landing.stats.solved')} value={num(stats?.solved)} />
                <Stat loading={loading} label={t('landing.stats.districts')} value={num(stats?.districtsCovered)} />
                <Stat
                  loading={loading}
                  muted={typeof hours !== 'number'}
                  label={t('landing.stats.response')}
                  value={typeof hours === 'number' ? `${hours}h` : t('landing.stats.baseline')}
                />
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-8 text-center text-sm text-on-surface-variant sm:px-6 lg:px-8">
        {t('landing.footer')}
      </footer>
    </div>
  );
}
