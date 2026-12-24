const LEADER_ROLES = ['Cell Leader', 'Sector Leader', 'District Leader', 'Province Leader', 'Country Leader'];

export function getRoleType(role) {
  if (role === 'Admin') return 'admin';
  if (LEADER_ROLES.includes(role)) return 'leader';
  return 'citizen';
}

const PROFILE = { key: 'nav.profile', icon: 'person', path: '/profile', search: '' };
const NOTIFS = { key: 'nav.notifications', icon: 'notifications', path: '/notifications', search: '', badge: true };
const MAP = { key: 'nav.map', icon: 'map', path: '/map', search: '' };

const TEAM = { key: 'nav.team', icon: 'groups', path: '/leader/team', search: '' };

const NAV = {
  citizen: [
    { key: 'nav.dashboard', icon: 'dashboard', path: '/dashboard', search: '' },
    { key: 'nav.report', icon: 'add_circle', path: '/report', search: '' },
    MAP, NOTIFS, PROFILE,
  ],
  leader: [
    { key: 'nav.overview', icon: 'space_dashboard', path: '/leader', search: '' },
    TEAM,
    MAP, NOTIFS, PROFILE,
  ],
  admin: [
    { key: 'nav.admin', icon: 'admin_panel_settings', path: '/admin', search: '' },
    MAP, NOTIFS, PROFILE,
  ],
};

/** Cell Leaders have no subordinates, so the Team link is hidden for them. */
export const getNavItems = (role) =>
  NAV[getRoleType(role)].filter((item) => item !== TEAM || role !== 'Cell Leader');

/** Active when the path matches (the open issue's `?issue=` query does not matter). */
export function isNavActive(item, location) {
  return location.pathname === item.path;
}

export const initialsOf = (name = '') =>
  name.split(' ').filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
