/**
 * ReportWizard — citizen issue reporting form (Screen 3 of stitch_design.html)
 *
 * Features:
 * - Back button header
 * - Title + Category (mapped to backend-accepted values)
 * - Cascading location dropdowns (Province → District → Sector → Cell → Village)
 *   fetched from GET /api/locations
 * - Target Jurisdiction Level (Cell / Sector / District) radio group
 * - Drag-and-drop / tap-to-upload evidence media (validated by sizeChecker.js)
 * - Fixed submit → POST /api/issues (multipart/form-data)
 * - Success toast + redirect to dashboard
 * - Map integration for location assistance
 *
 * FIX: Payload now correctly maps to backend-expected fields:
 *   - category    → one of: Water | Road | Electricity | Security | Social Welfare
 *   - locationPath → JSON array of [province, district, sector, cell, village] codes
 *   - targetJurisdictionLevel → the deepest selected location code
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { validateFile, formatFileSize } from '../../utils/sizeChecker';
import AppHeader from '../../components/layout/AppHeader';
import Sidebar from '../../components/layout/Sidebar';

// Backend-accepted categories only
const CATEGORIES = [
  { value: 'Water',          label: 'Water & Drainage' },
  { value: 'Road',           label: 'Road & Transport' },
  { value: 'Electricity',    label: 'Electricity & Lighting' },
  { value: 'Security',       label: 'Public Safety & Security' },
  { value: 'Social Welfare', label: 'Sanitation & Social Welfare' },
];

const JURISDICTION_LEVELS = [
  { value: 'cell',     label: 'Cell Level',     desc: 'For highly localized, immediate neighborhood issues.' },
  { value: 'sector',   label: 'Sector Level',   desc: 'For issues spanning multiple cells or requiring sector resources.' },
  { value: 'district', label: 'District Level', desc: 'For major infrastructure, systemic issues, or policy matters.' },
];

/* ── Cascading select component ───────────────────────── */
function CascadeSelect({ id, label, value, onChange, options, disabled, placeholder }) {
  return (
    <div>
      <label className="form-label-brand" htmlFor={id}>{label}</label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={onChange}
          disabled={disabled || options.length === 0}
          className="form-input-brand pr-10 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>
          ))}
        </select>
        <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2
                         text-on-surface-variant pointer-events-none" style={{ fontSize: '20px' }}>
          expand_more
        </span>
      </div>
    </div>
  );
}

/* ── File preview thumbnail ───────────────────────────── */
function FilePreview({ file, onRemove }) {
  const url = URL.createObjectURL(file);
  const isVideo = file.type.startsWith('video');
  return (
    <div className="relative rounded-lg overflow-hidden border border-outline-variant group bg-surface-container">
      {isVideo ? (
        <video src={url} className="w-full h-20 object-cover" muted />
      ) : (
        <img src={url} alt={file.name} className="w-full h-20 object-cover" />
      )}
      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity
                      flex items-center justify-center">
        <button
          type="button"
          onClick={onRemove}
          className="w-6 h-6 rounded-full bg-error text-on-error flex items-center justify-center"
          aria-label={`Remove ${file.name}`}
        >
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: '14px' }}>close</span>
        </button>
      </div>
      <p className="text-xs text-on-surface-variant px-1 pb-1 truncate">{formatFileSize(file.size)}</p>
    </div>
  );
}

/* ── Main wizard ──────────────────────────────────────── */
export default function ReportWizard() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    title:        '',
    category:     '',
    description:  '',
    jurisdiction: 'cell',
    province:     '',
    district:     '',
    sector:       '',
    cell:         '',
    village:      '',
  });
  
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem('sidebarOpen') === 'true';
  });

  const [files, setFiles]         = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [dragging, setDragging]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [toast, setToast]         = useState(false);
  const [formError, setFormError] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [userLocation, setUserLocation] = useState(null);

  // Location data from API
  const [locData, setLocData] = useState({
    provinces: [], districts: [], sectors: [], cells: [], villages: [],
  });

  // Location option objects keyed by level — stores { value, label } pairs
  const [locOptions, setLocOptions] = useState({
    provinces: [], districts: [], sectors: [], cells: [], villages: [],
  });

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('sidebarOpen', sidebarOpen.toString());
  }, [sidebarOpen]);

  // Fetch provinces on mount
  useEffect(() => {
    api.get('/locations/provinces').then(({ data }) => {
      // Backend returns { data: { provinces: [...] } }
      const raw = data?.data?.provinces ?? data?.provinces ?? data ?? [];
      const list = Array.isArray(raw) ? raw.map(p => ({
        value: p.code ?? p.value ?? p,
        label: p.name ?? p.label ?? p,
      })) : [];
      setLocOptions((p) => ({ ...p, provinces: list }));
    }).catch(() => {
      // Rwanda's 5 provinces as fallback
      const fallback = [
        { value: 'kigali',   label: 'Kigali City' },
        { value: 'northern', label: 'Northern Province' },
        { value: 'southern', label: 'Southern Province' },
        { value: 'eastern',  label: 'Eastern Province' },
        { value: 'western',  label: 'Western Province' },
      ];
      setLocOptions((p) => ({ ...p, provinces: fallback }));
    });
  }, []);

  const fetchChildren = async (level, parentCode) => {
    try {
      // Backend uses path params: /districts/:provinceCode, /sectors/:districtCode, etc.
      const { data } = await api.get(`/locations/${level}/${parentCode}`);
      // Backend wraps data: { data: { districts: [...] } } etc.
      const raw = data?.data?.[level] ?? data?.data?.children ?? data?.[level] ?? data ?? [];
      // Normalize to { value, label } pairs
      return Array.isArray(raw) ? raw.map(item => ({
        value: item.code ?? item.value ?? item,
        label: item.name ?? item.label ?? item,
      })) : [];
    } catch {
      return [];
    }
  };

  const handleLocChange = async (level, value) => {
    const reset = {};
    const chain = ['province', 'district', 'sector', 'cell', 'village'];
    const idx   = chain.indexOf(level);
    chain.slice(idx + 1).forEach((l) => { reset[l] = ''; });
    setForm((p) => ({ ...p, [level]: value, ...reset }));

    // Also clear child option lists
    const optionChain = ['provinces', 'districts', 'sectors', 'cells', 'villages'];
    const optReset = {};
    optionChain.slice(idx + 1).forEach((l) => { optReset[l] = []; });
    setLocOptions((p) => ({ ...p, ...optReset }));

    if (!value) return;

    if (level === 'province') {
      const districts = await fetchChildren('districts', value);
      setLocOptions((p) => ({ ...p, districts }));
    } else if (level === 'district') {
      const sectors = await fetchChildren('sectors', value);
      setLocOptions((p) => ({ ...p, sectors }));
    } else if (level === 'sector') {
      const cells = await fetchChildren('cells', value);
      setLocOptions((p) => ({ ...p, cells }));
    } else if (level === 'cell') {
      const villages = await fetchChildren('villages', value);
      setLocOptions((p) => ({ ...p, villages }));
    }
  };

  const handleFileAdd = (newFiles) => {
    const errors = [];
    const valid  = [];
    Array.from(newFiles).forEach((f) => {
      const result = validateFile(f);
      if (result.valid) {
        valid.push(f);
      } else {
        errors.push(`${f.name}: ${result.error}`);
      }
    });
    setFileErrors(errors);
    setFiles((prev) => [...prev, ...valid]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFileAdd(e.dataTransfer.files);
  };

  const getUserLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
        setShowMap(true);
      },
      (error) => {
        console.error('Error getting location:', error);
        alert('Unable to get your location. Please select manually.');
      }
    );
  };

  /**
   * Build backend-compatible payload:
   *   - targetJurisdictionLevel: the deepest selected location code
   *   - locationPath: array of codes from province down to the deepest selected
   */
  const buildPayload = () => {
    const chain = ['province', 'district', 'sector', 'cell', 'village'];
    const locationPath = chain
      .map((l) => form[l])
      .filter(Boolean);

    // targetJurisdictionLevel is the deepest filled code, or the jurisdiction radio
    // maps to the corresponding level in the chain
    const jurisdictionMap = { cell: 3, sector: 2, district: 1 };
    const targetIndex = jurisdictionMap[form.jurisdiction] ?? 3;

    // Use the selected code at the jurisdiction depth, or deepest available
    const targetCode =
      locationPath[Math.min(targetIndex, locationPath.length - 1)] ||
      locationPath[locationPath.length - 1] ||
      form.jurisdiction;

    return { locationPath, targetJurisdictionLevel: targetCode };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.title.trim()) {
      setFormError('Please fill in the Issue Title.');
      return;
    }
    if (!form.category) {
      setFormError('Please select a Category.');
      return;
    }
    if (!form.description.trim()) {
      setFormError('Please provide a description of the issue.');
      return;
    }
    if (!form.province) {
      setFormError('Please select at least a Province for the location.');
      return;
    }

    setLoading(true);

    try {
      const { locationPath, targetJurisdictionLevel } = buildPayload();

      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('category', form.category);
      fd.append('description', form.description.trim());
      fd.append('targetJurisdictionLevel', targetJurisdictionLevel);
      fd.append('locationPath', JSON.stringify(locationPath));
      files.forEach((f) => fd.append('media', f));

      await api.post('/issues', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setToast(true);
      setTimeout(() => navigate('/dashboard'), 2500);
    } catch (err) {
      setFormError(
        err.response?.data?.message ??
        err.response?.data?.error ??
        'Submission failed. Please check all fields and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSidebarToggle = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      {/* ── Header ───────────────────────────────────── */}
      <AppHeader variant="subpage" title="Report a New Issue" onMenuClick={handleSidebarToggle} />
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* ── Form ─────────────────────────────────────── */}
      <main className={`grow pt-6 pb-28 px-4 transition-all duration-300 ${sidebarOpen ? 'ml-[280px]' : 'ml-0'}`}>
        <div className="w-full max-w-3xl mx-auto space-y-6">
          <form
            id="report-wizard-form"
            onSubmit={handleSubmit}
            encType="multipart/form-data"
            className="panel-card p-6 flex flex-col gap-6"
            noValidate
          >
            {/* Info Banner */}
            <div className="rounded-xl border border-primary/20 bg-gradient-to-r from-brand-soft to-primary-container/30 p-4">
              <p className="text-label-md font-semibold text-primary mb-1">Community Reporting Made Simple</p>
              <p className="text-sm text-on-surface-variant">
                Share the issue details, location, and evidence so the right authorities can act quickly.
              </p>
            </div>

          {/* ── Details section ──────────────────────── */}
          <section className="space-y-4 rounded-xl border border-outline-variant/60 bg-surface-container-low p-5">
            <h3 className="text-headline-sm font-semibold text-on-background mb-3">Issue Details</h3>
            
            <div>
              <label className="form-label-brand" htmlFor="wizard-title">Issue Title</label>
              <input
                id="wizard-title"
                type="text"
                required
                placeholder="e.g., Broken water pipe on Main St."
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="form-input-brand"
              />
            </div>

            <div>
              <label className="form-label-brand" htmlFor="wizard-category">Category</label>
              <div className="relative">
                <select
                  id="wizard-category"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  required
                  className="form-input-brand appearance-none pr-10"
                >
                  <option value="" disabled>Select a category</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2
                                 text-on-surface-variant pointer-events-none" style={{ fontSize: '18px' }}>
                  expand_more
                </span>
              </div>
            </div>

            <div>
              <label className="form-label-brand" htmlFor="wizard-description">Description</label>
              <textarea
                id="wizard-description"
                rows={3}
                placeholder="Describe the issue in detail…"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="form-input-brand resize-none"
              />
            </div>
          </section>

          {/* ── Location section ─────────────────────── */}
          <section className="space-y-4 rounded-xl border border-outline-variant/60 bg-surface-container-low p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-headline-sm font-semibold text-on-background">
                Location Details
              </h3>
              <button
                type="button"
                onClick={getUserLocation}
                className="btn-secondary text-sm flex items-center gap-2"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>my_location</span>
                Use My Location
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-sm">
              <CascadeSelect
                id="wizard-province"
                label="Province"
                value={form.province}
                onChange={(e) => handleLocChange('province', e.target.value)}
                options={locOptions.provinces}
                placeholder="Select Province"
              />
              <CascadeSelect
                id="wizard-district"
                label="District"
                value={form.district}
                onChange={(e) => handleLocChange('district', e.target.value)}
                options={locOptions.districts}
                disabled={!form.province}
                placeholder="Select District"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-sm">
              <CascadeSelect
                id="wizard-sector"
                label="Sector"
                value={form.sector}
                onChange={(e) => handleLocChange('sector', e.target.value)}
                options={locOptions.sectors}
                disabled={!form.district}
                placeholder="Select Sector"
              />
              <CascadeSelect
                id="wizard-cell"
                label="Cell"
                value={form.cell}
                onChange={(e) => handleLocChange('cell', e.target.value)}
                options={locOptions.cells}
                disabled={!form.sector}
                placeholder="Select Cell"
              />
            </div>
            <CascadeSelect
              id="wizard-village"
              label="Village"
              value={form.village}
              onChange={(e) => setForm((p) => ({ ...p, village: e.target.value }))}
              options={locOptions.villages}
              disabled={!form.cell}
              placeholder="Select Village (optional)"
            />
          </section>

          <hr className="border-t border-surface-variant" />

          {/* ── Jurisdiction section ──────────────────── */}
          <section className="space-y-sm rounded-2xl border border-outline-variant/60 bg-surface-container-low p-md">
            <h2 className="font-display font-semibold text-headline-sm text-on-background">
              Target Jurisdiction Level
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Select the administrative level responsible for addressing this issue.
            </p>

            <div className="flex flex-col gap-sm">
              {JURISDICTION_LEVELS.map(({ value, label, desc }) => (
                <label
                  key={value}
                  htmlFor={`wizard-jurisdiction-${value}`}
                  className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors
                    ${form.jurisdiction === value
                      ? 'border-primary bg-brand-soft'
                      : 'border-outline-variant hover:bg-surface-container'
                    }`}
                >
                  <input
                    id={`wizard-jurisdiction-${value}`}
                    type="radio"
                    name="jurisdiction"
                    value={value}
                    checked={form.jurisdiction === value}
                    onChange={() => setForm((p) => ({ ...p, jurisdiction: value }))}
                    className="radio-custom"
                  />
                  <div>
                    <span className="font-semibold text-label-md text-on-background block">{label}</span>
                    <span className="text-label-sm text-on-surface-variant">{desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <hr className="border-t border-surface-variant" />

          {/* ── Media upload section ──────────────────── */}
          <section className="space-y-sm rounded-2xl border border-outline-variant/60 bg-surface-container-low p-md">
            <div className="flex justify-between items-end mb-1">
              <h2 className="font-display font-semibold text-headline-sm text-on-background">
                Evidence Media
              </h2>
              <span className="text-label-sm text-on-surface-variant">Optional</span>
            </div>
            <p className="text-sm text-on-surface-variant">
              Add photos or short videos to help the relevant office review the issue faster.
            </p>

            {/* File errors */}
            {fileErrors.map((err, i) => (
              <div key={i}
                   className="flex items-start gap-2 bg-error-container text-on-error-container
                              rounded-lg px-sm py-2 text-label-sm animate-fade-in">
                <span className="material-symbols-outlined icon-fill shrink-0" style={{ fontSize: '16px' }}>error</span>
                {err}
              </div>
            ))}

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`w-full border-2 border-dashed rounded-2xl cursor-pointer flex flex-col items-center
                          justify-center p-xl relative overflow-hidden transition-all duration-200 group
                          ${dragging ? 'border-primary bg-brand-soft shadow-[0_12px_35px_-20px_rgba(22,101,52,0.35)]' : 'border-outline-variant bg-surface hover:bg-surface-container-high'}`}
              role="button"
              aria-label="Upload evidence files"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                id="wizard-media-upload"
                type="file"
                accept="image/*,video/*"
                multiple
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                onChange={(e) => handleFileAdd(e.target.files)}
              />
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-sm
                              transition-transform duration-300 group-hover:scale-110
                              ${dragging ? 'bg-primary-fixed' : 'bg-surface-container-highest'}`}>
                <span className={`material-symbols-outlined ${dragging ? 'text-primary' : 'text-outline'}`}
                      style={{ fontSize: '28px' }}>
                  cloud_upload
                </span>
              </div>
              <span className="font-semibold text-label-md text-on-background text-center mb-xs">
                {dragging ? 'Drop files here' : 'Tap to upload photos or videos'}
              </span>
              <span className="text-label-sm text-outline text-center">
                Supported: JPG, PNG, MP4, MOV · Max 5MB photos / 25MB videos
              </span>
            </div>

            {/* File previews */}
            {files.length > 0 && (
              <div className="grid grid-cols-3 gap-sm mt-sm">
                {files.map((f, i) => (
                  <FilePreview
                    key={i}
                    file={f}
                    onRemove={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Error summary */}
          {formError && (
            <div className="flex items-center gap-2 bg-error-container text-on-error-container
                            rounded-lg px-md py-sm text-body-md animate-fade-in">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: '18px' }}>error</span>
              {formError}
            </div>
          )}
        </form>
        </div>
      </main>
          
      

      {/* ── Fixed submit button ───────────────────────── */}
      <div className={`fixed bottom-0 left-0 right-0 bg-surface-container-lowest border-t border-surface-variant
                      shadow-lg px-4 py-4 z-40 transition-all duration-300 ${sidebarOpen ? 'ml-[280px]' : 'ml-0'}`}>
        <div className="max-w-3xl mx-auto">
          <button
            id="wizard-submit-btn"
            type="submit"
            form="report-wizard-form"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 px-4
                       bg-secondary-container text-on-secondary-container
                       font-semibold text-sm rounded-xl
                       hover:opacity-90 active:scale-[0.98] transition-all duration-200
                       shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <span className="material-symbols-outlined animate-spin" style={{ fontSize: '20px' }}>
                  progress_activity
                </span>
                Submitting Report…
              </>
            ) : (
              <>
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: '20px' }}>send</span>
                Submit Community Report
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── Success toast ─────────────────────────────── */}
      {toast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 pointer-events-none
                        flex items-center gap-3 bg-primary-container text-on-primary-container
                        px-6 py-3 rounded-full shadow-lg animate-slide-up-fade">
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: '20px' }}>check_circle</span>
          <span className="font-semibold text-label-md">Report submitted successfully!</span>
        </div>
      )}
    </div>
  );
}
