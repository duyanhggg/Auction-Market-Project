const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getAllProductsAdmin,
  updateProductStatus,
  deleteProductAdmin,
  getAllUsers,
  updateUserRole,
  deleteUserAdmin,
  closeProductEarly,
} = require('../controllers/adminController');
const { verifyToken, verifyAdmin } = require('../middlewares/authMiddleware');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');

// Bắt buộc đăng nhập và có quyền Admin cho toàn bộ API quản trị
router.use(verifyToken, verifyAdmin);

router.get('/stats', getDashboardStats);
router.get('/products', getAllProductsAdmin);
router.patch('/products/:id/status', updateProductStatus);
router.patch('/products/:id/close', closeProductEarly);
router.delete('/products/:id', deleteProductAdmin);
router.get('/users', getAllUsers);
router.patch('/users/:id/role', updateUserRole);
router.delete('/users/:id', deleteUserAdmin);

// Quản lý danh mục sản phẩm (Admin)
router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);

module.exports = router;