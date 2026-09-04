import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    name: '', email: '', phoneNumber: '', password: '', confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phoneNumber, password, confirmPassword } = form;

    if (!name || !email || !phoneNumber || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/register', { 
        fullName: name.trim(), 
        email: email.trim(), 
        phoneNumber: phoneNumber.trim(),
        password 
      });
      const { user, token } = response.data.data;
      login(user, token);
      setSuccess(true);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message ?? 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { id: 'reg-name', name: 'name', type: 'text', label: 'Full name', placeholder: 'Jean Marie Uwimana', icon: 'person', autoComplete: 'name' },
    { id: 'reg-email', name: 'email', type: 'email', label: 'Email address', placeholder: 'you@example.com', icon: 'mail', autoComplete: 'email' },
    { id: 'reg-phone', name: 'phoneNumber', type: 'tel', label: 'Phone number', placeholder: '078...', icon: 'phone', autoComplete: 'tel' },
  ];

  return (
    <div className="min-h-screen bg-canvas text-on-background">
      <AppHeader variant="auth" />

      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-card p-6 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.2)] sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <span className="material-symbols-outlined" style={{ fontSize: '28px' }}>
                how_to_reg
              </span>
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-on-background">Create account</h1>
            <p className="mt-2 text-sm text-on-surface-variant">Join the TUBWIRE community today.</p>
          </div>

          {success && (
            <div className="mt-5 rounded-lg border border-primary-fixed-dim bg-brand-soft px-3 py-2 text-sm text-brand-dark">
              Account created. Redirecting to login…
            </div>
          )}

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-error-container bg-error-container px-3 py-2 text-sm text-on-error-container">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                error
              </span>
              <span>{error}</span>
            </div>
          )}

          <form id="register-form" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {fields.map((field) => (
              <div key={field.id}>
                <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor={field.id}>{field.label}</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center h-full">
                    <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>{field.icon}</span>
                  </span>
                  <input
                    id={field.id}
                    name={field.name}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    required
                    placeholder={field.placeholder}
                    value={form[field.name]}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pl-10 pr-3 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                  />
                </div>
              </div>
            ))}

            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="reg-password">Password</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center h-full">
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>lock</span>
                </span>
                <input
                  id="reg-password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pl-10 pr-10 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                />
                <button type="button" id="register-toggle-password" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant transition hover:text-on-surface" aria-label={showPw ? 'Hide password' : 'Show password'}>
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                    {showPw ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="reg-confirm-password">Confirm password</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center justify-center h-full">
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>lock_reset</span>
                </span>
                <input
                  id="reg-confirm-password"
                  name="confirmPassword"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Re-enter your password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-outline-variant bg-surface py-2.5 pl-10 pr-3 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                />
              </div>
            </div>

            <button
              id="register-submit-btn"
              type="submit"
              disabled={loading || success}
              className="btn-primary w-full"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>
                    progress_activity
                  </span>
                  Creating account…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                    how_to_reg
                  </span>
                  Create account
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-on-surface-variant">
            Already have an account?{' '}
            <Link to="/login" id="register-login-link" className="font-semibold text-brand hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
