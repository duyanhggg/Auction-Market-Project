require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./config/db');
const { syncExpiredProducts } = require('./controllers/productController');

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server đang chạy tại http://localhost:${PORT}`);
      });

      setInterval(() => {
        syncExpiredProducts().catch((error) => {
          console.error('Không thể tự động đồng bộ phiên đấu giá:', error.message);
        });
      }, 30 * 1000);
    })
    .catch((error) => {
      console.error(`Không thể khởi động server: ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = app;
