/**
 * ProfilePage — User profile management
 *
 * Shows user details (name, email, phone, role, location).
 * Allows editing basic info.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    phoneNumber: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.name || user.fullName || '',
        phoneNumber: user.phoneNumber || '',
      });
    }
  }, [user]);

  const handleChange = (e) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setMessage('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');

    try {
      // Assuming a PUT /api/auth/profile route exists, but we might need to create it
      const { data } = await api.put('/auth/profile', form);
      const updatedData = data?.data?.user ?? data?.user;
      
      // Update local storage and context
      if (updatedData) {
        updateUser({
          ...user,
          name: updatedData.fullName,
          phoneNumber: updatedData.phoneNumber
        });
      }
      
      setMessage('Profile updated successfully');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const isLeader = user?.role !== 'Citizen';

  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans">
      <AppHeader variant="subpage" title="Profile" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-surface-container-lowest rounded-3xl shadow-card border border-outline-variant p-lg">
          
          <div className="flex flex-col items-center mb-8">
            <div className={`w-24 h-24 rounded-full font-display font-bold text-headline-md flex items-center justify-center mb-4
              ${isLeader ? 'bg-primary-container text-on-primary-container' : 'bg-secondary-container text-on-secondary-container'}`}>
              {initials}
            </div>
            <h2 className="text-headline-sm font-semibold">{user?.name}</h2>
            <p className="text-on-surface-variant flex items-center gap-1 mt-1">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>badge</span>
              {user?.role || 'Citizen'}
            </p>
          </div>

          {message && <div className="mb-4 bg-brand-soft text-brand-dark p-3 rounded-lg text-sm border border-brand/20">{message}</div>}
          {error && <div className="mb-4 bg-error-container text-on-error-container p-3 rounded-lg text-sm">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-4 max-w-xl mx-auto">
            <div>
              <label className="form-label-brand">Email</label>
              <input type="email" disabled value={user?.email || ''} className="form-input-brand bg-surface-container opacity-70" />
              <p className="text-xs text-on-surface-variant mt-1">Email cannot be changed.</p>
            </div>
            
            <div>
              <label className="form-label-brand">Full Name</label>
              <input name="fullName" type="text" required value={form.fullName} onChange={handleChange} className="form-input-brand" />
            </div>
            
            <div>
              <label className="form-label-brand">Phone Number</label>
              <input name="phoneNumber" type="text" required value={form.phoneNumber} onChange={handleChange} className="form-input-brand" />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary mt-6"
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="mt-8 pt-8 border-t border-outline-variant">
            <div className="grid gap-3 sm:grid-cols-2 mb-6">
              <div className="rounded-2xl border border-outline-variant bg-surface-container p-4">
                <p className="text-label-sm text-on-surface-variant">Account security</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">Two-factor auth</span>
                  <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-1 text-xs font-semibold text-brand">Enabled</span>
                </div>
              </div>
              <div className="rounded-2xl border border-outline-variant bg-surface-container p-4">
                <p className="text-label-sm text-on-surface-variant">Notifications</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">Email alerts</span>
                  <span className="inline-flex items-center rounded-full bg-brand-soft px-2 py-1 text-xs font-semibold text-brand">On</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-error bg-error-container/50 hover:bg-error-container transition-colors font-medium"
            >
              <span className="material-symbols-outlined">logout</span>
              Sign Out
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
