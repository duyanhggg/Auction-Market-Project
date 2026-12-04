const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createVerificationCode,
  hashVerificationCode,
  isVerificationCodeValid,
  isVerificationCodeExpired,
  isCooldownActive,
} = require('../utils/verificationCode');

process.env.JWT_SECRET = 'test-secret-for-verification-code';

test('creates six-digit codes, including leading zeroes', () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    assert.match(createVerificationCode(), /^\d{6}$/);
  }
});

test('binds a code hash to its user and purpose', () => {
  const code = '004218';
  const hash = hashVerificationCode('email-verification', 'user-1', code);

  assert.equal(isVerificationCodeValid('email-verification', 'user-1', code, hash), true);
  assert.equal(isVerificationCodeValid('password-reset', 'user-1', code, hash), false);
  assert.equal(isVerificationCodeValid('email-verification', 'user-2', code, hash), false);
  assert.equal(isVerificationCodeValid('email-verification', 'user-1', '4218', hash), false);
});

test('rejects expired codes and detects resend cooldowns', () => {
  const now = Date.now();

  assert.equal(isVerificationCodeExpired(new Date(now - 1)), true);
  assert.equal(isVerificationCodeExpired(new Date(now + 60_000)), false);
  assert.equal(isCooldownActive(new Date(now - 30_000), 60_000, now), true);
  assert.equal(isCooldownActive(new Date(now - 61_000), 60_000, now), false);
});
