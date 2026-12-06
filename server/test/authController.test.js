const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const emailService = require('../services/emailService');
const {
  hashVerificationCode,
} = require('../utils/verificationCode');
const authController = require('../controllers/authController');

const originalUserMethods = {
  findOne: User.findOne,
  create: User.create,
  findByIdAndDelete: User.findByIdAndDelete,
};
const originalEmailMethods = {
  assertConfigured: emailService.assertConfigured,
  sendVerificationCode: emailService.sendVerificationCode,
  sendPasswordResetCode: emailService.sendPasswordResetCode,
};

const createUser = (values) => ({
  _id: 'user-test-id',
  role: 'user',
  phone: '',
  address: '',
  ...values,
  save: async () => {},
});

const callController = (handler, body) =>
  new Promise((resolve, reject) => {
    const response = {
      statusCode: 200,
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      json(data) {
        resolve({ statusCode: this.statusCode, data });
      },
    };

    Promise.resolve(handler({ body }, response, reject)).catch(reject);
  });

test('register creates a pending account and sends a code without issuing an access token', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    User.create = originalUserMethods.create;
    User.findByIdAndDelete = originalUserMethods.findByIdAndDelete;
    emailService.assertConfigured = originalEmailMethods.assertConfigured;
    emailService.sendVerificationCode = originalEmailMethods.sendVerificationCode;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  let createdUser;
  let deliveredEmail;
  User.findOne = async () => null;
  User.create = async (values) => {
    createdUser = createUser(values);
    return createdUser;
  };
  User.findByIdAndDelete = async () => {};
  emailService.assertConfigured = () => ({});
  emailService.sendVerificationCode = async (message) => {
    deliveredEmail = message;
  };

  const response = await callController(authController.register, {
    fullName: 'Test User',
    username: 'test_user',
    email: 'Test@Example.com',
    password: 'password123',
  });

  assert.equal(response.statusCode, 201);
  assert.equal(response.data.requiresVerification, true);
  assert.equal(response.data.accessToken, undefined);
  assert.equal(createdUser.email, 'test@example.com');
  assert.equal(createdUser.isEmailVerified, false);
  assert.match(deliveredEmail.code, /^\d{6}$/);
  assert.notEqual(createdUser.emailVerificationCodeHash, deliveredEmail.code);
});

test('verifies a valid email code and only then issues an access token', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    fullName: 'Test User',
    username: 'test_user',
    isEmailVerified: false,
    emailVerificationCodeHash: hashVerificationCode(
      'email-verification',
      'user-test-id',
      '123456'
    ),
    emailVerificationExpiresAt: new Date(Date.now() + 60_000),
    emailVerificationAttempts: 0,
  });
  User.findOne = () => ({ select: async () => user });

  const response = await callController(authController.verifyEmail, {
    email: user.email,
    code: '123456',
  });

  assert.equal(response.statusCode, 200);
  assert.equal(user.isEmailVerified, true);
  assert.equal(user.emailVerificationCodeHash, null);
  assert.ok(response.data.accessToken);
  assert.equal(response.data.token, undefined);
  assert.equal(response.data.user.username, 'test_user');
});

test('login accepts a username as the account identifier', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    username: 'test_user',
    fullName: 'Test User',
    isEmailVerified: true,
    password: await bcrypt.hash('password123', 4),
  });
  let query;
  User.findOne = async (value) => {
    query = value;
    return user;
  };

  const response = await callController(authController.login, {
    identifier: 'TEST_USER',
    password: 'password123',
  });

  assert.deepEqual(query, { username: 'test_user' });
  assert.equal(response.statusCode, 200);
  assert.ok(response.data.accessToken);
  assert.equal(response.data.token, undefined);
});

test('does not let an unverified account log in with the right password', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    username: 'test_user',
    isEmailVerified: false,
    password: await bcrypt.hash('password123', 4),
  });
  User.findOne = async () => user;

  await assert.rejects(
    callController(authController.login, {
      identifier: 'test_user',
      password: 'password123',
    }),
    /xác thực email/i
  );
});

test('forgot password stores only a hash and emails a short-lived reset code', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    emailService.sendPasswordResetCode = originalEmailMethods.sendPasswordResetCode;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    fullName: 'Test User',
    isEmailVerified: true,
    passwordResetAttempts: 0,
  });
  let deliveredEmail;
  User.findOne = () => ({ select: async () => user });
  emailService.sendPasswordResetCode = async (message) => {
    deliveredEmail = message;
  };

  const response = await callController(authController.forgotPassword, {
    email: user.email,
  });

  assert.equal(response.statusCode, 200);
  assert.match(deliveredEmail.code, /^\d{6}$/);
  assert.notEqual(user.passwordResetCodeHash, deliveredEmail.code);
  assert.ok(user.passwordResetExpiresAt.getTime() > Date.now());
});

test('reset password consumes a valid code and replaces the password hash', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    isEmailVerified: true,
    password: await bcrypt.hash('old-password', 4),
    passwordResetCodeHash: hashVerificationCode('password-reset', 'user-test-id', '654321'),
    passwordResetExpiresAt: new Date(Date.now() + 60_000),
    passwordResetAttempts: 0,
  });
  User.findOne = () => ({ select: async () => user });

  const response = await callController(authController.resetPassword, {
    email: user.email,
    code: '654321',
    password: 'new-password',
  });

  assert.equal(response.statusCode, 200);
  assert.equal(await bcrypt.compare('new-password', user.password), true);
  assert.equal(user.passwordResetCodeHash, null);
});

test('locks a verification code after five incorrect attempts', async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  t.after(() => {
    User.findOne = originalUserMethods.findOne;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  process.env.JWT_SECRET = 'test-secret-for-auth-controller';
  const user = createUser({
    email: 'test@example.com',
    isEmailVerified: false,
    emailVerificationCodeHash: hashVerificationCode(
      'email-verification',
      'user-test-id',
      '123456'
    ),
    emailVerificationExpiresAt: new Date(Date.now() + 60_000),
    emailVerificationAttempts: 0,
  });
  User.findOne = () => ({ select: async () => user });

  for (let attempt = 0; attempt < 4; attempt += 1) {
    await assert.rejects(
      callController(authController.verifyEmail, {
        email: user.email,
        code: '000000',
      }),
      /không chính xác/i
    );
  }
  await assert.rejects(
    callController(authController.verifyEmail, {
      email: user.email,
      code: '000000',
    }),
    /quá số lần/i
  );
  assert.equal(user.emailVerificationCodeHash, null);
});
