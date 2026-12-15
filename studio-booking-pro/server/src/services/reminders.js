// BACKGROUND JOB: every 5 minutes, remind users about bookings starting within the next 24 hours
// (in-app notification over WebSocket + email). Each booking is reminded only once.
const cron = require('node-cron');
const { Booking } = require('../models');
const { notify } = require('./notify');
const { sendMail } = require('./mailer');
const { dateStr, addDays, startOf } = require('../utils');

async function runReminders(now = new Date()) {
  const candidates = await Booking.find({
    status: 'confirmed', reminderSent: false, date: { $in: [dateStr(now), addDays(1, now)] },
  }).populate('user', 'name email').populate('studio', 'name');

  let sent = 0;
  for (const b of candidates) {
    const diff = startOf(b.date, b.hour) - now;
    if (diff <= 0 || diff > 24 * 3600 * 1000) continue;
    const msg = `Reminder: ${b.studio.name} on ${b.date} at ${String(b.hour).padStart(2, '0')}:00`;
    await notify([b.user._id], { type: 'reminder', message: msg, booking: b._id });
    await sendMail({ to: b.user.email, subject: 'Booking reminder', text: `Hi ${b.user.name},\n\n${msg}.\n\nSee you there!` });
    b.reminderSent = true; await b.save();
    sent++;
  }
  return sent;
}

let task = null;
const start = () => { task = cron.schedule('*/5 * * * *', () => runReminders().catch(e => console.error('reminder job failed', e))); return task; };
const stop = () => task && task.stop();

module.exports = { runReminders, start, stop };
