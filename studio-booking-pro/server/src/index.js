const http = require('http');
const config = require('./config');
const { connect } = require('./db');
const { migrate } = require('./migrate');
const { seed } = require('./seed');
const app = require('./app');
const socket = require('./services/socket');
const reminders = require('./services/reminders');

async function main() {
  await connect();
  await migrate();                                   // run pending database migrations
  if (config.seedOnStart) await seed();              // demo data on an empty database
  const server = http.createServer(app);
  socket.init(server);                               // WebSockets
  reminders.start();                                 // background job (cron)
  server.listen(config.port, () => console.log(`Server running on port ${config.port} (${config.env})`));

  const shutdown = () => { reminders.stop(); socket.close(); server.close(() => process.exit(0)); };
  process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
}
main().catch(e => { console.error('Failed to start:', e); process.exit(1); });
