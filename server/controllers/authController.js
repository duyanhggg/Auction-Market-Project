const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const emailService = require('../services/emailService');
const User = require('../models/User');
const { AppError } = require('../middlewares/errorMiddleware');
const {
  createVerificationCode,
  hashVerificationCode,
  isVerificationCodeValid,
  isVerificationCodeExpired,
  isCooldownActive,
} = require('../utils/verificationCode');

const CODE_TTL_MS = 10 * 60 * 1000;
const SEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;

const challenges = {
  verification: {
    purpose: 'email-verification',
    hash: 'emailVerificationCodeHash',
    expires: 'emailVerificationExpiresAt',
    attempts: 'emailVerificationAttempts',
    sentAt: 'emailVerificationSentAt',
    sender: 'sendVerificationCode',
    selection:
      '+emailVerificationCodeHash +emailVerificationExpiresAt +emailVerificationAttempts +emailVerificationSentAt',
  },
  reset: {
    purpose: 'password-reset',
    hash: 'passwordResetCodeHash',
    expires: 'passwordResetExpiresAt',
    attempts: 'passwordResetAttempts',
    sentAt: 'passwordResetSentAt',
    sender: 'sendPasswordResetCode',
    selection:
      '+passwordResetCodeHash +passwordResetExpiresAt +passwordResetAttempts +passwordResetSentAt',
  },
};

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const isValidEmail = (email) => EMAIL_PATTERN.test(email);

const getPublicUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  username: user.username,
  email: user.email,
  phone: user.phone,
  address: user.address,
  role: user.role,
});

const clearChallenge = (user, challenge) => {
  user[challenge.hash] = null;
  user[challenge.expires] = null;
  user[challenge.attempts] = 0;
  user[challenge.sentAt] = null;
};

const issueChallenge = async (user, challengeName) => {
  const challenge = challenges[challengeName];
  const code = createVerificationCode();

  user[challenge.hash] = hashVerificationCode(challenge.purpose, user._id, code);
  user[challenge.expires] = new Date(Date.now() + CODE_TTL_MS);
  user[challenge.attempts] = 0;
  user[challenge.sentAt] = new Date();
  await user.save();

  try {
    await emailService[challenge.sender]({
      to: user.email,
      code,
      fullName: user.fullName,
    });
  } catch (error) {
    clearChallenge(user, challenge);
    await user.save();
    throw error;
  }
};

const checkChallenge = async (user, challenge, code) => {
  if ((user[challenge.attempts] || 0) >= MAX_CODE_ATTEMPTS) {
    return 'locked';
  }

  if (
    !user[challenge.hash] ||
    isVerificationCodeExpired(user[challenge.expires])
  ) {
    clearChallenge(user, challenge);
    await user.save();
    return 'expired';
  }

  if (
    !isVerificationCodeValid(
      challenge.purpose,
      user._id,
      String(code || '').trim(),
      user[challenge.hash]
    )
  ) {
    const attempts = (user[challenge.attempts] || 0) + 1;
    user[challenge.attempts] = attempts;
    if (attempts >= MAX_CODE_ATTEMPTS) {
      clearChallenge(user, challenge);
      await user.save();
      return 'locked';
    }

    await user.save();
    return 'invalid';
  }

  return 'valid';
};

const respondToChallengeFailure = (result) => {
  if (result === 'locked') {
    return new AppError('Bạn đã nhập sai mã quá số lần cho phép. Hãy yêu cầu mã mới.', 429);
  }
  if (result === 'expired') {
    return new AppError('Mã không hợp lệ hoặc đã hết hạn. Hãy yêu cầu mã mới.', 400);
  }
  return new AppError('Mã xác thực không chính xác.', 400);
};

// Hàm tạo JWT Token
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// Đăng ký tài khoản và gửi mã xác thực đến email.
exports.register = async (req, res, next) => {
  try {
    const {
      email: rawEmail,
      username: rawUsername,
      phone,
      address,
    } = req.body;
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const email = normalizeEmail(rawEmail);
    const username = String(rawUsername || '').trim().toLowerCase();

    if (!fullName || !email || !username || !password) {
      return next(
        new AppError('Vui lòng điền họ tên, tên đăng nhập, email và mật khẩu.', 400)
      );
    }
    if (!isValidEmail(email)) {
      return next(new AppError('Địa chỉ email không hợp lệ.', 400));
    }
    if (!USERNAME_PATTERN.test(username)) {
      return next(
        new AppError('Tên đăng nhập cần 3-30 ký tự, chỉ gồm chữ thường, số hoặc dấu gạch dưới.', 400)
      );
    }
    if (String(password).length < 6) {
      return next(new AppError('Mật khẩu phải có ít nhất 6 ký tự.', 400));
    }

    emailService.assertConfigured();

    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
    });
    if (existingUser) {
      return next(new AppError('Email hoặc tên đăng nhập đã được sử dụng.', 409));
    }

    const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));
    const newUser = await User.create({
      fullName,
      username,
      email,
      password: hashedPassword,
      phone,
      address,
      isEmailVerified: false,
    });

    try {
      await issueChallenge(newUser, 'verification');
    } catch (error) {
      await User.findByIdAndDelete(newUser._id);
      throw error;
    }

    res.status(201).json({
      success: true,
      requiresVerification: true,
      email,
      message: 'Mã xác thực đã được gửi đến email của bạn.',
    });
  } catch (error) {
    next(error);
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.code || '').trim();
    if (!isValidEmail(email) || !code) {
      return next(new AppError('Vui lòng nhập email và mã xác thực.', 400));
    }

    const challenge = challenges.verification;
    const user = await User.findOne({ email }).select(challenge.selection);
    if (!user || user.isEmailVerified) {
      return next(new AppError('Mã xác thực không hợp lệ hoặc đã hết hạn.', 400));
    }

    const result = await checkChallenge(user, challenge, code);
    if (result !== 'valid') {
      return next(respondToChallengeFailure(result));
    }

    user.isEmailVerified = true;
    clearChallenge(user, challenge);
    await user.save();

    const accessToken = generateToken(user._id, user.role);
    res.status(200).json({
      success: true,
      message: 'Email đã được xác thực.',
      accessToken,
      user: getPublicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

exports.resendVerificationCode = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return next(new AppError('Vui lòng nhập địa chỉ email hợp lệ.', 400));
    }

    const challenge = challenges.verification;
    const user = await User.findOne({ email }).select(challenge.selection);
    if (
      user &&
      !user.isEmailVerified &&
      !isCooldownActive(user[challenge.sentAt], SEND_COOLDOWN_MS)
    ) {
      await issueChallenge(user, 'verification');
    }

    res.status(200).json({
      success: true,
      message: 'Nếu tài khoản cần xác thực tồn tại, mã mới đã được gửi.',
    });
  } catch (error) {
    next(error);
  }
};

// Đăng nhập bằng email hoặc tên đăng nhập.
exports.login = async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || '')
      .trim()
      .toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      return next(new AppError('Vui lòng nhập tên đăng nhập/email và mật khẩu.', 400));
    }

    const query = identifier.includes('@')
      ? { email: identifier }
      : { username: identifier };
    const user = await User.findOne(query);
    if (!user) {
      return next(new AppError('Tên đăng nhập/email hoặc mật khẩu không chính xác.', 401));
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return next(new AppError('Tên đăng nhập/email hoặc mật khẩu không chính xác.', 401));
    }
    if (!user.isEmailVerified) {
      return next(
        new AppError('Vui lòng xác thực email trước khi đăng nhập. Bạn có thể yêu cầu gửi lại mã.', 403)
      );
    }

    const accessToken = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      accessToken,
      user: getPublicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return next(new AppError('Vui lòng nhập địa chỉ email hợp lệ.', 400));
    }

    const challenge = challenges.reset;
    const user = await User.findOne({ email }).select(challenge.selection);
    if (
      user &&
      user.isEmailVerified &&
      !isCooldownActive(user[challenge.sentAt], SEND_COOLDOWN_MS)
    ) {
      await issueChallenge(user, 'reset');
    }

    res.status(200).json({
      success: true,
      message: 'Nếu email thuộc tài khoản đã xác thực, mã đặt lại mật khẩu sẽ được gửi.',
    });
  } catch (error) {
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const code = String(req.body.code || '').trim();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !code || !password) {
      return next(new AppError('Vui lòng nhập email, mã xác thực và mật khẩu mới.', 400));
    }
    if (String(password).length < 6) {
      return next(new AppError('Mật khẩu phải có ít nhất 6 ký tự.', 400));
    }

    const challenge = challenges.reset;
    const user = await User.findOne({ email }).select(challenge.selection);
    if (!user || !user.isEmailVerified) {
      return next(new AppError('Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.', 400));
    }

    const result = await checkChallenge(user, challenge, code);
    if (result !== 'valid') {
      return next(respondToChallengeFailure(result));
    }

    user.password = await bcrypt.hash(password, await bcrypt.genSalt(10));
    clearChallenge(user, challenge);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Mật khẩu đã được cập nhật. Bạn có thể đăng nhập bằng mật khẩu mới.',
    });
  } catch (error) {
    next(error);
  }
};

// 3. READ: Lấy thông tin cá nhân hiện tại (GET /api/auth/me)
exports.getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    next(error);
  }
};

// 4. UPDATE: Cập nhật hồ sơ cá nhân (PUT /api/auth/profile)
exports.updateProfile = async (req, res, next) => {
  try {
    const { fullName, phone, address } = req.body;
    const updates = { fullName, phone, address };
    if (req.body.username !== undefined && String(req.body.username).trim()) {
      const username = String(req.body.username).trim().toLowerCase();
      if (!USERNAME_PATTERN.test(username)) {
        return next(
          new AppError(
            'Tên đăng nhập cần 3-30 ký tự, chỉ gồm chữ thường, số hoặc dấu gạch dưới.',
            400
          )
        );
      }

      const existingUser = await User.findOne({
        username,
        _id: { $ne: req.user._id },
      });
      if (existingUser) {
        return next(new AppError('Tên đăng nhập đã được sử dụng.', 409));
      }
      updates.username = username;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin thành công',
      user: {
        id: updatedUser._id,
        fullName: updatedUser.fullName,
        username: updatedUser.username,
        email: updatedUser.email,
        phone: updatedUser.phone,
        address: updatedUser.address,
        role: updatedUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

// 5. DELETE: Tự xóa tài khoản cá nhân (DELETE /api/auth/profile)
exports.deleteMyAccount = async (req, res, next) => {
  try {
    await User.findByIdAndDelete(req.user._id);
    res.status(200).json({
      success: true,
      message: 'Tài khoản của bạn đã được xóa vĩnh viễn',
    });
  } catch (error) {
    next(error);
  }
};
