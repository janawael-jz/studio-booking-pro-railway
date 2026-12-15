const { ZodError } = require('zod');
const mongoose = require('mongoose');
const config = require('../config');

const notFound = (req, res) => res.status(404).json({ error: 'Route not found' });

// Centralized error handler: every error leaves the API in the same JSON shape { error, details? }
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500, message = err.message, details = err.details;
  if (err instanceof ZodError) { status = 400; message = 'Invalid input'; details = err.issues; }
  else if (err instanceof mongoose.Error.ValidationError) { status = 400; message = Object.values(err.errors)[0].message; }
  else if (err instanceof mongoose.Error.CastError) { status = 400; message = 'Invalid id or value'; }
  else if (err.code === 11000) { status = 409; message = 'That value already exists'; }
  else if (err.name === 'MulterError') { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : err.message; }
  else if (err.type === 'entity.parse.failed') { status = 400; message = 'Malformed JSON'; }
  if (status >= 500) { console.error(err); if (config.isProd) message = 'Server error'; }
  res.status(status).json({ error: message, ...(details ? { details } : {}) });
};
module.exports = { notFound, errorHandler };
