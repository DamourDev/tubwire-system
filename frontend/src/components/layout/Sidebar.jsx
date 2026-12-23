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
import { useLanguage } from '../../context/LanguageContext';
import LanguageToggle from '../common/LanguageToggle';
import { getNavItems, getRoleType, initialsOf, isNavActive } from './navConfig';

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const { t } = useLanguage();
  const roleType = getRoleType(user?.role);
  const navLinks = getNavItems(user?.role);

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
  const initials = initialsOf(userName);

  const roleLabel = user?.role ?? 'Citizen';

  // Role badge colour
  const isLeaderOrAdmin = roleType === 'leader' || roleType === 'admin';
  const roleBadgeClass = isLeaderOrAdmin
    ? 'bg-primary-container text-on-primary-container'
    : 'bg-secondary-container text-on-secondary-container';

  const isLinkActive = (link) => isNavActive(link, location);

  const portalLabel = t(`nav.portal.${roleType}`);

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

        <div className="flex items-center justify-between border-b border-outline-variant px-container-padding py-2">
          <span className="text-xs font-semibold text-on-surface-variant">{t('common.language')}</span>
          <LanguageToggle />
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {navLinks.map((link) => {
            const active = isLinkActive(link);
            return (
              <Link
                key={`${t(link.key)}`}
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
                <span>{t(link.key)}</span>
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
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
