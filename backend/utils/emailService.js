/**
 * Email Service
 *
 * Transactional email via Nodemailer. Sending never blocks or fails an HTTP
 * request: use queueEmail / queueBulkEmails from request handlers.
 */

import nodemailer from 'nodemailer';

let transporter;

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
