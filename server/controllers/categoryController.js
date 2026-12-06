const { AppError } = require('../middlewares/errorMiddleware');
const Category = require('../models/Category');
const Product = require('../models/Product');
const slugify = require('../utils/slugify');

// Danh mục mặc định của chợ đồ cũ, tự khởi tạo khi CSDL chưa có danh mục nào
const DEFAULT_CATEGORIES = [
  { name: 'Điện tử', slug: 'dien-tu', icon: '📱', description: 'Điện thoại, laptop, máy ảnh, thiết bị công nghệ', order: 1 },
  { name: 'Thời trang', slug: 'thoi-trang', icon: '👕', description: 'Quần áo, giày dép, túi xách, phụ kiện', order: 2 },
  { name: 'Xe cộ', slug: 'xe-co', icon: '🚲', description: 'Xe đạp, xe máy, phụ tùng và đồ chơi xe', order: 3 },
  { name: 'Đồ gia dụng', slug: 'do-gia-dung', icon: '🏠', description: 'Nội thất, đồ bếp, đồ dùng trong nhà', order: 4 },
  { name: 'Sách & Văn phòng', slug: 'sach-van-phong', icon: '📚', description: 'Sách, truyện, đồ dùng học tập, văn phòng phẩm', order: 5 },
  { name: 'Thể thao', slug: 'the-thao', icon: '⚽', description: 'Dụng cụ thể thao, xe đạp thể thao, đồ tập luyện', order: 6 },
  { name: 'Đồ sưu tầm', slug: 'do-suu-tam', icon: '🏺', description: 'Đồ cổ, đồng hồ, tem, tiền xu và vật phẩm sưu tầm', order: 7 },
  { name: 'Máy ảnh', slug: 'may-anh', icon: '📷', description: 'Máy ảnh film, máy ảnh số, ống kính và thiết bị quay phim', order: 8 },
  { name: 'Đồng hồ', slug: 'dong-ho', icon: '⌚', description: 'Đồng hồ cơ, đồng hồ thông minh, đồng hồ vintage', order: 9 },
  { name: 'Nhạc cụ', slug: 'nhac-cu', icon: '🎸', description: 'Guitar, piano, violin và thiết bị âm thanh', order: 10 },
  { name: 'Đồ chơi', slug: 'do-choi', icon: '🧸', description: 'Đồ chơi trẻ em, mô hình, board game', order: 11 },
  { name: 'Nội thất', slug: 'noi-that', icon: '🛋️', description: 'Bàn ghế, tủ, kệ và đồ trang trí nhà cửa', order: 12 },
  { name: 'Đồ bếp', slug: 'do-bep', icon: '🍳', description: 'Nồi chảo, máy bếp, dụng cụ nhà bếp', order: 13 },
  { name: 'Trang sức', slug: 'trang-suc', icon: '💍', description: 'Nhẫn, dây chuyền, bông tai và phụ kiện thời trang', order: 14 },
  { name: 'Phụ kiện', slug: 'phu-kien', icon: '🎒', description: 'Balo, ví, mũ, kính và phụ kiện công nghệ', order: 15 },
  { name: 'Khác', slug: 'khac', icon: '📦', description: 'Các mặt hàng đồ cũ khác', order: 99 },
];

const ensureDefaultCategories = async () => {
  const total = await Category.countDocuments();
  if (total === 0) {
    try {
      await Category.insertMany(DEFAULT_CATEGORIES);
    } catch (error) {
      // Hai request đồng thời cùng khởi tạo danh mục: bỏ qua lỗi trùng khóa
      if (error.code !== 11000) throw error;
    }

    // Đưa các sản phẩm cũ chưa có danh mục vào danh mục "Khác"
    const fallbackCategory = await Category.findOne({ slug: 'khac' });
    if (fallbackCategory) {
      await Product.updateMany(
        { $or: [{ categoryId: { $exists: false } }, { categoryId: null }] },
        { $set: { categoryId: fallbackCategory._id } }
      );
    }
  }
};

// [GET] /api/categories — Danh sách danh mục kèm số sản phẩm đang đấu giá
const getCategories = async (req, res, next) => {
  try {
    await ensureDefaultCategories();

    const categories = await Category.find().sort({ order: 1, name: 1 }).lean();

    const counts = await Product.aggregate([
      { $match: { status: 'active', categoryId: { $ne: null } } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((item) => [String(item._id), item.count]));
    const data = categories.map((category) => ({
      ...category,
      productCount: countMap.get(String(category._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    next(error);
  }
};

// [POST] /api/admin/categories — Thêm danh mục (Admin)
const createCategory = async (req, res, next) => {
  try {
    const { name, icon, description, order } = req.body;

    if (!name || !name.trim()) {
      return next(new AppError('Tên danh mục không được để trống', 400));
    }

    const normalizedName = name.trim();
    if (!slugify(normalizedName)) {
      return next(new AppError('Tên danh mục phải chứa chữ cái hoặc số', 400));
    }
    const existing = await Category.findOne({ name: normalizedName });
    if (existing) {
      return next(new AppError('Danh mục này đã tồn tại', 400));
    }

    const category = await Category.create({
      name: normalizedName,
      slug: slugify(normalizedName),
      icon: icon?.trim() || '📦',
      description: description?.trim() || '',
      order: Number(order) || 0,
    });

    res.status(201).json({
      success: true,
      message: 'Tạo danh mục thành công!',
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// [PUT] /api/admin/categories/:id — Sửa danh mục (Admin)
const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new AppError('Không tìm thấy danh mục', 404));
    }

    const { name, icon, description, order } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return next(new AppError('Tên danh mục không được để trống', 400));
      }
      const normalizedName = name.trim();
      if (!slugify(normalizedName)) {
        return next(new AppError('Tên danh mục phải chứa chữ cái hoặc số', 400));
      }
      const duplicated = await Category.findOne({
        _id: { $ne: category._id },
        name: normalizedName,
      });
      if (duplicated) {
        return next(new AppError('Danh mục này đã tồn tại', 400));
      }
      category.name = normalizedName;
      category.slug = slugify(normalizedName);
    }

    if (icon !== undefined) category.icon = icon.trim() || '📦';
    if (description !== undefined) category.description = description.trim();
    if (order !== undefined) category.order = Number(order) || 0;

    await category.save();

    res.status(200).json({
      success: true,
      message: 'Cập nhật danh mục thành công!',
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/admin/categories/:id — Xóa danh mục (Admin)
const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new AppError('Không tìm thấy danh mục', 404));
    }

    const productCount = await Product.countDocuments({ categoryId: category._id });
    if (productCount > 0) {
      return next(
        new AppError(
          `Không thể xóa danh mục "${category.name}" vì đang có ${productCount} sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước.`,
          400
        )
      );
    }

    await Category.findByIdAndDelete(category._id);

    res.status(200).json({
      success: true,
      message: `Đã xóa danh mục "${category.name}"`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  DEFAULT_CATEGORIES,
  ensureDefaultCategories,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
