const { Schema, model } = require('mongoose');
// Studios <-> Amenities is many-to-many (Studio.amenities holds Amenity ids)
module.exports = model('Amenity', new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
}, { timestamps: true }));
