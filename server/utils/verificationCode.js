const { createHmac, randomInt, timingSafeEqual } = require('crypto');

const CODE_LENGTH = 6;

const createVerificationCode = () =>
  String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');

const hashVerificationCode = (purpose, userId, code) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET chưa được cấu hình');
  }

  return createHmac('sha256', secret)
    .update(`${purpose}:${userId}:${code}`)
    .digest('hex');
};

const isVerificationCodeValid = (purpose, userId, code, storedHash) => {
  if (!/^\d{6}$/.test(String(code || '')) || !/^[a-f0-9]{64}$/i.test(storedHash || '')) {
    return false;
  }

  const expected = Buffer.from(storedHash, 'hex');
  const actual = Buffer.from(hashVerificationCode(purpose, userId, code), 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

const isVerificationCodeExpired = (expiresAt) => {
  const expiration = new Date(expiresAt).getTime();
  return !Number.isFinite(expiration) || expiration <= Date.now();
};

const isCooldownActive = (sentAt, cooldownMs, now = Date.now()) => {
  if (!sentAt) return false;
  const timestamp = new Date(sentAt).getTime();
  return Number.isFinite(timestamp) && now - timestamp < cooldownMs;
};

module.exports = {
  createVerificationCode,
  hashVerificationCode,
  isVerificationCodeValid,
  isVerificationCodeExpired,
  isCooldownActive,
};
