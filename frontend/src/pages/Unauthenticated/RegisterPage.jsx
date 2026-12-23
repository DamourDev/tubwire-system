import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';
import TextField from '../../components/common/TextField';
import PasswordToggle from '../../components/common/PasswordToggle';
import { describeAuthError } from '../../utils/authErrors';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t, lang } = useLanguage();
  const toast = useToast();

  const [form, setForm] = useState({ name: '', email: '', phoneNumber: '', password: '', confirmPassword: '' });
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
    if (!form.name.trim()) next.name = t('auth.err.nameRequired');
    if (!form.email.trim()) next.email = t('auth.err.emailRequired');
    else if (!EMAIL_RE.test(form.email.trim())) next.email = t('auth.err.emailInvalid');
    if (!form.phoneNumber.trim()) next.phoneNumber = t('auth.err.phoneRequired');
    if (!form.password) next.password = t('auth.err.passwordRequired');
    else if (form.password.length < 6) next.password = t('auth.err.passwordShort');
    if (form.confirmPassword !== form.password) next.confirmPassword = t('auth.err.confirmMismatch');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;

    setLoading(true);
    setAlert('');
    try {
      const { data } = await api.post('/auth/register', {
        fullName: form.name.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        password: form.password,
      });
      const { user, token } = data.data;
      // Registration does not take a language; keep the visitor's choice and save it silently.
      login({ ...user, preferredLanguage: lang }, token);
      if (user?.preferredLanguage !== lang) api.put('/auth/profile', { preferredLanguage: lang }).catch(() => {});
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const { message, toast: asToast } = describeAuthError(err, t, 'auth.err.registerFailed');
      setAlert(message);
      if (asToast) toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { id: 'reg-name', name: 'name', type: 'text', label: t('auth.fullName'), placeholder: 'Jean Marie Uwimana', icon: 'person', autoComplete: 'name' },
    { id: 'reg-email', name: 'email', type: 'email', label: t('auth.email'), placeholder: 'you@example.com', icon: 'mail', autoComplete: 'email' },
    { id: 'reg-phone', name: 'phoneNumber', type: 'tel', label: t('auth.phone'), placeholder: '078...', icon: 'phone', autoComplete: 'tel' },
  ];

  return (
    <div className="min-h-screen bg-canvas text-on-background">
      <AppHeader variant="auth" />

      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-card p-6 shadow-card sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-navy-soft text-navy">
              <span className="material-symbols-outlined" style={{ fontSize: '28px' }} aria-hidden="true">how_to_reg</span>
            </div>
            <h1 className="mt-4 font-display text-2xl font-semibold text-navy">{t('auth.createAccount')}</h1>
            <p className="mt-2 text-sm text-on-surface-variant">{t('auth.createSub')}</p>
          </div>

          {alert && (
            <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-container px-3 py-2 text-sm text-on-danger-container">
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">error</span>
              <span>{alert}</span>
            </div>
          )}

          <form id="register-form" onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {fields.map((f) => (
              <TextField key={f.id} {...f} value={form[f.name]} onChange={handleChange} error={errors[f.name]} />
            ))}
            <TextField
              id="reg-password" name="password" icon="lock" autoComplete="new-password"
              type={showPw ? 'text' : 'password'} label={t('auth.password')}
              value={form.password} onChange={handleChange} error={errors.password}
              trailing={<PasswordToggle shown={showPw} onToggle={() => setShowPw((v) => !v)} />}
            />
            <TextField
              id="reg-confirm" name="confirmPassword" icon="lock_reset" autoComplete="new-password"
              type={showPw ? 'text' : 'password'} label={t('auth.confirmPassword')}
              value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword}
            />

            <button id="register-submit-btn" type="submit" disabled={loading} className="btn-cta w-full py-3">
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>progress_activity</span>
                  {t('auth.registering')}
                </>
              ) : t('auth.register')}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-on-surface-variant">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-navy hover:underline">{t('auth.signIn')}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
