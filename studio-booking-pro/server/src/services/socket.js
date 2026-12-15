// Real-time layer (WebSockets via Socket.IO). All emit helpers are safe no-ops when sockets are not started (e.g. in tests).
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { User } = require('../models');

let io = null;

function init(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.clientOrigins, credentials: true } });

  // Only logged-in users may connect (same JWT as the REST API)
  io.use(async (socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth && socket.handshake.auth.token, config.jwtAccessSecret);
      const user = await User.findById(payload.sub);
      if (!user || !user.active) return next(new Error('unauthorized'));
      socket.data.user = { id: String(user._id), role: user.role };
      next();
    } catch (e) { next(new Error('unauthorized')); }
  });

  io.on('connection', socket => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'admin' || role === 'staff') socket.join('role:staff');
    // Clients watching a studio page get live "slot taken / freed" updates
    socket.on('studio:watch', studioId => { if (/^[a-f0-9]{24}$/.test(String(studioId))) socket.join(`studio:${studioId}`); });
    socket.on('studio:unwatch', studioId => socket.leave(`studio:${studioId}`));
  });
  return io;
}

const emitToUser = (userId, event, payload) => io && io.to(`user:${userId}`).emit(event, payload);
const emitToStudio = (studioId, event, payload) => io && io.to(`studio:${studioId}`).emit(event, payload);
const close = () => io && io.close();

module.exports = { init, emitToUser, emitToStudio, close };
