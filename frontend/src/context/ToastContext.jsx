/**
 * ToastContext — dismissible success/error/warning/info toasts.
 * Top-right on desktop, top-center on mobile. `useToast()` returns
 * `{ toast, success, error, warning, info, dismiss }`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

const STYLES = {
  success: { icon: 'check_circle', cls: 'border-success bg-success-container text-on-success-container' },
  error: { icon: 'error', cls: 'border-danger bg-danger-container text-on-danger-container' },
  warning: { icon: 'warning', cls: 'border-amber-500 bg-warning-container text-on-warning-container' },
  info: { icon: 'info', cls: 'border-navy bg-navy-soft text-navy' },
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message, type = 'info', duration = 5000) => {
    const id = nextId.current++;
    setToasts((list) => [...list.slice(-3), { id, message, type }]);
    if (duration > 0) timers.current.set(id, setTimeout(() => dismiss(id), duration));
    return id;
  }, [dismiss]);

  useEffect(() => {
    const active = timers.current;
    return () => active.forEach((timer) => clearTimeout(timer));
  }, []);

  const value = useMemo(() => ({
    toast,
    dismiss,
    success: (m, d) => toast(m, 'success', d),
    error: (m, d) => toast(m, 'error', d ?? 7000),
    warning: (m, d) => toast(m, 'warning', d),
    info: (m, d) => toast(m, 'info', d),
  }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="no-print pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3 md:inset-x-auto md:right-4 md:items-end"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const style = STYLES[item.type] ?? STYLES.info;
          return (
            <div
              key={item.id}
              role={item.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border-l-4 px-3 py-2.5 text-sm font-medium shadow-lg animate-toast-in ${style.cls}`}
            >
              <span className="material-symbols-outlined icon-fill shrink-0" style={{ fontSize: '20px' }} aria-hidden="true">{style.icon}</span>
              <p className="min-w-0 flex-1 wrap-break-word">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-black/10"
                aria-label="Dismiss"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>close</span>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export default ToastContext;
