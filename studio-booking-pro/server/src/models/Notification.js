const { Schema, model } = require('mongoose');

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['booking_created', 'booking_cancelled', 'reminder'], required: true },
  message: { type: String, required: true },
  booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
  read: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
module.exports = model('Notification', notificationSchema);
