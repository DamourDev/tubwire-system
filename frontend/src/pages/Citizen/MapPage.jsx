/**
 * MapPage — Interactive community map for issue location selection
 *
 * Features:
 * - Real user geolocation via browser Geolocation API
 * - Interactive map for selecting issue locations
 * - Issue markers with status indicators
 * - Quick report creation from map locations
 * - Location-based issue filtering
 */

import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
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
  const location = useLocation();
  const [activeFilter, setActiveFilter] = useState('All');
  const [coords, setCoords] = useState(null);
  const [locError, setLocError] = useState(null);
  const [locLoading, setLocLoading] = useState(true);
  const [issues, setIssues] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem('sidebarOpen') === 'true';
  });
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [isSelectingLocation, setIsSelectingLocation] = useState(false);

  // Check if we're in location selection mode (coming from report page)
  const isReportMode = location.state?.selectLocation || false;

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('sidebarOpen', sidebarOpen.toString());
  }, [sidebarOpen]);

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

  // Component for handling map clicks when selecting location
  function LocationSelector() {
    useMapEvents({
      click(e) {
        if (isReportMode || isSelectingLocation) {
          setSelectedLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
      },
    });
    return null;
  }

  const handleLocationSelect = () => {
    if (selectedLocation) {
      // Navigate to report page with selected coordinates
      navigate('/report', { 
        state: { 
          selectedLocation: selectedLocation,
          fromMap: true 
        } 
      });
    }
  };

  const handleSidebarToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="h-screen bg-canvas text-on-background font-sans flex flex-col overflow-hidden">
      <AppHeader 
        variant="subpage" 
        title={isReportMode ? "Select Issue Location" : "Community Map"} 
        onMenuClick={handleSidebarToggle} 
      />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className={`flex-1 relative flex pt-0 transition-all duration-300 ${sidebarOpen ? 'ml-[280px]' : 'ml-0'}`}>

        {/* Header info banner for report mode */}
        {isReportMode && (
          <div className="absolute top-4 left-4 right-4 z-20 bg-secondary-container/95 backdrop-blur-md 
                          border border-secondary/20 rounded-xl p-4 shadow-lg">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-secondary text-xl">location_searching</span>
              <div>
                <p className="font-semibold text-secondary text-sm">Select Issue Location</p>
                <p className="text-xs text-on-surface-variant">Tap on the map to pinpoint where the issue is located</p>
              </div>
            </div>
            {selectedLocation && (
              <button
                onClick={handleLocationSelect}
                className="w-full mt-3 btn-primary text-sm py-2"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>check</span>
                Use This Location
              </button>
            )}
          </div>
        )}

        {/* Filter pills overlay */}
        {!isReportMode && (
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
        )}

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
              <LocationSelector />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              
              {/* User location marker */}
              <Marker position={[coords.lat, coords.lng]}>
                <Popup>You are here</Popup>
              </Marker>

              {/* Selected location marker (for report mode) */}
              {selectedLocation && (
                <Marker 
                  position={[selectedLocation.lat, selectedLocation.lng]}
                  icon={new L.Icon({
                    iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2ZlYTYxOSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHBhdGggZD0iTTEyIDJDOC4xMyAyIDUgNS4xMyA1IDljMCA1LjI1IDcgMTMgNyAxM3M3LTcuNzUgNy0xM2MwLTMuODctMy4xMy03LTctN3ptMCA5LjVjLTEuMzggMC0yLjUtMS4xMi0yLjUtMi41cy0xLjEyLTIuNSAyLjUtMi41IDIuNSAxLjEyIDIuNSAyLjUtMS4xMiAyLjUtMi41IDIuNXoiLz4KPHN2Zz4K',
                    iconSize: [32, 32],
                    iconAnchor: [16, 32],
                    popupAnchor: [0, -32],
                  })}
                >
                  <Popup>Selected location for issue report</Popup>
                </Marker>
              )}
              
              {/* Existing issues markers */}
              {!isReportMode && filteredIssues.filter(Boolean).map((issue) => {
                const point = getIssueCoordinates(issue);
                if (!point) return null;

                return (
                  <Marker key={issue._id || issue.id} position={[point.lat, point.lng]}>
                    <Popup>
                      <div className="text-sm">
                        <strong className="block mb-1">{issue.title}</strong>
                        <span className="text-xs bg-surface-variant px-2 py-1 rounded">{issue.status}</span>
                        <button 
                          onClick={() => navigate(`/issue/${issue._id || issue.id}`)} 
                          className="block mt-2 text-brand underline text-xs hover:no-underline"
                        >
                          View details
                        </button>
                      </div>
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
          {!isReportMode && (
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
          )}

          {/* Location selection toggle */}
          {!isReportMode && (
            <button
              onClick={() => setIsSelectingLocation(!isSelectingLocation)}
              className={`absolute bottom-4 left-4 z-20 flex items-center gap-2 px-4 py-3 rounded-full
                         font-semibold text-sm shadow-lg transition-all duration-200
                         ${isSelectingLocation 
                           ? 'bg-primary text-on-primary' 
                           : 'bg-surface/90 backdrop-blur-md text-on-surface hover:bg-surface-variant border border-outline-variant/50'
                         }`}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                {isSelectingLocation ? 'cancel' : 'location_searching'}
              </span>
              {isSelectingLocation ? 'Cancel Selection' : 'Select Location'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
