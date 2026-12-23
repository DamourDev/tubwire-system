import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';
import TextField from '../../components/common/TextField';
import PasswordToggle from '../../components/common/PasswordToggle';
import { describeAuthError } from '../../utils/authErrors';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function LoginPage() {
  const { login } = useAuth();
  const { t, hydrateLang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname ?? null;

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setAlert('');
  };

  const validate = () => {
    const next = {};
    if (!form.email.trim()) next.email = t('auth.err.emailRequired');
    else if (!EMAIL_RE.test(form.email.trim())) next.email = t('auth.err.emailInvalid');
    if (!form.password) next.password = t('auth.err.passwordRequired');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);
    setAlert('');
    try {
      const { data } = await api.post('/auth/login', { email: form.email.trim(), password: form.password });
      const { user, token } = data.data;
      login(user, token);
      hydrateLang(user?.preferredLanguage);

      const role = user?.role || '';
      const dash = role === 'Admin' ? '/admin' : role.includes('Leader') ? '/leader' : '/dashboard';
      navigate(from ?? dash, { replace: true });
    } catch (err) {
      const { message, toast: asToast } = describeAuthError(err, t, 'auth.err.invalid');
      setAlert(message);
      if (asToast) toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-on-background">
      <AppHeader variant="auth" />

      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-card p-6 shadow-card sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-navy-soft text-navy">
              <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">login</span>
            </div>
            <h1 className="mt-4 font-display text-2xl font-semibold text-navy">{t('auth.welcomeBack')}</h1>
            <p className="mt-2 text-sm text-on-surface-variant">{t('auth.signInSub')}</p>
          </div>

          {alert && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-container px-3 py-2 text-sm text-on-danger-container">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">error</span>
              <span>{alert}</span>
            </div>
          )}

          <form id="login-form" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <TextField
              id="login-email" name="email" type="email" icon="mail" autoComplete="email"
              label={t('auth.email')} placeholder="you@example.com"
              value={form.email} onChange={handleChange} error={errors.email}
            />
            <TextField
              id="login-password" name="password" icon="lock" autoComplete="current-password"
              type={showPw ? 'text' : 'password'}
              label={t('auth.password')} value={form.password} onChange={handleChange} error={errors.password}
              trailing={<PasswordToggle shown={showPw} onToggle={() => setShowPw((v) => !v)} />}
            />

            <button id="login-submit-btn" type="submit" disabled={loading} className="btn-cta w-full py-3">
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>progress_activity</span>
                  {t('auth.signingIn')}
                </>
              ) : t('auth.signIn')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-on-surface-variant">
            {t('auth.noAccount')}{' '}
            <Link to="/register" id="login-register-link" className="font-semibold text-navy hover:underline">
              {t('auth.createOne')}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
