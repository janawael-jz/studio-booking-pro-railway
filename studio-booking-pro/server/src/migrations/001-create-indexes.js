// Migration 001: create all collections and their indexes (unique keys, foreign-key lookups, TTL)
const models = require('../models');
exports.up = async () => { for (const m of Object.values(models)) { await m.createCollection().catch(() => {}); await m.syncIndexes(); } };
