const { Schema, model } = require('mongoose');

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'staff', 'user'], default: 'user', index: true },
  active: { type: Boolean, default: true },
}, { timestamps: true });

userSchema.methods.toSafe = function () {
  return { id: this._id, name: this.name, email: this.email, role: this.role, active: this.active };
};
module.exports = model('User', userSchema);
