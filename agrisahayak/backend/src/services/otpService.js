const OtpChallenge = require('../models/OtpChallenge');
const AppError = require('../utils/AppError');
const twilioService = require('./twilioService');

const COOLDOWN_MS = 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_SENDS = 5;
const MAX_ATTEMPTS = 5;

const invalidCode = () => new AppError(401, 'Invalid or expired verification code');

// Limits apply to every number, registered or not, so responses reveal nothing about accounts.
async function requestOtp(mobile) {
  const now = new Date();
  await OtpChallenge.updateOne(
    { mobile },
    { $setOnInsert: { mobile, windowStartedAt: now } },
    { upsert: true }
  ).catch((error) => {
    if (error.code !== 11000) throw error;
  });
  await OtpChallenge.updateOne(
    { mobile, windowStartedAt: { $lte: new Date(now - WINDOW_MS) } },
    { windowStartedAt: now, sendCount: 0 }
  );

  // Atomic claim of a send slot, safe under concurrent requests.
  const slot = await OtpChallenge.findOneAndUpdate(
    { mobile, sendCount: { $lt: MAX_SENDS }, lastSentAt: { $lte: new Date(now - COOLDOWN_MS) } },
    {
      $inc: { sendCount: 1 },
      $set: { lastSentAt: now, purgeAt: new Date(now.getTime() + 2 * WINDOW_MS) },
    },
    { returnDocument: 'after' }
  );
  if (!slot) throw new AppError(429, 'Please wait before requesting another code');

  await twilioService.sendOtp(mobile);
  await OtpChallenge.updateOne(
    { mobile },
    { active: true, attempts: 0, codeExpiresAt: new Date(Date.now() + CODE_TTL_MS) }
  );
}

async function verifyOtp(mobile, code) {
  const usable = { mobile, active: true, codeExpiresAt: { $gt: new Date() } };

  // Count the attempt before calling Twilio so parallel guesses cannot exceed the limit.
  const challenge = await OtpChallenge.findOneAndUpdate(
    { ...usable, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  );
  if (!challenge) {
    if (await OtpChallenge.exists({ ...usable, attempts: { $gte: MAX_ATTEMPTS } })) {
      throw new AppError(429, 'Too many incorrect attempts. Request a new code.');
    }
    throw invalidCode();
  }

  if (!(await twilioService.checkOtp(mobile, code))) throw invalidCode();

  // Only one request can consume an approved challenge (replay protection).
  const consumed = await OtpChallenge.findOneAndUpdate({ mobile, active: true }, { active: false });
  if (!consumed) throw invalidCode();
}

module.exports = { requestOtp, verifyOtp };
