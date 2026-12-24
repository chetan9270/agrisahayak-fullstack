const mongoose = require('mongoose');
const { ROLES } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, unique: true, match: /^\+[1-9]\d{7,14}$/ },
    role: { type: String, enum: ROLES, default: 'farmer' },
    isMobileVerified: { type: Boolean, default: false },
    // Mobile OTP never changes this. Email verification is not part of this phase.
    isEmailVerified: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    mobile: this.mobile,
    role: this.role,
    isMobileVerified: this.isMobileVerified,
    isEmailVerified: this.isEmailVerified,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
