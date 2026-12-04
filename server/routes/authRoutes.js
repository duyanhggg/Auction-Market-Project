const express = require('express');
const router = express.Router();
const {
  register,
  verifyEmail,
  resendVerificationCode,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  deleteMyAccount,
} = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');

// Các API không cần đăng nhập
router.post('/register', register);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationCode);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// Các API bắt buộc đi qua middleware verifyToken
router.get('/me', verifyToken, getMe);
router.put('/profile', verifyToken, updateProfile);
router.delete('/profile', verifyToken, deleteMyAccount);

module.exports = router;

