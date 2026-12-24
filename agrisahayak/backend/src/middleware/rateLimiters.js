const { rateLimit } = require('express-rate-limit');

// In-memory counters: use a shared store (e.g. Redis) when running several instances.
function createLimiter({ windowMs, limit, keyGenerator, message }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ success: false, message, errors: [] }),
  });
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

const otpRequestLimiter = createLimiter({
  windowMs: FIFTEEN_MINUTES, limit: 10, message: 'Too many OTP requests. Try again later.',
});
const otpVerifyLimiter = createLimiter({
  windowMs: FIFTEEN_MINUTES, limit: 30, message: 'Too many verification attempts. Try again later.',
});
const aiLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user._id),
  message: 'Too many AI requests. Please wait a minute.',
});

module.exports = { otpRequestLimiter, otpVerifyLimiter, aiLimiter };
