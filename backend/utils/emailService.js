/**
 * Email Service
 *
 * Transactional email via Nodemailer. Sending never blocks or fails an HTTP
 * request: use queueEmail / queueBulkEmails / queueTemplatedEmail from request handlers.
 * Set DISABLE_EMAIL=true (or NODE_ENV=test) to skip SMTP entirely.
 */

import nodemailer from 'nodemailer';

let transporter;

/**
 * True when no email must ever leave the process (tests, local development).
 */
export const isEmailDisabled = () =>
  process.env.DISABLE_EMAIL === 'true' || process.env.NODE_ENV === 'test';

const initializeTransporter = () => {
  if (!transporter) {
    const port = parseInt(process.env.EMAIL_PORT, 10) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port,
      secure: port === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  return transporter;
};

/**
 * Escape a value for safe interpolation into HTML.
 */
export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Build an email body. Every piece of text is escaped here, so callers pass raw values.
 * @param {{heading: string, intro?: string, fields?: Array<[string, any]>, quote?: string, footer?: string}} parts
 */
export const buildEmailHtml = ({ heading, intro, fields = [], quote, footer }) => {
  const rows = fields
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`)
    .join('');

  return `
    <h2>${escapeHtml(heading)}</h2>
    ${intro ? `<p>${escapeHtml(intro)}</p>` : ''}
    ${rows}
    ${quote ? `<blockquote style="white-space:pre-wrap">${escapeHtml(quote)}</blockquote>` : ''}
    ${footer ? `<p>${escapeHtml(footer)}</p>` : ''}
  `;
};

/**
 * Send a notification email. Resolves with a result object and never throws.
 */
export const sendNotificationEmail = async (toEmail, subject, htmlBody) => {
  if (isEmailDisabled()) {
    return { success: false, skipped: true };
  }

  if (!process.env.EMAIL_HOST) {
    return { success: false, skipped: true, error: 'Email is not configured' };
  }

  try {
    const info = await initializeTransporter().sendMail({
      from: process.env.EMAIL_FROM || '"TUBWIRE System" <noreply@tubwire.rw>',
      to: toEmail,
      subject,
      html: htmlBody,
    });
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error(`Email send error (${toEmail}):`, error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Fire-and-forget: queue an email without awaiting SMTP.
 */
export const queueEmail = (toEmail, subject, htmlBody) => {
  if (!toEmail) return;
  sendNotificationEmail(toEmail, subject, htmlBody).catch((err) =>
    console.error('Queued email failed:', err.message)
  );
};

/**
 * Send the same email to many recipients concurrently.
 */
export const sendBulkNotifications = async (recipients, subject, htmlBody) => {
  const settled = await Promise.allSettled(
    recipients.map((recipient) => sendNotificationEmail(recipient, subject, htmlBody))
  );
  return settled.map((result, i) => ({
    recipient: recipients[i],
    ...(result.status === 'fulfilled' ? result.value : { success: false, error: String(result.reason) }),
  }));
};

/**
 * Fire-and-forget bulk send.
 */
export const queueBulkEmails = (recipients, subject, htmlBody) => {
  const list = recipients.filter(Boolean);
  if (list.length === 0) return;
  sendBulkNotifications(list, subject, htmlBody).catch((err) =>
    console.error('Queued bulk email failed:', err.message)
  );
};

// ---------------------------------------------------------------------------
// Bilingual templates (en / rw)
// ---------------------------------------------------------------------------

export const EMAIL_LANGUAGES = ['en', 'rw'];

export const normalizeLanguage = (lang) => (EMAIL_LANGUAGES.includes(lang) ? lang : 'en');

const LABELS = {
  en: {
    trackingId: 'Tracking ID',
    category: 'Category',
    description: 'Description',
    status: 'Status',
    newStatus: 'New status',
    location: 'Location',
    role: 'Role',
    jurisdiction: 'Jurisdiction',
    addedBy: 'Created by',
    signIn: 'Sign in at',
  },
  rw: {
    trackingId: 'Nimero ikurikirana',
    category: 'Icyiciro',
    description: 'Ibisobanuro',
    status: 'Imimerere',
    newStatus: 'Imimerere mishya',
    location: 'Aho biherereye',
    role: 'Inshingano',
    jurisdiction: 'Aho ayobora',
    addedBy: 'Yashyizweho na',
    signIn: 'Injira kuri',
  },
};

const VALUE_NAMES = {
  rw: {
    status: {
      Pending: 'Itegereje',
      'In Progress': 'Biri gukorwaho',
      'Reported to Higher Level': 'Byagejejwe ku rwego rwisumbuye',
      Solved: 'Byakemutse',
      Archived: 'Byabitswe',
    },
    category: {
      Water: 'Amazi',
      Road: 'Imihanda',
      Electricity: 'Amashanyarazi',
      Security: 'Umutekano',
      'Social Welfare': 'Imibereho myiza',
    },
    role: {
      Citizen: 'Umuturage',
      Admin: 'Umuyobozi wa sisitemu',
      'Country Leader': "Umuyobozi w'Igihugu",
      'Province Leader': "Umuyobozi w'Intara",
      'District Leader': "Umuyobozi w'Akarere",
      'Sector Leader': "Umuyobozi w'Umurenge",
      'Cell Leader': "Umuyobozi w'Akagari",
    },
    level: {
      Province: 'Intara',
      District: 'Akarere',
      Sector: 'Umurenge',
      Cell: 'Akagari',
      Village: 'Umudugudu',
    },
  },
};

const localize = (lang, kind, value) => VALUE_NAMES[lang]?.[kind]?.[value] ?? value;

const baseUrl = () => process.env.APP_BASE_URL || '';

/**
 * Each template returns { subject, heading, intro, fields, quote, footer } (raw text:
 * buildEmailHtml escapes everything). Params are raw values from the caller.
 */
const TEMPLATES = {
  newIssueAssigned: {
    en: (p) => ({
      subject: `New issue in ${p.locationName}: ${p.trackingId}`,
      heading: `New issue: ${p.title}`,
      intro: `A new issue has been reported in your jurisdiction (${p.locationName}).`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.category, p.category],
        [LABELS.en.description, p.description],
      ],
      footer: 'Please review and take appropriate action.',
    }),
    rw: (p) => ({
      subject: `Ikibazo gishya muri ${p.locationName}: ${p.trackingId}`,
      heading: `Ikibazo gishya: ${p.title}`,
      intro: `Ikibazo gishya cyatanzwe mu cyerekezo uyobora (${p.locationName}).`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.category, localize('rw', 'category', p.category)],
        [LABELS.rw.description, p.description],
      ],
      footer: 'Nyamuneka subiramo ikibazo ufate ingamba zikwiye.',
    }),
  },

  statusChanged: {
    en: (p) => ({
      subject: 'Status Update on Your Reported Issue',
      heading: `Status update: ${p.title}`,
      intro: `The status of your issue was updated by ${p.actorName} (${p.actorRole}).`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.newStatus, p.status],
      ],
      quote: p.note,
      footer: 'Thank you for reporting this issue.',
    }),
    rw: (p) => ({
      subject: 'Amakuru mashya ku kibazo watanze',
      heading: `Amakuru mashya: ${p.title}`,
      intro: `Imimerere y'ikibazo cyawe yahinduwe na ${p.actorName} (${localize('rw', 'role', p.actorRole)}).`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.newStatus, localize('rw', 'status', p.status)],
      ],
      quote: p.note,
      footer: 'Murakoze gutanga iki kibazo.',
    }),
  },

  issueSolved: {
    en: (p) => ({
      subject: 'Your Reported Issue Was Marked as Solved',
      heading: `Resolved: ${p.title}`,
      intro: `${p.actorName} (${p.actorRole}) marked your issue as solved.`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.newStatus, 'Solved'],
      ],
      quote: p.resolutionNote,
      footer: 'Please confirm the fix, or re-escalate it if the problem remains.',
    }),
    rw: (p) => ({
      subject: 'Ikibazo watanze cyagaragajwe ko cyakemutse',
      heading: `Cyakemutse: ${p.title}`,
      intro: `${p.actorName} (${localize('rw', 'role', p.actorRole)}) yagaragaje ko ikibazo cyawe cyakemutse.`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.newStatus, localize('rw', 'status', 'Solved')],
      ],
      quote: p.resolutionNote,
      footer:
        "Nyamuneka emeza ko cyakemutse, cyangwa se ugisubize ku rwego rwisumbuye niba ikibazo gihari.",
    }),
  },

  newComment: {
    en: (p) => ({
      subject: `New comment on ${p.trackingId}`,
      heading: p.fromCitizen ? `New comment: ${p.title}` : `Update on issue: ${p.title}`,
      intro: p.fromCitizen
        ? `${p.authorName} added a comment.`
        : `A new note has been added by ${p.authorName} (${p.authorRole}).`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.status, p.status],
      ],
      quote: p.comment,
      footer: p.fromCitizen ? undefined : 'View your issue for more details.',
    }),
    rw: (p) => ({
      subject: `Igitekerezo gishya kuri ${p.trackingId}`,
      heading: p.fromCitizen ? `Igitekerezo gishya: ${p.title}` : `Amakuru mashya ku kibazo: ${p.title}`,
      intro: p.fromCitizen
        ? `${p.authorName} yongeyeho igitekerezo.`
        : `Inyandiko nshya yongewe na ${p.authorName} (${localize('rw', 'role', p.authorRole)}).`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.status, localize('rw', 'status', p.status)],
      ],
      quote: p.comment,
      footer: p.fromCitizen ? undefined : 'Reba ikibazo cyawe kugira ngo umenye byinshi.',
    }),
  },

  issueEscalated: {
    en: (p) => ({
      subject: 'Issue Escalated to Your Jurisdiction',
      heading: `Escalated issue: ${p.title}`,
      intro: `${
        p.byCitizen
          ? 'The citizen rejected the solution and re-escalated this issue to your jurisdiction'
          : `${p.actorName} (${p.actorRole}) escalated this issue to your jurisdiction`
      } (${p.locationName}).`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.category, p.category],
        [LABELS.en.description, p.description],
      ],
      quote: p.reason,
      footer: 'Please review and take appropriate action.',
    }),
    rw: (p) => ({
      subject: "Ikibazo cyagejejwe mu cyerekezo uyobora",
      heading: `Ikibazo cyagejejwe ku rwego rwisumbuye: ${p.title}`,
      intro: `${
        p.byCitizen
          ? "Umuturage ntiyemeye igisubizo maze agishyikiriza urwego ukuriye"
          : `${p.actorName} (${localize('rw', 'role', p.actorRole)}) yagejeje iki kibazo ku rwego ukuriye`
      } (${p.locationName}).`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.category, localize('rw', 'category', p.category)],
        [LABELS.rw.description, p.description],
      ],
      quote: p.reason,
      footer: 'Nyamuneka subiramo ikibazo ufate ingamba zikwiye.',
    }),
  },

  issueDelegated: {
    en: (p) => ({
      subject: `Issue assigned to you: ${p.trackingId}`,
      heading: `Assigned to you: ${p.title}`,
      intro: `${p.assignerName} (${p.assignerRole}) assigned this issue to you.`,
      fields: [
        [LABELS.en.trackingId, p.trackingId],
        [LABELS.en.category, p.category],
        [LABELS.en.location, p.locationName],
      ],
      footer: 'Please review and take appropriate action.',
    }),
    rw: (p) => ({
      subject: `Ikibazo wahawe: ${p.trackingId}`,
      heading: `Wahawe ikibazo: ${p.title}`,
      intro: `${p.assignerName} (${localize('rw', 'role', p.assignerRole)}) yaguhaye iki kibazo.`,
      fields: [
        [LABELS.rw.trackingId, p.trackingId],
        [LABELS.rw.category, localize('rw', 'category', p.category)],
        [LABELS.rw.location, p.locationName],
      ],
      footer: 'Nyamuneka subiramo ikibazo ufate ingamba zikwiye.',
    }),
  },

  // Never includes a password.
  leaderWelcome: {
    en: (p) => ({
      subject: 'Welcome to TUBWIRE',
      heading: `Welcome, ${p.fullName}`,
      intro: `An account has been created for you as ${p.role}${
        p.jurisdictionName ? ` for ${p.jurisdictionName}` : ''
      }.`,
      fields: [
        [LABELS.en.role, p.role],
        [LABELS.en.jurisdiction, p.jurisdictionName ? `${p.jurisdictionLevel} ${p.jurisdictionName}` : 'Nationwide'],
        [LABELS.en.addedBy, p.createdBy],
        [LABELS.en.signIn, baseUrl()],
      ],
      footer: 'Your password was shared with you separately. Please change it after your first sign-in.',
    }),
    rw: (p) => ({
      subject: 'Murakaza neza kuri TUBWIRE',
      heading: `Murakaza neza, ${p.fullName}`,
      intro: `Wafunguriwe konti nka ${localize('rw', 'role', p.role)}${
        p.jurisdictionName ? ` wa ${p.jurisdictionName}` : ''
      }.`,
      fields: [
        [LABELS.rw.role, localize('rw', 'role', p.role)],
        [
          LABELS.rw.jurisdiction,
          p.jurisdictionName ? `${localize('rw', 'level', p.jurisdictionLevel)} ${p.jurisdictionName}` : "Igihugu cyose",
        ],
        [LABELS.rw.addedBy, p.createdBy],
        [LABELS.rw.signIn, baseUrl()],
      ],
      footer:
        'Ijambo ry\'ibanga wararihawe ukwaryo. Nyamuneka riryohindure nyuma yo kwinjira bwa mbere.',
    }),
  },
};

export const EMAIL_TEMPLATE_KEYS = Object.keys(TEMPLATES);

/**
 * Render a template for a language (falls back to English).
 * Returns { subject, html }; html is fully escaped.
 */
export const renderEmailTemplate = (key, lang, params = {}) => {
  const template = TEMPLATES[key];
  if (!template) throw new Error(`Unknown email template: ${key}`);

  const { subject, ...parts } = template[normalizeLanguage(lang)](params);
  return { subject, html: buildEmailHtml(parts) };
};

/**
 * Fire-and-forget: render a template in the recipient's language and queue it.
 */
export const queueTemplatedEmail = (toEmail, key, lang, params) => {
  if (!toEmail) return;
  try {
    const { subject, html } = renderEmailTemplate(key, lang, params);
    queueEmail(toEmail, subject, html);
  } catch (err) {
    console.error('Queued templated email failed:', err.message);
  }
};
