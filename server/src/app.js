const express = require('express');
const cors = require('cors');
const path = require('path');
const { timingSafeEqual } = require('crypto');
const connectDB = require('../config/db');
const { errorHandler, AppError } = require('../middlewares/errorMiddleware');
const { syncExpiredProducts } = require('../controllers/productController');

const authRoutes = require('../routes/authRoutes');
const dashboardRoutes = require('../routes/dashboardRoutes');
const productRoutes = require('../routes/productRoutes');
const bidRoutes = require('../routes/bidRoutes');
const adminRoutes = require('../routes/adminRoutes');
const categoryRoutes = require('../routes/categoryRoutes');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use(async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/api/cron/expire-auctions', async (req, res, next) => {
  const secret = process.env.CRON_SECRET;
  const authorization = req.get('authorization') || '';
  const expected = secret ? `Bearer ${secret}` : '';
  const providedBuffer = Buffer.from(authorization);
  const expectedBuffer = Buffer.from(expected);

  if (!secret) {
    return next(new AppError('CRON_SECRET chưa được cấu hình', 503));
  }
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return next(new AppError('Không có quyền chạy tác vụ này', 401));
  }

  try {
    await syncExpiredProducts();
    res.status(200).json({ success: true, message: 'Đã đồng bộ các phiên đấu giá hết hạn' });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/bids', bidRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, _res, next) => {
  next(new AppError(`Không tìm thấy đường dẫn ${req.originalUrl}`, 404));
});

app.use(errorHandler);

module.exports = app;
