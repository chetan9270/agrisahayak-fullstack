const { randomUUID } = require('crypto');
const User = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const AppError = require('../utils/AppError');
const otpService = require('./otpService');
const { signToken } = require('./tokenService');

const PENDING_TTL_MS = 30 * 60 * 1000;

// Behaves identically for new and existing accounts.
async function register({ name, email, mobile }) {
  await otpService.requestOtp(mobile);
  const registrationId = randomUUID();
  await PendingRegistration.create({
    registrationId, name, email, mobile,
    expiresAt: new Date(Date.now() + PENDING_TTL_MS),
  });
  return { registrationId };
}

async function verify({ mobile, code, registrationId }) {
  await otpService.verifyOtp(mobile, code);

  // The caller has proved ownership of the number from here on.
  let user = await User.findOne({ mobile });
  let created = false;

  if (!user) {
    // registrationId ties the account to the details this caller submitted,
    // so someone else's sign-up attempt for the number cannot be applied.
    const pending = registrationId
      && await PendingRegistration.findOne({ registrationId, mobile, expiresAt: { $gt: new Date() } });
    if (!pending) throw new AppError(400, 'Registration details are missing or expired. Please register.');
    try {
      user = await User.create({
        name: pending.name, email: pending.email, mobile, isMobileVerified: true,
      });
      created = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ mobile });
      if (!user) throw new AppError(409, 'Registration could not be completed with these details');
    }
  }

  await PendingRegistration.deleteMany({ mobile });
  return { token: signToken(user), user: user.toPublic(), created };
}

const logoutEverywhere = (userId) => User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });

module.exports = { register, verify, logoutEverywhere };
