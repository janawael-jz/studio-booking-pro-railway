const { Schema, model } = require('mongoose');

const bookingSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  studio: { type: Schema.Types.ObjectId, ref: 'Studio', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },   // YYYY-MM-DD
  hour: { type: Number, required: true, min: 0, max: 23 },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  price: { type: Number, required: true, min: 0 },
  cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reminderSent: { type: Boolean, default: false },
  // Double-booking guard enforced by MongoDB itself: a UNIQUE index on slotKey.
  // Confirmed bookings use "studio|date|hour"; cancelled ones get a different key so the slot can be rebooked.
  slotKey: { type: String, required: true, unique: true },
}, { timestamps: true });

bookingSchema.statics.activeKey = (studio, date, hour) => `${studio}|${date}|${hour}`;
bookingSchema.methods.cancelledKey = function () { return `${this.slotKey}|cancelled|${this._id}`; };

// Frequently queried columns
bookingSchema.index({ user: 1, date: -1 });
bookingSchema.index({ studio: 1, date: 1, status: 1 });
bookingSchema.index({ status: 1, date: 1 });
module.exports = model('Booking', bookingSchema);
