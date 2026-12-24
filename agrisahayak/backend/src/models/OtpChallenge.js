const mongoose = require('mongoose');

// Tracks send and retry limits per number. The OTP itself is held only by Twilio.
const schema = new mongoose.Schema({
  mobile: { type: String, required: true, unique: true },
  sendCount: { type: Number, default: 0 },
  windowStartedAt: { type: Date, default: () => new Date() },
  lastSentAt: { type: Date, default: new Date(0) },
  attempts: { type: Number, default: 0 },
  active: { type: Boolean, default: false },
  codeExpiresAt: { type: Date, default: new Date(0) },
  purgeAt: { type: Date, index: { expires: 0 } },
});

module.exports = mongoose.model('OtpChallenge', schema);
