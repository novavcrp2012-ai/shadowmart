/**
 * Multer setup for product image uploads.
 * Uses in-memory storage (not disk) so the SAME middleware works whether
 * the file ends up saved to local disk (self-hosted) or uploaded to
 * Vercel Blob storage (Vercel deployment, whose filesystem is read-only
 * / ephemeral). See services/imageUploadService.js for where the actual
 * persisted URL is decided.
 */
const multer = require('multer');
const path = require('path');

const allowedTypes = /jpeg|jpg|png|webp|gif/;

function fileFilter(req, file, cb) {
  const extOk = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimeOk = allowedTypes.test(file.mimetype);
  if (extOk && mimeOk) return cb(null, true);
  cb(new Error('Only image files (jpg, png, webp, gif) are allowed'));
}

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

module.exports = upload;

