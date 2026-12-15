const { Schema, model } = require('mongoose');

const studioSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  description: { type: String, trim: true, maxlength: 600, default: '' },
  pricePerHour: { type: Number, required: true, min: 0 },
  imageUrl: { type: String, default: '' },
  amenities: [{ type: Schema.Types.ObjectId, ref: 'Amenity' }],          // many-to-many
  managers: [{ type: Schema.Types.ObjectId, ref: 'User' }],              // staff in charge (many-to-many)
  active: { type: Boolean, default: true, index: true },
  ratingAvg: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = model('Studio', studioSchema);
