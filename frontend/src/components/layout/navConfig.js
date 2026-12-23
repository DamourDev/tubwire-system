const LEADER_ROLES = ['Cell Leader', 'Sector Leader', 'District Leader', 'Province Leader', 'Country Leader'];

export function getRoleType(role) {
  if (role === 'Admin') return 'admin';
  if (LEADER_ROLES.includes(role)) return 'leader';
  return 'citizen';
}

const PROFILE = { key: 'nav.profile', icon: 'person', path: '/profile', search: '' };
const NOTIFS = { key: 'nav.notifications', icon: 'notifications', path: '/notifications', search: '', badge: true };
const MAP = { key: 'nav.map', icon: 'map', path: '/map', search: '' };

const NAV = {
  citizen: [
    { key: 'nav.dashboard', icon: 'dashboard', path: '/dashboard', search: '' },
    { key: 'nav.report', icon: 'add_circle', path: '/report', search: '' },
    MAP, NOTIFS, PROFILE,
  ],
  leader: [
    { key: 'nav.overview', icon: 'space_dashboard', path: '/leader', search: '' },
    { key: 'nav.reports', icon: 'assignment', path: '/leader', search: '?tab=reports' },
    MAP, NOTIFS, PROFILE,
  ],
  admin: [
    { key: 'nav.admin', icon: 'admin_panel_settings', path: '/admin', search: '' },
    MAP, NOTIFS, PROFILE,
  ],
};

export const getNavItems = (role) => NAV[getRoleType(role)];

/** Active when the path matches; links with a query string must match it exactly. */
export function isNavActive(item, location) {
  if (location.pathname !== item.path) return false;
  if (item.search) return location.search === item.search;
  return item.path !== '/leader' || !location.search;
}

export const initialsOf = (name = '') =>
  name.split(' ').filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
