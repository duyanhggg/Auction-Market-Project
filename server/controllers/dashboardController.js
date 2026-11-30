const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Product = require('../models/Product');
const Bid = require('../models/Bid');
const { AppError } = require('../middlewares/errorMiddleware');

// [GET] /api/dashboard — Lấy toàn bộ dữ liệu trang cá nhân của người dùng
const getUserDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // 1. Lấy thông tin hồ sơ người dùng
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    // 2. Lấy danh sách sản phẩm người dùng này đã đăng bán
    const myProducts = await Product.find({ sellerId: userId }).sort({ createdAt: -1 });

    // 3. Lấy lịch sử các lượt đặt giá của người dùng (tương thích cả tên trường bidderId hoặc userId của TV3)
    const bidderField = Bid.schema.path('bidderId') ? 'bidderId' : 'userId';
    const myBidsRaw = await Bid.find({ [bidderField]: userId })
      .populate('productId', 'name imageUrl currentPrice startingPrice endTime status')
      .sort({ createdAt: -1 });

    // Gom nhóm theo từng sản phẩm đã tham gia trả giá để biết mức giá cao nhất user đã đặt
    const bidMap = new Map();
    for (const b of myBidsRaw) {
      if (!b.productId) continue;
      const prodId = b.productId._id.toString();
      const bidValue = b.amount ?? b.bidAmount ?? 0;

      if (!bidMap.has(prodId)) {
        bidMap.set(prodId, {
          product: b.productId,
          myHighestBid: bidValue,
          lastBidTime: b.createdAt,
          isLeading: bidValue >= (b.productId.currentPrice ?? b.productId.startingPrice),
        });
      } else {
        const existing = bidMap.get(prodId);
        if (bidValue > existing.myHighestBid) {
          existing.myHighestBid = bidValue;
          existing.isLeading = bidValue >= (b.productId.currentPrice ?? b.productId.startingPrice);
        }
      }
    }

    const participatedAuctions = Array.from(bidMap.values());

    res.status(200).json({
      success: true,
      data: {
        user,
        stats: {
          totalSelling: myProducts.length,
          totalParticipated: participatedAuctions.length,
          totalWon: participatedAuctions.filter(
            (item) => item.product.status === 'sold' && item.isLeading
          ).length,
        },
        myProducts,
        participatedAuctions,
      },
    });
  } catch (error) {
    next(error);
  }
};

// [PUT] /api/dashboard/profile — Cập nhật thông tin cá nhân & đổi mật khẩu
const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { fullName, phone, address, currentPassword, newPassword } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return next(new AppError('Không tìm thấy người dùng', 404));
    }

    if (fullName && fullName.trim()) user.fullName = fullName.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (address !== undefined) user.address = address.trim();

    // Nếu người dùng nhập mật khẩu mới thì kiểm tra mật khẩu cũ rồi mới đổi
    if (newPassword) {
      if (!currentPassword) {
        return next(new AppError('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới', 400));
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return next(new AppError('Mật khẩu hiện tại không chính xác', 400));
      }
      if (newPassword.length < 6) {
        return next(new AppError('Mật khẩu mới phải có ít nhất 6 ký tự', 400));
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Cập nhật hồ sơ thành công!',
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getUserDashboard, updateProfile };
