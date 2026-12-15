const { Schema, model } = require('mongoose');
// One category has many studios (one-to-many)
module.exports = model('Category', new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
}, { timestamps: true }));
