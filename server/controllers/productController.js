const { AppError } = require('../middlewares/errorMiddleware');
const Product = require('../models/Product');
const Bid = require('../models/Bid');

// Thoát ký tự đặc biệt khi tìm kiếm Regex để tránh lỗi cú pháp
const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

// Tự động chốt trạng thái các phiên 'active' đã quá thời gian kết thúc
const syncExpiredProducts = async () => {
  const now = new Date();
  const overdueProducts = await Product.find({
    status: 'active',
    endTime: { $lte: now },
  });

  for (const item of overdueProducts) {
    const hasBids = await Bid.exists({ productId: item._id });
    item.status = hasBids ? 'sold' : 'expired';
    await item.save();
  }
};

// [GET] /api/products — Lấy danh sách sản phẩm, tìm kiếm, lọc, sắp xếp & phân trang (TV4)
const getProducts = async (req, res, next) => {
  try {
    await syncExpiredProducts();

    const {
      search = '',
      status = 'active',
      minPrice,
      maxPrice,
      sort = 'newest',
      page = 1,
      limit = 8,
    } = req.query;

    const query = {};

    // 1. Lọc theo trạng thái (ẩn bài 'pending' chờ duyệt khỏi trang chủ công khai)
    if (status && status !== 'all') {
      query.status = status;
    } else {
      query.status = { $in: ['active', 'sold', 'expired'] };
    }

    // 2. Tìm kiếm theo tên hoặc mô tả sản phẩm
    if (search.trim()) {
      const safeKeyword = escapeRegex(search.trim());
      query.$or = [
        { name: { $regex: safeKeyword, $options: 'i' } },
        { description: { $regex: safeKeyword, $options: 'i' } },
      ];
    }

    // 3. Lọc theo khoảng giá hiện tại
    if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      query.currentPrice = { ...query.currentPrice, $gte: Number(minPrice) };
    }
    if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      query.currentPrice = { ...query.currentPrice, $lte: Number(maxPrice) };
    }

    // 4. Sắp xếp
    let sortOption = { createdAt: -1 };
    if (sort === 'endingSoon') sortOption = { endTime: 1 };
    if (sort === 'priceAsc') sortOption = { currentPrice: 1 };
    if (sort === 'priceDesc') sortOption = { currentPrice: -1 };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 8);
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate('sellerId', 'fullName email')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: products.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

// [POST] /api/products — Đăng bán sản phẩm mới (TV2)
const createProduct = async (req, res, next) => {
  try {
    const { name, description, imageUrl, imgaeUrl, startingPrice, bidStep, endTime } = req.body;

    if (!name?.trim() || !description?.trim()) {
      return next(new AppError('Tên và mô tả sản phẩm không được để trống', 400));
    }
    if (Number(startingPrice) < 0) {
      return next(new AppError('Giá khởi điểm phải lớn hơn hoặc bằng 0', 400));
    }
    if (Number(bidStep) < 1000) {
      return next(new AppError('Bước giá tối thiểu là 1.000 VNĐ', 400));
    }
    if (!endTime || new Date(endTime) <= new Date()) {
      return next(new AppError('Thời gian kết thúc phải lớn hơn thời gian hiện tại', 400));
    }

    const sellerId = req.user._id || req.user.id || req.user.userId;
    const uploadedImageUrl = req.file
      ? `/uploads/products/${req.file.filename}`
      : '';

    const product = await Product.create({
      name: name.trim(),
      description: description.trim(),
      imageUrl: uploadedImageUrl || imageUrl || imgaeUrl || '',
      startingPrice: Number(startingPrice),
      bidStep: Number(bidStep),
      endTime,
      sellerId,
    });

    res.status(201).json({
      success: true,
      message: 'Đăng bán sản phẩm thành công! Vui lòng chờ Admin duyệt.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/products/:id — Lấy chi tiết 1 sản phẩm (TV2)
const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).populate(
      'sellerId',
      'fullName email phone'
    );

    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    if (product.status === 'active' && new Date(product.endTime) <= new Date()) {
      const hasBids = await Bid.exists({ productId: product._id });
      product.status = hasBids ? 'sold' : 'expired';
      await product.save();
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// [PUT] /api/products/:id — Cập nhật sản phẩm (TV2)
const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    const currentUserId = req.user._id || req.user.id || req.user.userId;
    const isOwner = product.sellerId.toString() === currentUserId.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return next(new AppError('Bạn không có quyền chỉnh sửa sản phẩm này', 403));
    }

    if (req.body.endTime && new Date(req.body.endTime) <= new Date()) {
      return next(new AppError('Thời gian kết thúc phải lớn hơn thời điểm hiện tại', 400));
    }

    const updatePayload = { ...req.body };
    if (!isAdmin) {
      delete updatePayload.status;
      delete updatePayload.sellerId;
      delete updatePayload.currentPrice;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updatePayload,
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Cập nhật sản phẩm thành công!',
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/products/:id — Xóa sản phẩm (TV2)
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return next(new AppError('Không tìm thấy sản phẩm', 404));
    }

    const currentUserId = req.user._id || req.user.id || req.user.userId;
    const isOwner = product.sellerId.toString() === currentUserId.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return next(new AppError('Bạn không có quyền xóa sản phẩm này', 403));
    }

    await Promise.all([
      Product.findByIdAndDelete(req.params.id),
      Bid.deleteMany({ productId: req.params.id }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Xóa sản phẩm thành công!',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
  syncExpiredProducts,
};