const express = require('express');
const router = express.Router();
const {
  getUserDashboard,
  updateProfile,
} = require('../controllers/dashboardController');
const { verifyToken } = require('../middlewares/authMiddleware');

router.use(verifyToken);

router.get('/', getUserDashboard);
router.put('/profile', updateProfile);

module.exports = router;

