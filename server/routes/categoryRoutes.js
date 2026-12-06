const express = require('express');
const router = express.Router();
const { getCategories } = require('../controllers/categoryController');

// GET /api/categories — Danh sách danh mục công khai kèm số lượng sản phẩm
router.get('/', getCategories);

module.exports = router;
