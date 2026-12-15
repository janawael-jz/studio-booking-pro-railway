const nodemailer = require('nodemailer');

// Sends real email when SMTP_* variables are set; otherwise just logs it (so the app works with zero setup).
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined })
  : nodemailer.createTransport({ jsonTransport: true });

async function sendMail({ to, subject, text }) {
  const info = await transport.sendMail({ from: process.env.MAIL_FROM || 'no-reply@studio.local', to, subject, text });
  if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'test') console.log(`[mail:simulated] to=${to} subject="${subject}"`);
  return info;
}
module.exports = { sendMail };
