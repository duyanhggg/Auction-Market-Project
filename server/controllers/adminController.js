const Product = require('../models/Product');
const User = require('../models/User');
const Bid = require('../models/Bid');
const { AppError } = require('../middlewares/errorMiddleware');

// [GET] /api/admin/stats — Thống kê tổng quan hệ thống
const getDashboardStats = async (req, res, next) => {
  try {
    const [totalUsers, totalProducts, activeProducts, soldProducts, pendingProducts, totalBids] =
      await Promise.all([
        User.countDocuments(),
        Product.countDocuments(),
        Product.countDocuments({ status: 'active' }),
        Product.countDocuments({ status: 'sold' }),
        Product.countDocuments({ status: 'pending' }),
        Bid.countDocuments(),
      ]);

    const soldProductsList = await Product.find({ status: 'sold' }).select('currentPrice');
    // Tổng giá trị các sản phẩm đã chốt, chưa phải doanh thu thực thu vì hệ thống chưa có thanh toán.
    const totalSoldValue = soldProductsList.reduce(
      (sum, product) => sum + (product.currentPrice || 0),
      0
    );

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalProducts,
        activeProducts,
        soldProducts,
        pendingProducts,
        totalBids,
        totalSoldValue,
      },
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/admin/products — Lấy tất cả sản phẩm (có thể lọc theo status)
const getAllProductsAdmin = async (req, res, next) => {
  try {
    const filter = {};
    // "all" là bộ lọc mặc định của giao diện, không phải trạng thái hợp lệ.
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const products = await Product.find(filter)
      .populate('sellerId', 'fullName email')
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

// [PATCH] /api/admin/products/:id/status — Duyệt / đổi trạng thái sản phẩm
const updateProductStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['pending', 'active', 'sold', 'expired'].includes(status)) {
      return next(new AppError('Trạng thái sản phẩm không hợp lệ', 400));
    }
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    product.status = status || 'active';
    await product.save();

    res.status(200).json({
      success: true,
      message: 'Cập nhật trạng thái sản phẩm thành công!',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// [PATCH] /api/admin/products/:id/close — Admin đóng phiên sớm
const closeProductEarly = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }
    if (product.status !== 'active') {
      return next(new AppError('Chỉ có thể đóng phiên đang đấu giá', 400));
    }

    const highestBid = await Bid.findOne({ productId: product._id })
      .sort({ bidAmount: -1, createdAt: -1 })
      .populate('bidderId', 'fullName email');

    product.status = highestBid ? 'sold' : 'expired';
    await product.save();

    res.status(200).json({
      success: true,
      message: highestBid
        ? `Đã đóng phiên. Người dẫn đầu ${highestBid.bidderId?.fullName || 'người dùng'} thắng với ${highestBid.bidAmount.toLocaleString('vi-VN')}đ.`
        : 'Đã đóng phiên. Sản phẩm không có lượt đấu giá nên chuyển sang trạng thái hết hạn.',
      data: { product, winnerBid: highestBid },
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/admin/products/:id — Admin xóa sản phẩm vi phạm
const deleteProductAdmin = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Admin đã xóa sản phẩm thành công!',
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/admin/users — Lấy danh sách người dùng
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

// [PATCH] /api/admin/users/:id/role — Đổi quyền người dùng
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Cập nhật quyền người dùng thành công!',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/admin/users/:id — Xóa người dùng
const deleteUserAdmin = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Đã xóa người dùng thành công!',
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
  closeProductEarly,
};
