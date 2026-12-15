require('express-async-errors');            // lets async route handlers throw errors into the central error handler
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const mongoose = require('mongoose');
const config = require('./config');
const { xssSanitize, noSqlSanitize } = require('./middleware/sanitize');
const { notFound, errorHandler } = require('./middleware/error');
const { UPLOAD_DIR } = require('./services/storage');
const openapi = require('./openapi');

const app = express();
app.set('trust proxy', 1);                  // behind Render's HTTPS proxy
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'], connectSrc: ["'self'", 'ws:', 'wss:'],
    upgradeInsecureRequests: config.isProd ? [] : null,
  } },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// Strict CORS: only origins listed in CLIENT_ORIGINS get cross-origin access (same-origin needs no CORS)
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || config.clientOrigins.includes(origin)),
  credentials: true,
}));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: config.rateLimit.global, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' } }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(noSqlSanitize);
app.use(xssSanitize);

// Health check (used by Render and the CI pipeline)
app.get('/api/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'connected' : 'disconnected', uptime: Math.round(process.uptime()) });
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.get('/api/openapi.json', (req, res) => res.json(openapi));

// Versioned API
const v1 = express.Router();
v1.use('/auth', require('./routes/auth'));
v1.use('/studios', require('./routes/studios'));
v1.use('/bookings', require('./routes/bookings'));
v1.use('/notifications', require('./routes/notifications'));
v1.use('/admin', require('./routes/admin'));
v1.use('/', require('./routes/catalog'));
v1.use('/', require('./routes/reviews'));
app.use('/api/v1', v1);
app.use('/api', notFound);

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// Serve the built React app (single deployment: one HTTPS URL for frontend + backend)
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);
module.exports = app;
