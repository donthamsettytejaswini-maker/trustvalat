const net = require('net');
const SecurityPolicy = require('../models/SecurityPolicy');

async function getOrCreatePolicy(organizationId) {
  let policy = await SecurityPolicy.findOne({ organizationId });
  if (!policy) {
    policy = await SecurityPolicy.create({ organizationId });
  }
  return policy;
}

function validatePasswordAgainstPolicy(password, policy) {
  const auth = policy?.authentication || {};
  const minLen = auth.minPasswordLength || 10;
  const errors = [];

  if (!password || password.length < minLen) {
    errors.push(`Password must be at least ${minLen} characters long`);
  }
  if (auth.requireUppercase !== false && !/[A-Z]/.test(password)) {
    errors.push('Password must include at least one uppercase letter');
  }
  if (auth.requireNumbers !== false && !/[0-9]/.test(password)) {
    errors.push('Password must include at least one number');
  }
  if (auth.requireSpecialChars !== false && !/[^A-Za-z0-9]/.test(password)) {
    errors.push('Password must include at least one special character');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function normalizeIp(ip) {
  if (!ip) return '';
  const trimmed = String(ip).trim();
  if (trimmed.startsWith('::ffff:')) {
    return trimmed.slice(7);
  }
  return trimmed;
}

function ipInCidr(ip, cidr) {
  const cleanIp = normalizeIp(ip);
  const [range, bitsStr] = String(cidr).split('/');
  const cleanRange = normalizeIp(range);

  if (!bitsStr) {
    return cleanIp === cleanRange;
  }

  if (net.isIPv4(cleanIp) && net.isIPv4(cleanRange)) {
    const bits = parseInt(bitsStr, 10);
    if (Number.isNaN(bits) || bits < 0 || bits > 32) return false;
    const toInt = (addr) =>
      addr.split('.').reduce((acc, octet) => ((acc << 8) | parseInt(octet, 10)) >>> 0, 0);
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (toInt(cleanIp) & mask) === (toInt(cleanRange) & mask);
  }

  // Exact match fallback for IPv6 loopback / addresses
  return cleanIp === cleanRange;
}

function isIpAllowedByPolicy(ip, policy, userRole) {
  const ipPolicy = policy?.ipBindingPolicy;
  if (!ipPolicy || !ipPolicy.enabled) {
    return true;
  }
  if (ipPolicy.enforceForSuperAdminOnly && userRole !== 'SUPER_ADMIN') {
    return true;
  }
  const ranges = ipPolicy.allowedIpRanges || [];
  if (ranges.length === 0) {
    return true;
  }
  return ranges.some((cidr) => ipInCidr(ip, cidr));
}

module.exports = {
  getOrCreatePolicy,
  validatePasswordAgainstPolicy,
  isIpAllowedByPolicy,
  normalizeIp,
};
