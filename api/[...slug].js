const env = require('../backend/config/env');
const { connectDatabase } = require('../backend/config/db');
const { createApp } = require('../backend/app');
const { ensureSeedData } = require('../backend/scripts/seed');

let appInstance = null;
let initPromise = null;

async function ensureReady() {
  if (!env.mongodbUri) {
    const err = new Error(
      'MONGODB_URI is not configured. Add your MongoDB Atlas URI in Vercel Project Environment Variables.'
    );
    err.statusCode = 503;
    throw err;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await connectDatabase(env.mongodbUri);
      await ensureSeedData();
      if (!appInstance) {
        appInstance = createApp();
      }
    })().catch((err) => {
      // Reset so subsequent requests can retry after transient DB/network errors
      initPromise = null;
      throw err;
    });
  }

  await initPromise;
  return appInstance;
}

module.exports = async (req, res) => {
  try {
    const app = await ensureReady();
    if (!req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }
    return app(req, res);
  } catch (err) {
    const status = err.statusCode || 500;
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err.message || 'Serverless initialization failed',
      })
    );
  }
};
