const { AppError } = require('../middlewares/errorMiddleware');
const User = require('../models/User');
const Product = require('../models/Product');
const Bid = require('../models/Bid');

// [GET] /api/admin/stats — Thống kê tổng quan toàn sàn
const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalProducts,
      pendingProducts,
      activeProducts,
      soldProducts,
      expiredProducts,
      totalBids,
      soldRevenueAgg,
    ] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      Product.countDocuments({ status: 'pending' }),
      Product.countDocuments({ status: 'active' }),
      Product.countDocuments({ status: 'sold' }),
      Product.countDocuments({ status: 'expired' }),
      Bid.countDocuments(),
      Product.aggregate([
        { $match: { status: 'sold' } },
        { $group: { _id: null, totalSoldValue: { $sum: '$currentPrice' } } },
      ]),
    ]);

    // Tổng giá trị các sản phẩm đã chốt, chưa phải doanh thu thực thu vì chưa có thanh toán.
    const totalSoldValue = soldRevenueAgg[0]?.totalSoldValue || 0;

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalProducts,
        pendingProducts,
        activeProducts,
        soldProducts,
        expiredProducts,
        totalBids,
        totalSoldValue,
      },
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/admin/products — Lấy danh sách sản phẩm để kiểm duyệt
const getAllProductsAdmin = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status && status !== 'all' ? { status } : {};

    const products = await Product.find(filter)
      .populate('sellerId', 'fullName email phone')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

// [PATCH] /api/admin/products/:id/status — Duyệt mở phiên hoặc đổi trạng thái sản phẩm
const updateProductStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ['pending', 'active', 'sold', 'expired'];
    if (!allowedStatuses.includes(status)) {
      return next(new AppError('Trạng thái sản phẩm không hợp lệ', 400));
    }

    const product = await Product.findById(id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    if (status === 'active' && new Date(product.endTime) <= new Date()) {
      return next(
        new AppError('Không thể duyệt mở phiên vì thời gian kết thúc đã qua', 400)
      );
    }

    product.status = status;
    await product.save();

    res.status(200).json({
      success: true,
      message:
        status === 'active'
          ? 'Đã duyệt sản phẩm và mở phiên đấu giá!'
          : `Đã chuyển trạng thái sản phẩm sang "${status}"`,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/admin/products/:id — Xóa sản phẩm vi phạm & lịch sử trả giá liên quan
const deleteProductAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);

    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    await Promise.all([
      Product.findByIdAndDelete(id),
      Bid.deleteMany({ productId: id }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Đã xóa sản phẩm và lịch sử đặt giá liên quan',
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/admin/users — Lấy danh sách tất cả người dùng
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// [PATCH] /api/admin/users/:id/role — Phân quyền người dùng (user / admin)
const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const currentAdminId = req.user._id || req.user.id || req.user.userId;

    if (!['user', 'admin'].includes(role)) {
      return next(new AppError('Vai trò không hợp lệ', 400));
    }

    if (id === currentAdminId.toString()) {
      return next(new AppError('Bạn không thể tự thay đổi quyền của chính mình', 400));
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true }
    ).select('-password');

    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    res.status(200).json({
      success: true,
      message: `Đã cập nhật vai trò của ${user.fullName} thành ${role}`,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/admin/users/:id — Xóa tài khoản người dùng
const deleteUserAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const currentAdminId = req.user._id || req.user.id || req.user.userId;

    if (id === currentAdminId.toString()) {
      return next(new AppError('Bạn không thể tự xóa tài khoản quản trị của chính mình', 400));
    }

    const user = await User.findById(id);
    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    await User.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: `Đã xóa tài khoản ${user.fullName}`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
  getAllProductsAdmin,
  updateProductStatus,
  deleteProductAdmin,
  getAllUsers,
  updateUserRole,
  deleteUserAdmin,
};