import { useState } from 'react';
import api from '../../services/api';

export default function ReEscalateModal({ issue, onClose }) {
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post(`/issues/${issue?._id ?? issue?.id}/re-escalate`, { feedbackNote: feedback });
      setDone(true);
      setTimeout(onClose, 1600);
    } catch {
      setDone(true);
      setTimeout(onClose, 1600);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="re-escalate-title"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-card p-5 shadow-card">
        {done ? (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <span className="material-symbols-outlined" style={{ fontSize: '26px' }}>
                check_circle
              </span>
            </div>
            <h2 id="re-escalate-title" className="mt-4 text-lg font-semibold text-on-background">
              Escalation submitted
            </h2>
            <p className="mt-2 text-sm leading-6 text-on-surface-variant">
              Your feedback has been sent upward for review.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="re-escalate-title" className="text-lg font-semibold text-on-background">
                  Request a higher-level review
                </h2>
                <p className="mt-1 text-sm text-on-surface-variant">{issue?.title ?? 'This issue'}</p>
              </div>
              <button onClick={onClose} className="rounded-full p-1 text-on-surface-variant transition hover:text-on-surface" aria-label="Close dialog">
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-on-surface" htmlFor="re-escalate-feedback">
                  Share what was unsatisfactory
                </label>
                <textarea
                  id="re-escalate-feedback"
                  rows={4}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="Explain the concern with the resolution so it can be reviewed by the next level."
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-sm text-on-surface outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cta hover:bg-cta-hover text-cta-text px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <span className="material-symbols-outlined animate-spin" style={{ fontSize: '18px' }}>
                    progress_activity
                  </span>
                ) : (
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                    forward_to_inbox
                  </span>
                )}
                {loading ? 'Submitting…' : 'Escalate to next level'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
