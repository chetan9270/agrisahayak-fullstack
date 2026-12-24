const twilio = require('twilio');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

let client;
function verifyService() {
  if (!client) client = twilio(config.twilio.accountSid, config.twilio.authToken, { timeout: 10000 });
  return client.verify.v2.services(config.twilio.verifyServiceSid);
}

function unavailable(error) {
  // Log only Twilio's numeric codes; messages can contain the phone number.
  logger.error('twilio request failed', { twilioStatus: error.status, twilioCode: error.code });
  return new AppError(503, 'Verification service is unavailable. Try again later.');
}

async function sendOtp(mobile) {
  try {
    await verifyService().verifications.create({ to: mobile, channel: 'sms' });
  } catch (error) {
    throw unavailable(error);
  }
}

async function checkOtp(mobile, code) {
  try {
    const result = await verifyService().verificationChecks.create({ to: mobile, code });
    return result.status === 'approved';
  } catch (error) {
    // 404: no pending verification (expired, used, or never sent)
    if (error.status === 404) return false;
    throw unavailable(error);
  }
}

module.exports = { sendOtp, checkOtp };
