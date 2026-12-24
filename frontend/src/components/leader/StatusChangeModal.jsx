import { useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import Modal from '../common/Modal';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { compressImage } from '../../utils/imageCompressor';
import { validateFile } from '../../utils/sizeChecker';
import { errorMessage } from '../../utils/apiErrors';

const MAX_PHOTOS = 3;

/**
 * Status change that needs text. `target` 'Solved' requires a resolution note and accepts up to
 * 3 "after" photos; 'Pending' (from In Progress) requires a note. Nothing is applied locally:
 * the parent reloads on `onDone`, so a failure leaves the issue exactly as it was.
 */
export default function StatusChangeModal({ issue, target, onClose, onDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const solved = target === 'Solved';
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]); // { file, preview }
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const photosRef = useRef(photos);

  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const addFiles = async (e) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    setError('');
    const next = [...photos];
    for (const original of picked) {
      if (next.length >= MAX_PHOTOS) { setError(t('proof.maxPhotos')); break; }
      const file = await compressImage(original);
      const check = validateFile(file);
      if (!check.valid || check.fileType !== 'image') {
        setError(check.valid ? t('proof.imagesOnly') : check.error);
        continue;
      }
      next.push({ file, preview: URL.createObjectURL(file) });
    }
    setPhotos(next);
  };

  const removePhoto = (index) => {
    URL.revokeObjectURL(photos[index].preview);
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const submit = async (e) => {
    e.preventDefault();
    const note = text.trim();
    if (!note) { setError(t(solved ? 'proof.noteRequired' : 'proof.pendingNoteRequired')); return; }
    setBusy(true);
    setError('');
    try {
      const id = issue._id;
      if (solved && photos.length) {
        const form = new FormData();
        form.append('status', 'Solved');
        form.append('resolutionNote', note);
        photos.forEach((p) => form.append('media', p.file));
        await api.put(`/issues/${id}/status`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.put(`/issues/${id}/status`, solved ? { status: 'Solved', resolutionNote: note } : { status: 'Pending', note });
      }
      toast.success(t(solved ? 'proof.solvedToast' : 'proof.pendingToast'));
      onDone();
    } catch (err) {
      const message = errorMessage(err, t('proof.failed'));
      setError(message);
      toast.error(message);
      setBusy(false);
    }
  };

  return (
    <Modal title={t(solved ? 'proof.title' : 'proof.pendingTitle')} onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-on-surface-variant">{t(solved ? 'proof.sub' : 'proof.pendingSub')}</p>
        <div>
          <label htmlFor="proof-note" className="form-label-brand">{t(solved ? 'proof.note' : 'proof.pendingNote')}</label>
          <textarea
            id="proof-note"
            rows={4}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="form-input-brand resize-none"
            disabled={busy}
          />
        </div>
        {solved && (
          <div>
            <p className="form-label-brand">{t('proof.photos')}</p>
            <p className="mb-2 text-xs text-on-surface-variant">{t('proof.photosHint')}</p>
            <div className="flex flex-wrap gap-2">
              {photos.map((p, i) => (
                <div key={p.preview} className="relative h-20 w-20 overflow-hidden rounded-xl border border-outline-variant">
                  <img src={p.preview} alt={t('proof.photoAlt', 'After photo {n}', { n: i + 1 })} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    disabled={busy}
                    aria-label={t('proof.remove')}
                    className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '14px' }} aria-hidden="true">close</span>
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-outline-variant text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low">
                  <span className="material-symbols-outlined" aria-hidden="true">add_a_photo</span>
                  {t('proof.add')}
                  <input type="file" accept="image/jpeg,image/png" multiple className="sr-only" onChange={addFiles} disabled={busy} data-testid="proof-photo-input" />
                </label>
              )}
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="flex items-start gap-1 rounded-xl bg-danger-container px-3 py-2 text-sm font-semibold text-on-danger-container">
            <span className="material-symbols-outlined icon-fill shrink-0" style={{ fontSize: '18px' }} aria-hidden="true">error</span>
            <span className="min-w-0 break-words">{error}</span>
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">{t('common.cancel')}</button>
          <button type="submit" disabled={busy} className="btn-cta">{busy ? t('common.saving') : t(solved ? 'proof.submit' : 'proof.pendingSubmit')}</button>
        </div>
      </form>
    </Modal>
  );
}
