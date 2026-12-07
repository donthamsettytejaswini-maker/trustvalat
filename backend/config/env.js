const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/validshield',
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
  rpId: process.env.RP_ID || 'localhost',
  rpOrigin: process.env.RP_ORIGIN || 'http://localhost:5173',
  sessionTtlMinutes: parseInt(process.env.SESSION_TTL_MINUTES || '480', 10),
  privilegedSessionTtlMinutes: parseInt(process.env.PRIVILEGED_SESSION_TTL_MINUTES || '15', 10),
  maxFailedLogins: parseInt(process.env.MAX_FAILED_LOGINS || '5', 10),
  lockoutMinutes: parseInt(process.env.LOCKOUT_MINUTES || '15', 10),
  storageRoot: path.resolve(__dirname, '..', process.env.STORAGE_ROOT || './storage'),
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '25', 10),
};

module.exports = env;
