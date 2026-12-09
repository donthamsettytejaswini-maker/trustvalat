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

function normalizeRequestUrl(rawUrl) {
  const parsed = new URL(rawUrl || '/api', 'http://localhost');
  if (parsed.searchParams.has('__vs_path')) {
    const targetPath = (parsed.searchParams.get('__vs_path') || '').replace(/^\/+/, '');
    parsed.searchParams.delete('__vs_path');
    const qs = parsed.searchParams.toString();
    return `/api/${targetPath}${qs ? `?${qs}` : ''}`;
  }

  const pathname = parsed.pathname.startsWith('/api')
    ? parsed.pathname
    : `/api${parsed.pathname.startsWith('/') ? '' : '/'}${parsed.pathname}`;
  return `${pathname}${parsed.search}`;
}

module.exports = async (req, res) => {
  try {
    const app = await ensureReady();
    req.url = normalizeRequestUrl(req.url);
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
