// Migration 002: give older bookings the fields added later (reminderSent) so queries behave the same for all rows
exports.up = async (conn) => { await conn.collection('bookings').updateMany({ reminderSent: { $exists: false } }, { $set: { reminderSent: false } }); };
