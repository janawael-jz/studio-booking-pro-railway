const { Schema, model } = require('mongoose');

// Refresh tokens are stored HASHED. "family" lets us revoke a whole chain if an old token is reused.
const refreshSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  family: { type: String, required: true, index: true },
  revoked: { type: Boolean, default: false },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

// TTL index: MongoDB automatically deletes expired tokens. (Flag exists only for Mongo-compatible servers that lack TTL support.)
if (!process.env.DISABLE_TTL_INDEX) refreshSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = model('RefreshToken', refreshSchema);
