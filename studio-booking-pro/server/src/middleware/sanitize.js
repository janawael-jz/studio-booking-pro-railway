const xss = require('xss');
const mongoSanitize = require('express-mongo-sanitize');

// XSS: strip any HTML tags from every string the client sends (passwords are left untouched).
const cleanOpts = { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ['script', 'style'] };
function clean(value, key) {
  if (typeof value === 'string') return key && /password/i.test(key) ? value : xss(value, cleanOpts).trim();
  if (Array.isArray(value)) return value.map(v => clean(v));
  if (value && typeof value === 'object') { for (const k of Object.keys(value)) value[k] = clean(value[k], k); }
  return value;
}
const xssSanitize = (req, res, next) => { if (req.body) clean(req.body); next(); };

// NoSQL injection: removes keys that start with "$" or contain "." (e.g. {"email": {"$gt": ""}})
const noSqlSanitize = mongoSanitize({ replaceWith: '_' });

module.exports = { xssSanitize, noSqlSanitize };
