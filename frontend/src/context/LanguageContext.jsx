/**
 * LanguageContext — zero-dependency en/rw i18n.
 * `const { t, lang, setLang, hydrateLang } = useLanguage()`.
 * Persisted in localStorage (`tubwire_lang`) and synced from `user.preferredLanguage`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from '../i18n/translations';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import api from '../services/api';

const LanguageContext = createContext(null);
const STORAGE_KEY = 'tubwire_lang';
const isLang = (value) => value === 'en' || value === 'rw';

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider');
  return ctx;
};

export function LanguageProvider({ children }) {
  const { user, isAuthenticated, updateUser } = useAuth();
  const toast = useToast();
  const [lang, setLangState] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLang(stored) ? stored : 'en';
  });
  const [syncedPref, setSyncedPref] = useState(null);

  // Adopt the account's saved language when it first appears or changes.
  const accountLang = user?.preferredLanguage;
  if (isLang(accountLang) && accountLang !== syncedPref) {
    setSyncedPref(accountLang);
    setLangState(accountLang);
  }

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang === 'rw' ? 'rw' : 'en';
  }, [lang]);

  /** Set the language locally without touching the server (e.g. right after login). */
  const hydrateLang = useCallback((value) => {
    if (!isLang(value)) return;
    setSyncedPref(value);
    setLangState(value);
  }, []);

  const setLang = useCallback(async (value) => {
    if (!isLang(value)) return;
    setLangState(value);
    if (!isAuthenticated) return;
    try {
      const { data } = await api.put('/auth/profile', { preferredLanguage: value });
      const saved = data?.data?.user?.preferredLanguage ?? value;
      setSyncedPref(saved);
      if (user) updateUser({ ...user, preferredLanguage: saved });
    } catch {
      toast.error(translations[value]['toast.langFailed']);
    }
  }, [isAuthenticated, toast, updateUser, user]);

  const t = useCallback((key, fallback, params) => {
    let text = translations[lang]?.[key] ?? translations.en[key] ?? fallback ?? key;
    if (params) {
      Object.entries(params).forEach(([name, val]) => {
        text = text.replaceAll(`{${name}}`, String(val));
      });
    }
    return text;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, hydrateLang, t }), [lang, setLang, hydrateLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export default LanguageContext;
