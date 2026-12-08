const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const FileBlob = require('../models/FileBlob');

const DOCUMENTS_DIR = path.resolve(env.storageRoot, 'documents');
const BACKUPS_DIR = path.resolve(env.storageRoot, 'backups');
const TEMP_DIR = path.resolve(env.storageRoot, 'temp');

function ensureStorageDirs() {
  for (const dir of [DOCUMENTS_DIR, BACKUPS_DIR, TEMP_DIR]) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    } catch {
      // Serverless environments without writable root fall back to MongoDB FileBlob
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

async function savePrivateDocumentAsync(buffer, extension, mimeType = 'application/octet-stream') {
  const safeExt = String(extension || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const storageKey = `${uuidv4()}.${safeExt || 'bin'}`;
  const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  if (!env.isVercel) {
    ensureStorageDirs();
    const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
    fs.writeFileSync(targetPath, buffer);
  }

  // Persist in private MongoDB FileBlob so stateless serverless deployments (Vercel) retain files across requests
  await FileBlob.create({
    key: storageKey,
    kind: 'document',
    mimeType,
    data: buffer,
  });

  return {
    storageKey,
    checksumSha256,
    sizeBytes: buffer.length,
  };
}

function readPrivateDocumentPath(storageKey) {
  const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
  if (!fs.existsSync(targetPath)) {
    return null;
  }
  return targetPath;
}

async function readPrivateDocumentBufferAsync(storageKey) {
  try {
    const targetPath = resolveSafePath(DOCUMENTS_DIR, storageKey);
    if (fs.existsSync(targetPath)) {
      return fs.readFileSync(targetPath);
    }
  } catch {
    // Fall back to MongoDB FileBlob
  }
  const blob = await FileBlob.findOne({ key: storageKey, kind: 'document' }).lean();
  if (!blob || !blob.data) return null;
  return Buffer.isBuffer(blob.data) ? blob.data : Buffer.from(blob.data.buffer || blob.data);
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

async function deletePrivateDocumentAsync(storageKey) {
  deletePrivateDocument(storageKey);
  await FileBlob.deleteOne({ key: storageKey, kind: 'document' });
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

async function savePrivateBackupAsync(fileName, contentString) {
  const safeName = path.basename(String(fileName || ''));
  const buf = Buffer.from(contentString, 'utf8');
  const checksumSha256 = crypto.createHash('sha256').update(buf).digest('hex');

  if (!env.isVercel) {
    ensureStorageDirs();
    const targetPath = resolveSafePath(BACKUPS_DIR, safeName);
    fs.writeFileSync(targetPath, buf);
  }

  await FileBlob.create({
    key: safeName,
    kind: 'backup',
    mimeType: 'application/octet-stream',
    data: buf,
  });

  return {
    storageFile: safeName,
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

async function readPrivateBackupAsync(fileName) {
  try {
    const targetPath = resolveSafePath(BACKUPS_DIR, fileName);
    if (fs.existsSync(targetPath)) {
      return fs.readFileSync(targetPath, 'utf8');
    }
  } catch {
    // Fall back to MongoDB FileBlob
  }
  const blob = await FileBlob.findOne({ key: fileName, kind: 'backup' }).lean();
  if (!blob || !blob.data) return null;
  const buf = Buffer.isBuffer(blob.data) ? blob.data : Buffer.from(blob.data.buffer || blob.data);
  return buf.toString('utf8');
}

module.exports = {
  DOCUMENTS_DIR,
  BACKUPS_DIR,
  TEMP_DIR,
  ensureStorageDirs,
  resolveSafePath,
  savePrivateDocumentBuffer,
  savePrivateDocumentAsync,
  readPrivateDocumentPath,
  readPrivateDocumentBufferAsync,
  deletePrivateDocument,
  deletePrivateDocumentAsync,
  savePrivateBackupFile,
  savePrivateBackupAsync,
  readPrivateBackupFile,
  readPrivateBackupAsync,
};
