// Small shared helpers
const pad = n => String(n).padStart(2, '0');
// Local (server timezone) date as YYYY-MM-DD. Set TZ=Africa/Cairo so "today" matches the users.
const dateStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return dateStr(d); };
const isValidDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00'));
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const startOf = (date, hour) => new Date(`${date}T${pad(hour)}:00:00`);

class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

// Builds the standard paginated response
const paginate = (data, total, page, limit) => ({ data, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });

module.exports = { dateStr, addDays, isValidDate, escapeRegex, startOf, ApiError, paginate };
