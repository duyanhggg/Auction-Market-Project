const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');
const multer = require('multer');
const { put } = require('@vercel/blob');
const { AppError } = require('./errorMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowed[extension] || allowed[extension] !== file.mimetype) {
      return cb(new AppError('Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP', 400));
    }
    cb(null, true);
  },
}).single('image');

const uploadProductImage = (req, res, next) => {
  upload(req, res, async (uploadError) => {
    if (uploadError) return next(uploadError);
    if (!req.file) return next();

    try {
      const extension = path.extname(req.file.originalname).toLowerCase();
      const filename = `${Date.now()}-${crypto.randomUUID()}${extension}`;

      if (process.env.VERCEL) {
        if (!process.env.BLOB_READ_WRITE_TOKEN) {
          throw new AppError(
            'Chưa cấu hình Vercel Blob. Hãy kết nối Blob Storage và đặt BLOB_READ_WRITE_TOKEN.',
            503
          );
        }
        const blob = await put(`products/${filename}`, req.file.buffer, {
          access: 'public',
          contentType: req.file.mimetype,
        });
        req.file.url = blob.url;
      } else {
        const uploadDir = path.join(__dirname, '..', 'uploads', 'products');
        await fs.mkdir(uploadDir, { recursive: true });
        await fs.writeFile(path.join(uploadDir, filename), req.file.buffer);
        req.file.url = `/uploads/products/${filename}`;
      }

      next();
    } catch (error) {
      next(error);
    }
  });
};

module.exports = { uploadProductImage };
