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
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem('sidebarOpen') === 'true';
  });

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('sidebarOpen', sidebarOpen.toString());
  }, [sidebarOpen]);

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

  const handleSidebarToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  const isLeader = user?.role !== 'Citizen';

  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans">
      <AppHeader variant="subpage" title="Profile" onMenuClick={handleSidebarToggle} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className={`transition-all duration-300 ${sidebarOpen ? 'ml-[280px]' : 'ml-0'} px-4 py-8`}>
        <div className="max-w-4xl mx-auto">
          {/* Profile Header with soft background */}
          <div className="bg-gradient-to-r from-brand-soft to-primary-container/30 rounded-3xl p-8 mb-8 text-center">
            <div className={`w-24 h-24 rounded-full font-display font-bold text-headline-md flex items-center justify-center mb-4 mx-auto shadow-lg
              ${isLeader ? 'bg-primary text-on-primary' : 'bg-secondary-container text-on-secondary-container'}`}>
              {initials}
            </div>
            <h2 className="text-headline-md font-display font-semibold text-on-background">{user?.name}</h2>
            <p className="text-on-surface-variant flex items-center justify-center gap-2 mt-2">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>badge</span>
              {user?.role || 'Citizen'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Profile Form */}
            <div className="lg:col-span-2">
              <div className="bg-surface-container-lowest rounded-3xl shadow-card border border-outline-variant p-6 lg:p-8">
                <div className="mb-6">
                  <h3 className="text-headline-sm font-display font-semibold mb-2">Personal Information</h3>
                  <p className="text-on-surface-variant">Update your personal details and contact information</p>
                </div>

                {message && (
                  <div className="mb-6 bg-brand-soft text-brand-dark p-4 rounded-xl text-sm border border-brand/20 flex items-start gap-3">
                    <span className="material-symbols-outlined icon-fill flex-shrink-0 mt-0.5 text-brand">check_circle</span>
                    <span>{message}</span>
                  </div>
                )}
                
                {error && (
                  <div className="mb-6 bg-error-container text-on-error-container p-4 rounded-xl text-sm flex items-start gap-3">
                    <span className="material-symbols-outlined icon-fill flex-shrink-0 mt-0.5">error</span>
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="form-label-brand">Email Address</label>
                    <input 
                      type="email" 
                      disabled 
                      value={user?.email || ''} 
                      className="form-input-brand bg-surface-container opacity-70 cursor-not-allowed" 
                    />
                    <p className="text-xs text-on-surface-variant mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined" style={{ fontSize: '12px' }}>lock</span>
                      Email cannot be changed for security reasons
                    </p>
                  </div>
                  
                  <div>
                    <label className="form-label-brand">Full Name</label>
                    <input 
                      name="fullName" 
                      type="text" 
                      required 
                      value={form.fullName} 
                      onChange={handleChange} 
                      className="form-input-brand" 
                      placeholder="Enter your full name"
                    />
                  </div>
                  
                  <div>
                    <label className="form-label-brand">Phone Number</label>
                    <input 
                      name="phoneNumber" 
                      type="tel" 
                      required 
                      value={form.phoneNumber} 
                      onChange={handleChange} 
                      className="form-input-brand" 
                      placeholder="Enter your phone number"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full btn-primary py-3"
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined animate-spin">progress_activity</span>
                        Saving Changes...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        <span className="material-symbols-outlined icon-fill">save</span>
                        Save Changes
                      </span>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Side Panel - Account Info */}
            <div className="space-y-6">
              {/* Account Status Card */}
              <div className="bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant p-6">
                <h4 className="text-headline-sm font-semibold mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined icon-fill text-brand">verified_user</span>
                  Account Status
                </h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Account Status</span>
                    <span className="inline-flex items-center rounded-full bg-primary-container/30 px-3 py-1 text-xs font-semibold text-primary">
                      <span className="w-2 h-2 bg-primary rounded-full mr-2"></span>
                      Active
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Member Since</span>
                    <span className="text-sm font-medium">
                      {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Unknown'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Role Type</span>
                    <span className={`text-sm font-medium ${isLeader ? 'text-primary' : 'text-secondary'}`}>
                      {isLeader ? 'Leadership' : 'Community'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Actions Card */}
              <div className="bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant p-6">
                <h4 className="text-headline-sm font-semibold mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined icon-fill text-secondary">settings</span>
                  Quick Actions
                </h4>
                <div className="space-y-3">
                  <button
                    onClick={() => navigate(user?.role === 'Citizen' ? '/dashboard' : user?.role === 'Admin' ? '/admin' : '/leader')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-container transition-colors text-sm flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined">dashboard</span>
                    Go to Dashboard
                  </button>
                  <button
                    onClick={() => navigate('/notifications')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-container transition-colors text-sm flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined">notifications</span>
                    View Notifications
                  </button>
                  {user?.role === 'Citizen' && (
                    <button
                      onClick={() => navigate('/report')}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-container transition-colors text-sm flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined">add_circle</span>
                      Report New Issue
                    </button>
                  )}
                </div>
              </div>

              {/* Sign Out Card */}
              <div className="bg-surface-container-lowest rounded-2xl shadow-card border border-outline-variant p-6">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-error bg-error-container/50 hover:bg-error-container transition-colors font-medium"
                >
                  <span className="material-symbols-outlined">logout</span>
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
