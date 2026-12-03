const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('Thiếu MONGO_URI trong file server/.env');
    }

    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    if (error.name === 'MongoServerError' && (error.code === 8000 || /auth/i.test(error.message))) {
      console.error(
        'Lỗi xác thực MongoDB (Bad Auth): kiểm tra Database User, mật khẩu trong MONGO_URI và mã hóa ký tự đặc biệt trong mật khẩu.'
      );
    } else {
      console.error(`Lỗi kết nối MongoDB: ${error.message}`);
    }
    process.exit(1);
  }
};

module.exports = connectDB;
