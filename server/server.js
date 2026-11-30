require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { errorHandler, AppError } = require('./middlewares/errorMiddleware');

// Import Routes của cả 4 thành viên
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const productRoutes = require('./routes/productRoutes');
const bidRoutes = require('./routes/bidRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Kết nối MongoDB
connectDB();

// Middlewares cơ bản
app.use(cors());
app.use(express.json());

// Khai báo Routes toàn hệ thống
app.use('/api/auth', authRoutes);           // TV1: Đăng ký / Đăng nhập
app.use('/api/dashboard', dashboardRoutes); // TV1: Trang quản lý cá nhân
app.use('/api/products', productRoutes);    // TV2 + TV4: Sản phẩm & Tìm kiếm
app.use('/api/bids', bidRoutes);            // TV3: Đặt giá & Lịch sử trả giá
app.use('/api/admin', adminRoutes);         // TV4: Quản trị & Kiểm duyệt

// Bắt lỗi đường dẫn không tồn tại (404)
app.use((req, res, next) => {
  next(new AppError(`Không tìm thấy đường dẫn ${req.originalUrl}`, 404));
});

// Middleware xử lý lỗi tập trung
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});