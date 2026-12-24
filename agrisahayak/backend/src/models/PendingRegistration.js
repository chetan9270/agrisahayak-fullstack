const mongoose = require('mongoose');

// Unverified sign-ups live here, not in User, so they can never access protected APIs.
const schema = new mongoose.Schema({
  registrationId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  mobile: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

module.exports = mongoose.model('PendingRegistration', schema);
