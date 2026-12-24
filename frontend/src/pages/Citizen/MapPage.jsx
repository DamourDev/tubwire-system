/**
 * MapPage — issues that carry real coordinates, shown on a Leaflet/OpenStreetMap map.
 * Pins are never invented: a report without valid numeric lat/lng is only counted.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getRoleType } from '../../components/layout/navConfig';
import { useLanguage } from '../../context/LanguageContext';
import AppShell from '../../components/layout/AppShell';
import StatusBadge from '../../components/common/StatusBadge';
import SlaBadge from '../../components/common/SlaBadge';
import EmptyState from '../../components/common/EmptyState';
import { SkeletonBlock } from '../../components/common/Skeleton';

const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const RWANDA_CENTER = [-1.94, 29.87];
const STATUS_CHIPS = [
  { value: '', labelKey: 'map.all' },
  { value: 'Pending', labelKey: 'dash.tab.pending' },
  { value: 'In Progress', labelKey: 'dash.tab.inProgress' },
  { value: 'Reported to Higher Level', labelKey: 'dash.tab.reported' },
  { value: 'Solved', labelKey: 'dash.tab.solved' },
  { value: 'Archived', labelKey: 'dash.tab.archived' },
];
const CATEGORIES = ['Water', 'Road', 'Electricity', 'Security', 'Social Welfare'];

/** The issue's point, or null when it has no valid numeric coordinates. */
function pointOf(issue) {
  const lat = issue?.coordinates?.lat;
  const lng = issue?.coordinates?.lng;
  const ok = typeof lat === 'number' && typeof lng === 'number'
    && Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return ok ? [lat, lng] : null;
}

function FitToPins({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 14);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
  }, [map, points]);
  return null;
}

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-9 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-semibold ${active ? 'border-navy bg-navy text-white' : 'border-outline-variant bg-white text-on-surface-variant hover:bg-surface-container'}`}
    >
      {children}
    </button>
  );
}

export default function MapPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState({ key: '', issues: [], failed: false });

  const key = `${status}|${category}|${tick}`;
  const loading = result.key !== key;

  useEffect(() => {
    let cancelled = false;
    const params = {};
    if (status) params.status = status;
    if (category) params.category = category;
    api.get('/issues', { params })
      .then(({ data }) => { if (!cancelled) setResult({ key, issues: data?.data?.issues ?? [], failed: false }); })
      .catch(() => { if (!cancelled) setResult({ key, issues: [], failed: true }); });
    return () => { cancelled = true; };
  }, [key, status, category]);

  const pinned = useMemo(
    () => result.issues.map((issue) => ({ issue, point: pointOf(issue) })).filter((x) => x.point),
    [result.issues],
  );
  const points = useMemo(() => pinned.map((x) => x.point), [pinned]);
  const unpinned = result.issues.length - pinned.length;

  return (
    <AppShell title={t('map.title')}>
      <div className="space-y-2">
        <div className="-mx-4 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label={t('map.filterStatus')}>
          <div className="flex w-max gap-2 pb-1">
            {STATUS_CHIPS.map((c) => (
              <Chip key={c.value || 'all'} active={status === c.value} onClick={() => setStatus(c.value)}>{t(c.labelKey)}</Chip>
            ))}
          </div>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0" role="group" aria-label={t('map.filterCategory')}>
          <div className="flex w-max gap-2 pb-1">
            <Chip active={category === ''} onClick={() => setCategory('')}>{t('map.all')}</Chip>
            {CATEGORIES.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{t(`wiz.cat.${c}`)}</Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!loading && !result.failed && (
            <p
              className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-white px-3 py-1 text-sm font-semibold text-navy"
              data-testid="map-counter"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">pin_drop</span>
              {t('map.counter', '{pinned} on map · {unpinned} without coordinates', { pinned: pinned.length, unpinned })}
            </p>
          )}
          {user?.role === 'Citizen' && (
            <Link to="/report" className="btn-cta !py-1.5">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">add_circle</span>
              {t('map.report')}
            </Link>
          )}
        </div>
      </div>

      <div className="mt-3">
        {loading ? (
          <SkeletonBlock className="h-[calc(100dvh-21.5rem)] min-h-72 w-full md:h-[calc(100dvh-16rem)]" />
        ) : result.failed ? (
          <EmptyState icon="cloud_off" title={t('map.error')} actionLabel={t('common.retry')} onAction={() => setTick((n) => n + 1)} />
        ) : pinned.length === 0 ? (
          <EmptyState icon="location_off" title={t('map.empty.title')} description={t('map.empty.body')} />
        ) : (
          <div className="isolate h-[calc(100dvh-21.5rem)] min-h-72 overflow-hidden rounded-2xl border border-outline-variant md:h-[calc(100dvh-16rem)]" role="region" aria-label={t('map.mapLabel')}>
            <MapContainer center={RWANDA_CENTER} zoom={8} className="h-full w-full">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <FitToPins points={points} />
              {pinned.map(({ issue, point }) => (
                <Marker key={issue._id} position={point} icon={pinIcon}>
                  <Popup>
                    <div className="min-w-44 space-y-1.5 text-sm">
                      <p className="font-mono text-xs font-bold text-navy">{issue.trackingId}</p>
                      <p className="font-semibold text-on-surface">{issue.title}</p>
                      <p className="text-xs text-on-surface-variant">{issue.category}</p>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={issue.status} />
                        <SlaBadge status={issue.status} createdAt={issue.createdAt} />
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(getRoleType(user?.role) === 'leader' ? `/leader?issue=${issue._id}` : `/issue/${issue._id}`)}
                        className="text-sm font-bold text-navy underline"
                      >
                        {t('map.viewIssue')}
                      </button>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </div>
    </AppShell>
  );
}
