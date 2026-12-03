const jwt = require('jsonwebtoken');
const { AppError } = require('./errorMiddleware');
const User = require('../models/User');

// Middleware xác thực đăng nhập (JWT)
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Không tìm thấy token xác thực, vui lòng đăng nhập', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      ...decoded,
      id: decoded.id || decoded._id,
      _id: decoded._id || decoded.id,
    };
    next();
  } catch (error) {
    return next(new AppError('Token không hợp lệ hoặc đã hết hạn', 401));
  }
};

// Middleware kiểm tra quyền Quản trị viên (Admin) — TV4
const verifyAdmin = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id || req.user?.userId;
    if (!userId) {
      return next(new AppError('Bạn chưa đăng nhập hoặc phiên đăng nhập không hợp lệ', 401));
    }

    let role = req.user?.role;
    if (!role) {
      const currentUser = await User.findById(userId).select('role');
      role = currentUser?.role;
    }

    if (role !== 'admin') {
      return next(
        new AppError(
          'Truy cập bị từ chối. Chỉ quản trị viên (Admin) mới có quyền thực hiện thao tác này',
          403
        )
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { verifyToken, verifyAdmin };

