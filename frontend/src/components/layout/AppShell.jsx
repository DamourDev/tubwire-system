/**
 * AppShell — responsive authenticated layout.
 *  - md and up: slim collapsible left sidebar + top header (unread bell, EN | RW).
 *  - below md: slim top bar + sticky bottom navigation with safe-area padding.
 */

import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import LanguageToggle from '../common/LanguageToggle';
import useUnreadCount from './useUnreadCount';
import { getNavItems, getRoleType, initialsOf, isNavActive } from './navConfig';

const COLLAPSE_KEY = 'tubwire_sidebar_collapsed';

function Badge({ count }) {
  if (!count) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
      {count > 99 ? '99+' : count}
    </span>
  );
}

export default function AppShell({ title = '', children, fullBleed = false }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const unread = useUnreadCount(true);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === 'true');

  const items = getNavItems(user?.role);
  const roleType = getRoleType(user?.role);
  const name = user?.name || user?.fullName || 'User';

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSE_KEY, String(!prev));
      return !prev;
    });
  };

  const signOut = () => {
    logout();
    navigate('/login');
  };

  const bell = (
    <Link
      to="/notifications"
      className="relative flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
      aria-label={`${t('nav.notifications')}${unread ? ` (${unread})` : ''}`}
    >
      <span className="material-symbols-outlined">notifications</span>
      {unread > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-on-background">
      {/* Desktop sidebar */}
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-outline-variant bg-white transition-[width] duration-200 md:flex ${collapsed ? 'w-[68px]' : 'w-60'}`}
      >
        <div className="flex h-14 items-center gap-2 border-b border-outline-variant px-3">
          <Link to="/" className="flex min-w-0 items-center gap-2" aria-label="TUBWIRE">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">TW</span>
            {!collapsed && <span className="truncate font-display text-lg font-bold tracking-tight text-navy">TUBWIRE</span>}
          </Link>
        </div>

        {!collapsed && (
          <p className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            {t(`nav.portal.${roleType}`)}
          </p>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Main">
          {items.map((item) => {
            const active = isNavActive(item, location);
            return (
              <NavLink
                key={item.key + item.search}
                to={item.path + item.search}
                title={collapsed ? t(item.key) : undefined}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${active ? 'bg-navy text-white' : 'text-on-surface-variant hover:bg-surface-container-high'} ${collapsed ? 'justify-center' : ''}`}
              >
                <span className="relative flex">
                  <span className={`material-symbols-outlined ${active ? 'icon-fill' : ''}`}>{item.icon}</span>
                  {item.badge && <Badge count={unread} />}
                </span>
                {!collapsed && <span className="truncate">{t(item.key)}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-outline-variant p-2">
          <button
            type="button"
            onClick={signOut}
            title={collapsed ? t('nav.logout') : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-on-surface-variant hover:bg-danger-container hover:text-danger ${collapsed ? 'justify-center' : ''}`}
          >
            <span className="material-symbols-outlined">logout</span>
            {!collapsed && <span>{t('nav.logout')}</span>}
          </button>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-on-surface-variant hover:bg-surface-container-high ${collapsed ? 'justify-center' : ''}`}
          >
            <span className="material-symbols-outlined">{collapsed ? 'chevron_right' : 'chevron_left'}</span>
            {!collapsed && <span>{t('nav.collapse')}</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (mobile + desktop) */}
        <header className="no-print sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-outline-variant bg-white px-3 sm:px-5">
          <Link to="/" className="flex items-center gap-2 md:hidden" aria-label="TUBWIRE">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white">TW</span>
          </Link>
          <h1 className="min-w-0 flex-1 truncate font-display text-base font-semibold text-navy md:text-lg">{title}</h1>
          <LanguageToggle />
          {bell}
          <Link
            to="/profile"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-container text-sm font-bold text-on-secondary-container"
            aria-label={`${t('nav.profile')}: ${name}`}
            title={name}
          >
            {initialsOf(name)}
          </Link>
        </header>

        <main className={`min-w-0 flex-1 pb-24 md:pb-8 ${fullBleed ? '' : 'mx-auto w-full max-w-6xl px-4 py-5 sm:px-6'}`}>
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-white pb-safe md:hidden"
        aria-label="Main"
      >
        <ul className="mx-auto flex max-w-lg items-stretch justify-around">
          {items.map((item) => {
            const active = isNavActive(item, location);
            return (
              <li key={item.key + item.search} className="min-w-0 flex-1">
                <Link
                  to={item.path + item.search}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center gap-0.5 px-1 py-2 text-[11px] font-semibold ${active ? 'text-navy' : 'text-on-surface-variant'}`}
                >
                  <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${active ? 'bg-secondary-container' : ''}`}>
                    <span className={`material-symbols-outlined ${active ? 'icon-fill' : ''}`}>{item.icon}</span>
                    {item.badge && <Badge count={unread} />}
                  </span>
                  <span className="max-w-full truncate">{t(item.key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
