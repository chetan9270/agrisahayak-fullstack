const router = require('express').Router();
const auth = require('../controllers/authController');
const v = require('../middleware/validator');
const { authenticate } = require('../middleware/auth');
const { otpRequestLimiter, otpVerifyLimiter } = require('../middleware/rateLimiters');

router.post('/register', otpRequestLimiter, v.register, v.validate, auth.register);
router.post('/otp/request', otpRequestLimiter, v.requestOtp, v.validate, auth.requestOtp);
router.post('/otp/verify', otpVerifyLimiter, v.verifyOtp, v.validate, auth.verifyOtp);
router.get('/me', authenticate, auth.me);
router.post('/logout', authenticate, auth.logout);

module.exports = router;
