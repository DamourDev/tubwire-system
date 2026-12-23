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
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem('sidebarOpen') === 'true';
  });

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'Country Leader',
    province: '',
    district: '',
    sector: '',
    cell: ''
  });
  
  const [locations, setLocations] = useState({
    provinces: [],
    districts: [],
    sectors: [],
    cells: []
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('sidebarOpen', sidebarOpen.toString());
  }, [sidebarOpen]);

  // Fetch provinces on mount
  useEffect(() => {
    api.get('/locations/provinces')
      .then(({ data }) => {
        const raw = data?.data?.provinces ?? data?.provinces ?? [];
        const provinces = Array.isArray(raw) ? raw.map((p) => ({
          value: p.code ?? p.value ?? p,
          label: p.name ?? p.label ?? p
        })) : [];
        setLocations(prev => ({ ...prev, provinces }));
      })
      .catch(() => setLocations(prev => ({ ...prev, provinces: [] })));
  }, []);

  // Fetch child locations when parent changes
  const fetchChildLocations = async (level, parentCode) => {
    if (!parentCode) return [];
    try {
      const endpoint = level === 'districts' ? `/locations/districts/${parentCode}` :
                     level === 'sectors' ? `/locations/sectors/${parentCode}` :
                     level === 'cells' ? `/locations/cells/${parentCode}` : '';
      
      if (!endpoint) return [];
      
      const { data } = await api.get(endpoint);
      const raw = data?.data?.[level] ?? data?.[level] ?? [];
      return Array.isArray(raw) ? raw.map((item) => ({
        value: item.code ?? item.value ?? item,
        label: item.name ?? item.label ?? item
      })) : [];
    } catch {
      return [];
    }
  };

  const handleLocationChange = async (level, value) => {
    const updates = { [level]: value };
    
    // Clear dependent fields when parent changes
    if (level === 'province') {
      updates.district = '';
      updates.sector = '';
      updates.cell = '';
      setLocations(prev => ({ ...prev, districts: [], sectors: [], cells: [] }));
      
      if (value) {
        const districts = await fetchChildLocations('districts', value);
        setLocations(prev => ({ ...prev, districts }));
      }
    } else if (level === 'district') {
      updates.sector = '';
      updates.cell = '';
      setLocations(prev => ({ ...prev, sectors: [], cells: [] }));
      
      if (value) {
        const sectors = await fetchChildLocations('sectors', value);
        setLocations(prev => ({ ...prev, sectors }));
      }
    } else if (level === 'sector') {
      updates.cell = '';
      setLocations(prev => ({ ...prev, cells: [] }));
      
      if (value) {
        const cells = await fetchChildLocations('cells', value);
        setLocations(prev => ({ ...prev, cells }));
      }
    }
    
    setForm(prev => ({ ...prev, ...updates }));
    setError('');
    setSuccess('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setError('');
    setSuccess('');
  };

  const getAssignedLocationId = () => {
    if (form.role === 'Country Leader') return null;
    
    // Use the deepest selected location based on role
    switch (form.role) {
      case 'Province Leader':
        return form.province;
      case 'District Leader':
        return form.district;
      case 'Sector Leader':
        return form.sector;
      case 'Cell Leader':
        return form.cell;
      default:
        return null;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    // Validate location selection for non-country leaders
    if (form.role !== 'Country Leader') {
      const requiredLocation = getAssignedLocationId();
      if (!requiredLocation) {
        const locationLevel = form.role.replace(' Leader', '').toLowerCase();
        setError(`Please select a ${locationLevel} for the ${form.role}.`);
        setLoading(false);
        return;
      }
    }

    try {
      await api.post('/auth/admin/create-leader', {
        ...form,
        adminId: user._id || user.id,
        assignedLocationId: getAssignedLocationId()
      });
      
      setSuccess(`${form.role} created successfully!`);
      setForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
        role: 'Country Leader',
        province: '',
        district: '',
        sector: '',
        cell: ''
      });
      
      // Clear location options except provinces
      setLocations(prev => ({
        provinces: prev.provinces,
        districts: [],
        sectors: [],
        cells: []
      }));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create leader');
    } finally {
      setLoading(false);
    }
  };

  const handleSidebarToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="min-h-screen bg-canvas text-on-background font-sans">
      <AppHeader variant="dashboard" onMenuClick={handleSidebarToggle} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className={`transition-all duration-300 ${sidebarOpen ? 'ml-[280px]' : 'ml-0'} px-4 sm:px-6 lg:px-8 pt-8 pb-12`}>
        <div className="max-w-4xl mx-auto">
          {/* Header Section with soft background */}
          <div className="panel-card bg-gradient-to-r from-brand-soft to-primary-container/30 p-6 mb-8">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-primary text-on-primary rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill">admin_panel_settings</span>
              </div>
              <div>
                <h1 className="text-headline-md font-display font-semibold">Admin Dashboard</h1>
                <p className="text-on-surface-variant">Create and manage leader accounts</p>
              </div>
            </div>
          </div>

          {/* Main Form Panel */}
          <div className="panel-card p-6 lg:p-8">
            <div className="mb-6">
              <h2 className="text-headline-sm font-display font-semibold mb-2">Provision Leader Account</h2>
              <p className="text-on-surface-variant">Create a new leader account with appropriate jurisdiction access</p>
            </div>
            
            {error && (
              <div className="mb-6 bg-error-container text-on-error-container p-4 rounded-xl text-sm flex items-start gap-3">
                <span className="material-symbols-outlined icon-fill flex-shrink-0 mt-0.5">error</span>
                <span>{error}</span>
              </div>
            )}
            
            {success && (
              <div className="mb-6 bg-brand-soft text-brand-dark p-4 rounded-xl text-sm border border-brand/20 flex items-start gap-3">
                <span className="material-symbols-outlined icon-fill flex-shrink-0 mt-0.5 text-brand">check_circle</span>
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Personal Information Section */}
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low p-5">
                <h3 className="text-headline-sm font-semibold mb-4 text-on-background">Personal Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label-brand">Full Name</label>
                    <input 
                      name="fullName" 
                      type="text" 
                      required 
                      value={form.fullName} 
                      onChange={handleChange} 
                      className="form-input-brand" 
                      placeholder="Enter full name"
                    />
                  </div>
                  <div>
                    <label className="form-label-brand">Email</label>
                    <input 
                      name="email" 
                      type="email" 
                      required 
                      value={form.email} 
                      onChange={handleChange} 
                      className="form-input-brand" 
                      placeholder="Enter email address"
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
                      placeholder="Enter phone number"
                    />
                  </div>
                  <div>
                    <label className="form-label-brand">Password</label>
                    <input 
                      name="password" 
                      type="password" 
                      required 
                      value={form.password} 
                      onChange={handleChange} 
                      className="form-input-brand" 
                      placeholder="Enter password"
                    />
                  </div>
                </div>
              </div>

              {/* Role and Location Section */}
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-low p-5">
                <h3 className="text-headline-sm font-semibold mb-4 text-on-background">Role & Jurisdiction</h3>
                
                <div className="mb-4">
                  <label className="form-label-brand">Leadership Role</label>
                  <div className="relative">
                    <select 
                      name="role" 
                      value={form.role} 
                      onChange={handleChange} 
                      className="form-input-brand appearance-none pr-10"
                    >
                      {LEADER_ROLES.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                      expand_more
                    </span>
                  </div>
                </div>
                
                {form.role !== 'Country Leader' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Province */}
                    <div>
                      <label className="form-label-brand">Province</label>
                      <div className="relative">
                        <select 
                          name="province"
                          value={form.province} 
                          onChange={(e) => handleLocationChange('province', e.target.value)} 
                          className="form-input-brand appearance-none pr-10"
                          required={form.role !== 'Country Leader'}
                        >
                          <option value="">Select Province</option>
                          {locations.provinces.map(p => (
                            <option key={p.value} value={p.value}>{p.label}</option>
                          ))}
                        </select>
                        <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                          expand_more
                        </span>
                      </div>
                    </div>

                    {/* District */}
                    {(['District Leader', 'Sector Leader', 'Cell Leader'].includes(form.role)) && (
                      <div>
                        <label className="form-label-brand">District</label>
                        <div className="relative">
                          <select 
                            name="district"
                            value={form.district} 
                            onChange={(e) => handleLocationChange('district', e.target.value)} 
                            className="form-input-brand appearance-none pr-10"
                            disabled={!form.province}
                            required
                          >
                            <option value="">Select District</option>
                            {locations.districts.map(d => (
                              <option key={d.value} value={d.value}>{d.label}</option>
                            ))}
                          </select>
                          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                            expand_more
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Sector */}
                    {(['Sector Leader', 'Cell Leader'].includes(form.role)) && (
                      <div>
                        <label className="form-label-brand">Sector</label>
                        <div className="relative">
                          <select 
                            name="sector"
                            value={form.sector} 
                            onChange={(e) => handleLocationChange('sector', e.target.value)} 
                            className="form-input-brand appearance-none pr-10"
                            disabled={!form.district}
                            required
                          >
                            <option value="">Select Sector</option>
                            {locations.sectors.map(s => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </select>
                          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                            expand_more
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Cell */}
                    {form.role === 'Cell Leader' && (
                      <div>
                        <label className="form-label-brand">Cell</label>
                        <div className="relative">
                          <select 
                            name="cell"
                            value={form.cell} 
                            onChange={handleChange} 
                            className="form-input-brand appearance-none pr-10"
                            disabled={!form.sector}
                            required
                          >
                            <option value="">Select Cell</option>
                            {locations.cells.map(c => (
                              <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                          <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none">
                            expand_more
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {form.role === 'Country Leader' && (
                  <div className="bg-primary-container/20 border border-primary/30 rounded-lg p-4 mt-4">
                    <div className="flex items-center gap-2 text-primary">
                      <span className="material-symbols-outlined icon-fill">info</span>
                      <span className="text-sm font-medium">Country Leaders have access to all locations nationwide</span>
                    </div>
                  </div>
                )}
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="w-full btn-primary py-3 text-base font-semibold"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined animate-spin">progress_activity</span>
                    Creating Leader Account...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined icon-fill">person_add</span>
                    Create Leader Account
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
