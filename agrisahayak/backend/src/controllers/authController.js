const authService = require('../services/authService');
const otpService = require('../services/otpService');
const { sendSuccess } = require('../utils/response');

exports.register = async (req, res) => {
  const data = await authService.register(req.validated);
  sendSuccess(res, 202, 'If the number can receive messages, a verification code has been sent', data);
};

exports.requestOtp = async (req, res) => {
  await otpService.requestOtp(req.validated.mobile);
  sendSuccess(res, 202, 'If the number can receive messages, a verification code has been sent');
};

exports.verifyOtp = async (req, res) => {
  const { created, ...data } = await authService.verify(req.validated);
  sendSuccess(res, created ? 201 : 200, 'Verification successful', data);
};

exports.me = async (req, res) => {
  sendSuccess(res, 200, 'Current user', { user: req.user.toPublic() });
};

exports.logout = async (req, res) => {
  await authService.logoutEverywhere(req.user._id);
  sendSuccess(res, 200, 'Logged out on all devices');
};
