const express = require('express');
const router = express.Router();
const {
  getProducts,
  getDeals,
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { uploadProductImage } = require('../middlewares/uploadMiddleware');

// GET /api/products — Lấy danh sách sản phẩm, tìm kiếm, lọc & phân trang (TV4)
router.get('/', getProducts);

// GET /api/products/deals — Danh sách sản phẩm "Giá tốt" (phải đặt trước /:id)
router.get('/deals', getDeals);

// GET /api/products/:id — Lấy chi tiết một sản phẩm (TV2)
router.get('/:id', getProductById);

// POST /api/products — Đăng bán sản phẩm mới (TV2)
router.post('/', verifyToken, uploadProductImage, createProduct);

// PUT /api/products/:id — Sửa sản phẩm (TV2)
router.put('/:id', verifyToken, updateProduct);

// DELETE /api/products/:id — Xóa sản phẩm (TV2)
router.delete('/:id', verifyToken, deleteProduct);

module.exports = router;