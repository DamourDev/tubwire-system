/**
 * AppHeader — Unified scroll-aware header for all pages.
 *
 * Variants:
 *  - "public"   → Landing page: logo left, Sign in + Get Started right
 *  - "auth"     → Login/Register: centered logo only
 *  - "dashboard" → Authenticated dashboard: logo left, menu + profile right
 *  - "subpage"  → Inner pages: back button left, title center
 *
 * Scroll behavior:
 *  - At top: white bg with subtle shadow
 *  - On scroll (>10px): brand green bg with white text
 */

import { useState, useEffect, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthContext from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import LanguageToggle from '../common/LanguageToggle';
import useUnreadCount from './useUnreadCount';

export default function AppHeader({
  variant = 'public',    // 'public' | 'auth' | 'dashboard' | 'subpage'
  title = '',            // for subpage variant
  onMenuClick,           // for dashboard variant — opens sidebar
}) {
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  // Optional auth: public pages render outside a signed-in session.
  const auth = useContext(AuthContext);
  const user = auth?.user ?? null;
  const logout = auth?.logout ?? null;
  const { t } = useLanguage();
  const unread = useUnreadCount(variant === 'dashboard' && !!user);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll(); // initial check
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const displayName = user?.name || user?.fullName || 'User';
  const initials = displayName
    ? displayName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  // Base classes shared by all variants
  const base = `sticky top-0 z-50 transition-all duration-300 ease-in-out`;

  const scrollClasses = scrolled
    ? 'bg-brand shadow-header'
    : 'bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]';

  const textPrimary = scrolled ? 'text-on-primary' : 'text-on-background';
  const textSecondary = scrolled ? 'text-on-primary/70' : 'text-on-surface-variant';
  const logoText = scrolled ? 'text-on-primary' : 'text-brand-dark';
  const hoverBg = scrolled ? 'hover:bg-white/10' : 'hover:bg-surface-variant';

  /* ── PUBLIC variant ─────────────────────────────────── */
  if (variant === 'public') {
    return (
      <header className={`${base} ${scrollClasses}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 group">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold shadow-sm transition-all group-hover:scale-105 ${scrolled ? 'bg-white text-brand' : 'bg-brand text-on-primary'}`}>
              TW
            </span>
            <div>
              <p className={`text-lg font-bold tracking-tight transition-colors ${logoText}`}>TUBWIRE</p>
              <p className={`text-[10px] uppercase tracking-wider font-semibold transition-colors ${textSecondary}`}>{t('brand.tag')}</p>
            </div>
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <LanguageToggle tone={scrolled ? 'dark' : 'light'} />
            <Link
              to="/login"
              className={`hidden text-sm font-semibold transition-colors sm:inline ${scrolled ? 'text-on-primary hover:text-white' : 'text-on-surface hover:text-brand'}`}
            >
              {t('landing.signIn')}
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-cta px-4 py-2 text-sm font-bold text-cta-text shadow-sm transition-all hover:bg-cta-hover"
            >
              {t('landing.getStarted')}
            </Link>
          </div>
        </div>
      </header>
    );
  }

  /* ── AUTH variant (Login/Register) ──────────────────── */
  if (variant === 'auth') {
    return (
      <header className={`${base} ${scrollClasses}`}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <span className="w-16" aria-hidden="true" />
          <Link to="/" className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition-colors ${scrolled ? 'bg-white text-brand' : 'bg-brand text-on-primary'}`}>
              TW
            </span>
            <span className={`text-lg font-semibold tracking-tight transition-colors ${logoText}`}>TUBWIRE</span>
          </Link>
          <LanguageToggle tone={scrolled ? 'dark' : 'light'} />
        </div>
      </header>
    );
  }

  /* ── SUBPAGE variant (menu/back + title) ───────────── */
  if (variant === 'subpage') {
    const leftButton = onMenuClick ? (
      <button
        onClick={onMenuClick}
        className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors active:scale-95 ${textPrimary} ${hoverBg}`}
        aria-label="Open menu"
      >
        <span className="material-symbols-outlined">menu</span>
      </button>
    ) : (
      <button
        onClick={() => navigate(-1)}
        className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors active:scale-95 ${textPrimary} ${hoverBg}`}
        aria-label="Go back"
      >
        <span className="material-symbols-outlined">arrow_back</span>
      </button>
    );

    return (
      <header className={`${base} ${scrollClasses}`}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {leftButton}

          <h1 className={`font-display font-semibold text-lg absolute left-1/2 -translate-x-1/2 max-w-[40%] truncate text-center transition-colors ${textPrimary}`}>
            {title}
          </h1>

          <LanguageToggle tone={scrolled ? 'dark' : 'light'} />
        </div>
      </header>
    );
  }

  /* ── DASHBOARD variant (menu + logo + profile) ──────── */
  return (
    <header className={`${base} ${scrollClasses}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            id="dashboard-menu-btn"
            onClick={onMenuClick}
            className={`w-10 h-10 flex items-center justify-center rounded-full transition-colors ${textPrimary} ${hoverBg}`}
            aria-label="Open menu"
          >
            <span className="material-symbols-outlined">menu</span>
          </button>

          <Link to="/" className="flex items-center gap-2">
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-colors ${scrolled ? 'bg-white text-brand' : 'bg-brand text-on-primary'}`}>
              TW
            </span>
            <span className={`text-lg font-bold tracking-tight transition-colors hidden sm:inline ${logoText}`}>TUBWIRE</span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <LanguageToggle tone={scrolled ? 'dark' : 'light'} />
          <Link
            to="/notifications"
            className={`relative flex h-9 w-9 items-center justify-center rounded-full ${hoverBg} ${textPrimary}`}
            aria-label={`${t('nav.notifications')}${unread ? ` (${unread})` : ''}`}
          >
            <span className="material-symbols-outlined">notifications</span>
            {unread > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>
            )}
          </Link>
          {displayName && (
            <span className={`text-sm font-medium hidden md:inline transition-colors ${textSecondary}`}>
              {displayName}
            </span>
          )}
          <button
            onClick={() => { logout?.(); navigate('/login'); }}
            className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-all border-2 ${scrolled ? 'bg-white/20 text-on-primary border-white/30 hover:bg-white/30' : 'bg-secondary-container text-on-secondary-container border-brand/20 hover:opacity-90'}`}
            title={`Signed in as ${displayName} — click to sign out`}
            aria-label="Profile / Sign out"
          >
            {initials}
          </button>
        </div>
      </div>
    </header>
  );
}
