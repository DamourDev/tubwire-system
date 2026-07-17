/**
 * Email Service
 * 
 * Transaction email dispatcher using Nodemailer
 */

import nodemailer from 'nodemailer';

let transporter;

const initializeTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: parseInt(process.env.EMAIL_PORT),
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }
  return transporter;
};

/**
 * Send notification email
 */
export const sendNotificationEmail = async (toEmail, subject, htmlBody) => {
  try {
    const transporter = initializeTransporter();

    const mailOptions = {
      from: '"TUBWIRE System" <noreply@tubwire.rw>',
      to: toEmail,
      subject: subject,
      html: htmlBody
    };

    const info = await transporter.sendMail(mailOptions);
    
    console.log(`✉️  Email sent to ${toEmail}: ${info.messageId}`);
    
    return {
      success: true,
      messageId: info.messageId
    };

  } catch (error) {
    console.error('Email send error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Send bulk notification emails
 */
export const sendBulkNotifications = async (recipients, subject, htmlBody) => {
  const results = [];

  for (const recipient of recipients) {
    const result = await sendNotificationEmail(recipient, subject, htmlBody);
    results.push({
      recipient,
      ...result
    });
  }

  return results;
};
