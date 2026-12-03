const express = require('express');
const router = express.Router();
const { getUserDashboard, updateProfile } = require('../controllers/dashboardController');
const { verifyToken } = require('../middlewares/authMiddleware');

router.get('/', verifyToken, getUserDashboard);
router.put('/profile', verifyToken, updateProfile);

module.exports = router;