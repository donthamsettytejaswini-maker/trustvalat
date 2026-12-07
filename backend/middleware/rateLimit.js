const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const isTest = env.nodeEnv === 'test';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const mfaLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: isTest ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many MFA verification attempts. Please wait and try again.' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 2000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please slow down.' },
});

module.exports = {
  authLimiter,
  mfaLimiter,
  apiLimiter,
};
