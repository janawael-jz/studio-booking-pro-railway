const { Notification } = require('../models');
const socket = require('./socket');

// Saves a notification for each user AND pushes it live over WebSocket.
async function notify(userIds, { type, message, booking }) {
  const unique = [...new Set(userIds.map(String))];
  const docs = await Notification.insertMany(unique.map(user => ({ user, type, message, booking })));
  docs.forEach(d => socket.emitToUser(d.user, 'notification', { id: d._id, type: d.type, message: d.message, createdAt: d.createdAt }));
  return docs;
}
module.exports = { notify };
