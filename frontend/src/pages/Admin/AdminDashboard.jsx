import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';

const LEADER_ROLES = [
  'Country Leader',
  'Province Leader',
  'District Leader',
  'Sector Leader',
  'Cell Leader'
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'Country Leader',
    assignedLocationId: ''
  });
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Fetch locations depending on role
  useEffect(() => {
    let endpoint = '';
    if (form.role === 'Province Leader') endpoint = '/locations/provinces';
    else if (form.role === 'District Leader') endpoint = '/locations/districts';
    else if (form.role === 'Sector Leader') endpoint = '/locations/sectors';
    else if (form.role === 'Cell Leader') endpoint = '/locations/cells';

    if (endpoint) {
      api.get(endpoint)
        .then(({ data }) => {
          const raw = data?.data?.[form.role === 'Province Leader' ? 'provinces' : form.role === 'District Leader' ? 'districts' : form.role === 'Sector Leader' ? 'sectors' : 'cells'] ?? data?.[form.role === 'Province Leader' ? 'provinces' : form.role === 'District Leader' ? 'districts' : form.role === 'Sector Leader' ? 'sectors' : 'cells'] ?? [];
          const next = Array.isArray(raw) ? raw.map((loc) => ({
            value: loc.code ?? loc.value ?? loc._id ?? loc.id ?? loc,
            label: loc.name ?? loc.label ?? loc.title ?? loc
          })) : [];
          setLocations(next);
        })
        .catch(() => setLocations([]));
    } else {
      setLocations([]);
    }
  }, [form.role]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({
      ...p,
      [name]: value,
      ...(name === 'role' && value === 'Country Leader' ? { assignedLocationId: '' } : {}),
      ...(name === 'role' && value !== 'Country Leader' && !p.assignedLocationId ? { assignedLocationId: '' } : {})
    }));
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      await api.post('/auth/admin/create-leader', {
        ...form,
        adminId: user._id || user.id,
        assignedLocationId: form.role === 'Country Leader' ? null : form.assignedLocationId
      });
      setSuccess(`${form.role} created successfully!`);
      setForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
        role: 'Country Leader',
        assignedLocationId: ''
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create leader');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans pb-12">
      <AppHeader variant="dashboard" onMenuClick={() => setSidebarOpen(true)} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="panel-card p-5 sm:p-6 lg:p-8">
          <h2 className="text-headline-md font-display font-semibold mb-4">Provision Leader Account</h2>
          
          {error && <div className="mb-4 bg-error-container text-on-error-container p-3 rounded-lg text-sm">{error}</div>}
          {success && <div className="mb-4 bg-brand-soft text-brand-dark p-3 rounded-lg text-sm border border-brand/20">{success}</div>}

          <form onSubmit={handleSubmit} className="space-y-md max-w-xl mx-auto">
            <div>
              <label className="form-label-brand">Full Name</label>
              <input name="fullName" type="text" required value={form.fullName} onChange={handleChange} className="form-input-brand" />
            </div>
            <div>
              <label className="form-label-brand">Email</label>
              <input name="email" type="email" required value={form.email} onChange={handleChange} className="form-input-brand" />
            </div>
            <div>
              <label className="form-label-brand">Phone Number</label>
              <input name="phoneNumber" type="tel" required value={form.phoneNumber} onChange={handleChange} className="form-input-brand" />
            </div>
            <div>
              <label className="form-label-brand">Password</label>
              <input name="password" type="password" required value={form.password} onChange={handleChange} className="form-input-brand" />
            </div>
            <div>
              <label className="form-label-brand">Role</label>
              <div className="relative">
                <select name="role" value={form.role} onChange={handleChange} className="form-input-brand appearance-none pr-10">
                  {LEADER_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" style={{ fontSize: '20px' }}>expand_more</span>
              </div>
            </div>
            
            {form.role !== 'Country Leader' && (
              <div>
                <label className="form-label-brand">Assigned Location</label>
                <div className="relative">
                  <select name="assignedLocationId" value={form.assignedLocationId} onChange={handleChange} className="form-input-brand appearance-none pr-10" required>
                    <option value="">Select Location</option>
                    {locations.map(loc => (
                      <option key={loc.value || loc} value={loc.value || loc}>{loc.label || loc}</option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" style={{ fontSize: '20px' }}>expand_more</span>
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full mt-6">
              {loading ? <span className="material-symbols-outlined animate-spin">progress_activity</span> : null}
              {loading ? 'Creating...' : 'Create Leader'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
