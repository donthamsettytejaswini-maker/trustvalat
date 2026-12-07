const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');

const DOCUMENTS_DIR = path.resolve(env.storageRoot, 'documents');
const BACKUPS_DIR = path.resolve(env.storageRoot, 'backups');
const TEMP_DIR = path.resolve(env.storageRoot, 'temp');

function ensureStorageDirs() {
  for (const dir of [DOCUMENTS_DIR, BACKUPS_DIR, TEMP_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

ensureStorageDirs();

function resolveSafePath(baseDir, fileKey) {
  const safeName = path.basename(String(fileKey || ''));
  if (!safeName || safeName !== fileKey || safeName.includes('..')) {
    throw new Error('Invalid storage key (path traversal blocked)');
  }
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
    throw new Error('Resolved path escapes private storage boundary');
  }
  return resolved;
}

function savePrivateDocumentBuffer(buffer, extension) {
  ensureStorageDirs();
  const safeExt = String(extension || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const storageKey = `${uuidv4()}.${safeExt || 'bin'}`;
  const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
  fs.writeFileSync(targetPath, buffer);
  const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    storageKey,
    checksumSha256,
    sizeBytes: buffer.length,
    fullPath: targetPath,
  };
}

function readPrivateDocumentPath(storageKey) {
  const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
  if (!fs.existsSync(targetPath)) {
    return null;
  }
  return targetPath;
}

function deletePrivateDocument(storageKey) {
  try {
    const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return true;
  } catch {
    return false;
  }
}

function savePrivateBackupFile(fileName, contentString) {
  ensureStorageDirs();
  const targetPath = resolveSafePath(BACKUPS_DIR, fileName);
  const buf = Buffer.from(contentString, 'utf8');
  fs.writeFileSync(targetPath, buf);
  const checksumSha256 = crypto.createHash('sha256').update(buf).digest('hex');
  return {
    storageFile: fileName,
    checksumSha256,
    sizeBytes: buf.length,
  };
}

function readPrivateBackupFile(fileName) {
  const targetPath = resolveSafePath(BACKUPS_DIR, fileName);
  if (!fs.existsSync(targetPath)) {
    return null;
  }
  return fs.readFileSync(targetPath, 'utf8');
}

module.exports = {
  DOCUMENTS_DIR,
  BACKUPS_DIR,
  TEMP_DIR,
  ensureStorageDirs,
  resolveSafePath,
  savePrivateDocumentBuffer,
  readPrivateDocumentPath,
  deletePrivateDocument,
  savePrivateBackupFile,
  readPrivateBackupFile,
};
