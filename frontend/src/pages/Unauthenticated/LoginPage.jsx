import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname ?? null;

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data } = await api.post('/auth/login', {
        email: form.email.trim(),
        password: form.password,
      });

      login(data.data.user, data.data.token);
      
      const role = data.data.user?.role || '';
      let userCategory = 'citizen';
      if (role === 'Admin') userCategory = 'admin';
      else if (role.includes('Leader')) userCategory = 'leader';

      const correctDash = userCategory === 'admin' ? '/admin' : (userCategory === 'leader' ? '/leader' : '/dashboard');
      const dest = from ?? correctDash;
      
      navigate(dest, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message ?? 'Invalid credentials. Please try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-on-background">
      <AppHeader variant="auth" />

      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-card p-6 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.2)] sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <span className="material-symbols-outlined" style={{ fontSize: '28px' }}>
                login
              </span>
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-on-background">Welcome back</h1>
            <p className="mt-2 text-sm text-on-surface-variant">Sign in to continue managing community reports.</p>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-error-container bg-error-container px-3 py-2 text-sm text-on-error-container">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <form id="login-form" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="login-email">Email address</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center h-full">
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>mail</span>
                </span>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pl-10 pr-3 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="login-password">Password</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center h-full">
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>lock</span>
                </span>
                <input
                  id="login-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pl-10 pr-10 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                />
                <button
                  type="button"
                  id="login-toggle-password"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant transition hover:text-on-surface"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                    {showPw ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              id="login-submit-btn"
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>
                    progress_activity
                  </span>
                  Signing in…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                    login
                  </span>
                  Sign in
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-on-surface-variant">
            Don&apos;t have an account?{' '}
            <Link to="/register" id="login-register-link" className="font-semibold text-brand hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
