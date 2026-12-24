import { useLanguage } from '../../context/LanguageContext';

/** Action timeline: system, resolution and escalation entries stand out from comments. */
export default function LeaderTimeline({ notes }) {
  const { t, lang } = useLanguage();
  if (!notes.length) return <p className="py-4 text-center text-sm text-on-surface-variant">{t('ldr.noActivity')}</p>;

  return (
    <ol className="space-y-3">
      {notes.map((note, i) => {
        const stamp = note.timestamp || note.createdAt;
        const when = stamp ? new Date(stamp).toLocaleString(lang === 'rw' ? 'rw-RW' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';
        const text = note.textNote || note.content || '';
        const kind = note.kind || 'comment';
        const who = `${note.authorName ?? ''}${note.authorRole ? ` · ${note.authorRole}` : ''}`;
        const key = note._id ?? i;

        if (kind === 'system') {
          return (
            <li key={key} className="flex justify-center">
              <p className="max-w-full break-words rounded-full bg-surface-container-high px-3 py-1 text-center text-xs text-on-surface-variant">
                {text} <span className="opacity-70">· {when}</span>
              </p>
            </li>
          );
        }
        if (kind === 'resolution' || kind === 'escalation') {
          const resolved = kind === 'resolution';
          return (
            <li key={key} className={`rounded-xl border-l-4 p-3 ${resolved ? 'border-emerald-600 bg-success-container/60' : 'border-amber-500 bg-warning-container'}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: '16px' }} aria-hidden="true">{resolved ? 'check_circle' : 'arrow_upward'}</span>
                <span className="min-w-0 break-words">{who}</span>
                {!resolved && note.reasonCode && (
                  <span className="rounded-full bg-white/70 px-2 py-0.5">{t(`esc.reason.${note.reasonCode}`, note.reasonCode)}</span>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-on-surface">{text}</p>
              <p className="mt-1 text-[11px] opacity-70">{when}</p>
            </li>
          );
        }
        const citizen = note.authorRole === 'Citizen';
        return (
          <li key={key} className={`flex ${citizen ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[90%] rounded-2xl px-3 py-2 ${citizen ? 'rounded-tl-sm bg-surface-container-high text-on-surface' : 'rounded-tr-sm bg-navy text-white'}`}>
              <p className="break-words text-xs font-bold opacity-90">{who}</p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{text}</p>
              <p className="mt-1 text-right text-[10px] opacity-70">{when}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
