const mongoose = require('mongoose');

let connectionPromise;

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('Thiếu MONGO_URI trong môi trường triển khai');
  }

  if (mongoose.connection.readyState === 1) return mongoose;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI)
      .then(() => {
        console.log(`MongoDB Connected: ${mongoose.connection.host}`);
        return mongoose;
      })
      .catch((error) => {
        connectionPromise = null;
        if (error.name === 'MongoServerError' && (error.code === 8000 || /auth/i.test(error.message))) {
          console.error('Lỗi xác thực MongoDB: kiểm tra Database User, password URL-encoded và Network Access.');
        }
        throw error;
      });
  }
  return connectionPromise;
};

module.exports = connectDB;
