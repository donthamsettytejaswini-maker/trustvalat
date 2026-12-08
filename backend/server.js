const env = require('./config/env');
const { connectDatabase } = require('./config/db');
const { createApp } = require('./app');
const { ensureStorageDirs } = require('./services/storageService');
const { ensureSeedData } = require('./scripts/seed');

async function startServer() {
  if (!env.mongodbUri) {
    throw new Error(
      'MONGODB_URI environment variable is required. Set your MongoDB Atlas connection string.'
    );
  }
  ensureStorageDirs();
  await connectDatabase(env.mongodbUri);
  console.log('[ValidShield] Connected to MongoDB');

  if (env.nodeEnv !== 'test') {
    await ensureSeedData();
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[ValidShield] API listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[ValidShield] Failed to start server:', err);
  process.exit(1);
});
