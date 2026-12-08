const os = require('os');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const isRender = Boolean(process.env.RENDER) || Boolean(process.env.RENDER_EXTERNAL_URL);
const isCloud = isVercel || isRender;

const vercelOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : null;

const renderOrigin = process.env.RENDER_EXTERNAL_URL || null;

const defaultClientUrl =
  process.env.CLIENT_URL || renderOrigin || vercelOrigin || 'http://localhost:5173';

const allowedOrigins = Array.from(
  new Set(
    [
      process.env.CLIENT_URL,
      renderOrigin,
      vercelOrigin,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
      'http://localhost:5173',
    ].filter(Boolean)
  )
);

const defaultStorageRoot = isVercel
  ? path.join(os.tmpdir(), 'validshield-storage')
  : path.resolve(__dirname, '..', process.env.STORAGE_ROOT || './storage');

const env = {
  nodeEnv: process.env.NODE_ENV || (isVercel ? 'production' : 'development'),
  isVercel,
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: defaultClientUrl,
  allowedOrigins,
  mongodbUri: process.env.MONGODB_URI || (isCloud ? '' : 'mongodb://127.0.0.1:27017/validshield'),
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'vs_fallback_dev_access_secret_change_in_prod_32bytes',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'vs_fallback_dev_refresh_secret_change_in_prod_32bytes',
  mfaEncryptionKey:
    process.env.MFA_ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  auditHmacSecret:
    process.env.AUDIT_HMAC_SECRET || 'vs_fallback_dev_audit_hmac_secret_change_in_prod',
  backupEncryptionKey:
    process.env.BACKUP_ENCRYPTION_KEY ||
    'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
  rpName: process.env.RP_NAME || 'ValidShield Enterprise',
  rpId:
    process.env.RP_ID ||
    process.env.RENDER_EXTERNAL_HOSTNAME ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    'localhost',
  rpOrigin: process.env.RP_ORIGIN || defaultClientUrl,
  sessionTtlMinutes: parseInt(process.env.SESSION_TTL_MINUTES || '480', 10),
  privilegedSessionTtlMinutes: parseInt(process.env.PRIVILEGED_SESSION_TTL_MINUTES || '15', 10),
  maxFailedLogins: parseInt(process.env.MAX_FAILED_LOGINS || '5', 10),
  lockoutMinutes: parseInt(process.env.LOCKOUT_MINUTES || '15', 10),
  storageRoot: defaultStorageRoot,
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '25', 10),
};

module.exports = env;
