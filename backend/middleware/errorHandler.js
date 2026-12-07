const env = require('../config/env');

function errorHandler(err, req, res, _next) {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ error: `File upload error: ${err.message}` });
  }
  if (err && err.message && err.message.includes('Unsupported file type')) {
    return res.status(400).json({ error: err.message });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'A record with this unique identifier already exists' });
  }
  const status = err.statusCode || err.status || 500;
  const payload = {
    error: status >= 500 && env.nodeEnv === 'production' ? 'Internal server error' : err.message || 'Server error',
  };
  if (env.nodeEnv === 'development' && status >= 500) {
    console.error('[ValidShield Error]', err);
  }
  res.status(status).json(payload);
}

module.exports = { errorHandler };
