/**
 * Sidebar — Slide-in navigation for authenticated users.
 *
 * Role-aware: shows different nav links for Citizens, Leaders, and Admins.
 * - Citizen: Dashboard, Report Issue, Map, Notifications, Profile
 * - Leader:  Overview, Issue Reports, Escalated Issues, Notifications, Profile
 * - Admin:   Admin Panel, Notifications, Profile
 */

import { useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const LEADER_ROLES = [
  'Cell Leader',
  'Sector Leader',
  'District Leader',
  'Province Leader',
  'Country Leader',
];

const CITIZEN_NAV = [
  { label: 'Dashboard',     icon: 'dashboard',     path: '/dashboard',     search: '' },
  { label: 'Report Issue',  icon: 'add_circle',    path: '/report',        search: '' },
  { label: 'Map',           icon: 'map',           path: '/map',           search: '' },
  { label: 'Notifications', icon: 'notifications', path: '/notifications', search: '' },
  { label: 'Profile',       icon: 'person',        path: '/profile',       search: '' },
];

const LEADER_NAV = [
  { label: 'Overview',         icon: 'space_dashboard', path: '/leader',        search: '' },
  { label: 'Issue Reports',    icon: 'assignment',      path: '/leader',        search: '?tab=reports' },
  { label: 'Escalated Issues', icon: 'arrow_upward',    path: '/leader',        search: '?tab=escalated' },
  { label: 'Notifications',    icon: 'notifications',   path: '/notifications', search: '' },
  { label: 'Profile',          icon: 'person',          path: '/profile',       search: '' },
];

const ADMIN_NAV = [
  { label: 'Admin Panel',   icon: 'admin_panel_settings', path: '/admin',         search: '' },
  { label: 'Map',           icon: 'map',                  path: '/map',           search: '' },
  { label: 'Notifications', icon: 'notifications',        path: '/notifications', search: '' },
  { label: 'Profile',       icon: 'person',               path: '/profile',       search: '' },
];

function getNavLinks(role) {
  if (role === 'Admin') return ADMIN_NAV;
  if (LEADER_ROLES.includes(role)) return LEADER_NAV;
  return CITIZEN_NAV;
}

function getRoleType(role) {
  if (role === 'Admin') return 'admin';
  if (LEADER_ROLES.includes(role)) return 'leader';
  return 'citizen';
}

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const roleType = getRoleType(user?.role);
  const navLinks = getNavLinks(user?.role);

  // Prevent background scrolling when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const userName = user?.name || user?.fullName || 'User';
  const initials = userName
    ? userName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const roleLabel = user?.role ?? 'Citizen';

  // Role badge colour
  const isLeaderOrAdmin = roleType === 'leader' || roleType === 'admin';
  const roleBadgeClass = isLeaderOrAdmin
    ? 'bg-primary-container text-on-primary-container'
    : 'bg-secondary-container text-on-secondary-container';

  // Active link detection using both pathname and search
  const isLinkActive = (link) => {
    if (location.pathname !== link.path) return false;
    // If the link has a search param, compare it
    if (link.search) return location.search === link.search;
    // If no search param on link, it's active only when there's no search param either
    // Exception: the "Overview" item on /leader with no search is active when there's no tab param
    if (link.path === '/leader' && !link.search) return !location.search;
    return true;
  };

  const portalLabel = roleType === 'admin'
    ? 'Admin Portal'
    : roleType === 'leader'
      ? 'Leader Portal'
      : 'Citizen Portal';

  // Don't close sidebar automatically to maintain persistence
  const handleLinkClick = () => {
    // Keep sidebar open on desktop, close on mobile
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className={`fixed inset-0 z-60 bg-emerald-950/10 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sidebar Panel */}
      <aside
        className={`fixed top-0 left-0 h-full w-[280px] z-70 bg-white/95 shadow-xl
                    transform transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] flex flex-col
                    border-r border-outline-variant ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header / Profile section with soft background */}
        <div className="p-container-padding bg-gradient-to-br from-surface-bright to-surface-container-low border-b border-outline-variant">
          <div className="flex items-start justify-between mb-4">
            <div className={`w-12 h-12 rounded-full font-display font-bold text-lg flex items-center justify-center shadow-sm ${roleBadgeClass}`}>
              {initials}
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-variant hover:text-on-surface transition-colors active:scale-95 lg:hidden"
              aria-label="Close sidebar"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <div>
            <h2 className="font-semibold text-on-background text-base truncate">
              {userName}
            </h2>
            <p className="text-sm text-on-surface-variant flex items-center gap-1 mt-0.5">
              <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>badge</span>
              {roleLabel}
            </p>
          </div>
        </div>

        {/* Role label section with soft background */}
        <div className={`px-container-padding py-3 border-b border-outline-variant ${isLeaderOrAdmin ? 'bg-primary-container/20' : 'bg-secondary-container/20'}`}>
          <p className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-2 ${isLeaderOrAdmin ? 'text-primary' : 'text-on-surface-variant'}`}>
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }}>
              {roleType === 'admin' ? 'admin_panel_settings' : roleType === 'leader' ? 'business_center' : 'person'}
            </span>
            {portalLabel}
          </p>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {navLinks.map((link) => {
            const active = isLinkActive(link);
            return (
              <Link
                key={`${link.label}`}
                to={`${link.path}${link.search}`}
                onClick={handleLinkClick}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                  active
                    ? 'bg-brand-soft text-brand-dark font-semibold shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface font-medium'
                }`}
              >
                <span className={`material-symbols-outlined ${active ? 'icon-fill text-brand' : ''}`}>
                  {link.icon}
                </span>
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer actions with soft background */}
        <div className="p-4 border-t border-outline-variant bg-gradient-to-br from-surface-bright to-surface-container-low">
          <button
            onClick={() => {
              onClose();
              logout?.();
              navigate('/login');
            }}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-on-surface-variant hover:bg-error-container hover:text-error font-medium transition-colors"
          >
            <span className="material-symbols-outlined">logout</span>
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
