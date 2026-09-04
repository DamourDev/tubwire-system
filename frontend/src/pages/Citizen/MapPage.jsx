/**
 * MapPage — Community Map with real user geolocation
 *
 * Uses browser Geolocation API to get the user's current position,
 * then embeds an OpenStreetMap iframe centred on those coordinates.
 * No API key required.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';
import api from '../../services/api';

// Fix Leaflet's default icon path issues in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const FILTERS = ['All', 'Infrastructure', 'Sanitation', 'Safety'];

export default function MapPage() {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState('All');
  const [coords, setCoords] = useState(null);          // { lat, lng }
  const [locError, setLocError] = useState(null);
  const [locLoading, setLocLoading] = useState(true);
  const [issues, setIssues] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const filteredIssues = activeFilter === 'All'
    ? issues
    : issues.filter((issue) => issue.category === activeFilter);

  const getIssueCoordinates = (issue) => {
    const candidate = issue?.coordinates ?? issue?.location?.coordinates ?? issue?.geo ?? null;
    if (Array.isArray(candidate) && candidate.length >= 2) {
      const [lng, lat] = candidate;
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    }

    const lat = Number(issue?.latitude ?? issue?.lat ?? issue?.location?.lat);
    const lng = Number(issue?.longitude ?? issue?.lng ?? issue?.location?.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  };

  useEffect(() => {
    api.get('/issues').then(({ data }) => {
      const fetched = Array.isArray(data) ? data : (data?.data?.issues ?? data?.issues ?? []);
      setIssues(fetched);
    }).catch(() => {});
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      setLocLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocLoading(false);
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
        setLocError('Location access was denied. Showing default map.');
        // Fallback to Kigali, Rwanda
        setCoords({ lat: -1.9441, lng: 30.0619 });
        setLocLoading(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }, []);

  // A component to re-center the map when coords change
  function ChangeView({ center }) {
    const map = useMap();
    map.setView(center, map.getZoom());
    return null;
  }

  return (
    <div className="h-screen bg-canvas text-on-background font-sans flex flex-col overflow-hidden">
      <AppHeader variant="subpage" title="Community Map" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 relative flex pt-0">

        {/* Filter pills overlay */}
        <div className="absolute top-4 right-4 left-4 z-10 overflow-x-auto no-scrollbar pb-2">
          <div className="flex gap-2 min-w-max">
            {FILTERS.map((filter) => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                className={`px-4 py-2 rounded-full text-sm font-semibold shadow-sm transition-all border ${
                  activeFilter === filter
                    ? 'bg-brand text-on-primary border-brand'
                    : 'bg-surface/90 backdrop-blur-md text-on-surface hover:bg-surface-variant border-outline-variant/50'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        {/* Map area */}
        <div className="flex-1 relative bg-surface-variant">
          {locLoading ? (
            /* Loading skeleton */
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-surface-container">
              <div className="w-14 h-14 rounded-full border-4 border-primary border-t-transparent animate-spin" />
              <p className="text-body-md text-on-surface-variant font-medium">Locating you…</p>
            </div>
          ) : coords ? (
            <MapContainer center={[coords.lat, coords.lng]} zoom={14} className="w-full h-full z-0">
              <ChangeView center={[coords.lat, coords.lng]} />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[coords.lat, coords.lng]}>
                <Popup>You are here</Popup>
              </Marker>
              
              {filteredIssues.filter(Boolean).map((issue) => {
                const point = getIssueCoordinates(issue);
                if (!point) return null;

                return (
                  <Marker key={issue._id || issue.id} position={[point.lat, point.lng]}>
                    <Popup>
                      <strong>{issue.title}</strong><br/>
                      {issue.status}<br/>
                      <button onClick={() => navigate(`/issue/${issue._id || issue.id}`)} className="text-brand underline text-xs mt-1">View details</button>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="material-symbols-outlined text-outline" style={{ fontSize: '48px' }}>map</span>
              <p className="text-body-md text-on-surface-variant">Unable to load map.</p>
            </div>
          )}

          {/* Location error banner */}
          {locError && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-max max-w-xs z-20
                            bg-amber-50 text-amber-800 border border-amber-200
                            px-4 py-2 rounded-full shadow-md text-sm font-medium
                            flex items-center gap-2">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }}>warning</span>
              {locError}
            </div>
          )}

          {/* Location info badge — bottom left */}
          {coords && !locLoading && (
            <div className="absolute bottom-4 left-4 z-20
                            bg-surface/90 backdrop-blur-md px-4 py-2 rounded-full
                            shadow-lg border border-outline-variant text-sm font-medium
                            flex items-center gap-2 whitespace-nowrap">
              <span className="material-symbols-outlined icon-fill text-brand" style={{ fontSize: '18px' }}>
                my_location
              </span>
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </div>
          )}

          {/* Report button overlay */}
          <button
            onClick={() => navigate('/report')}
            className="absolute bottom-4 right-4 z-20
                       flex items-center gap-2 px-5 py-3 rounded-full
                       bg-secondary-container text-on-secondary-container
                       font-semibold text-sm shadow-lg
                       hover:scale-105 active:scale-95 transition-all duration-200"
          >
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>add_circle</span>
            Report Issue
          </button>
        </div>
      </div>
    </div>
  );
}
