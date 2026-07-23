/**
 * imageUploadService.js
 * ------------------------------------------------------------------
 * Persists an uploaded product image buffer (from multer memoryStorage)
 * and returns a public URL to store on the product row.
 *
 * - On Vercel (or anywhere BLOB_READ_WRITE_TOKEN is set): uploads to
 *   Vercel Blob storage, which returns a permanent public URL. This is
 *   required on Vercel because the function filesystem is read-only /
 *   wiped between invocations — writing to backend/uploads would work
 *   for the current request only and vanish immediately after.
 * - Otherwise (self-hosted): writes the file to backend/uploads/products
 *   and returns a local `/uploads/products/<filename>` path, served by
 *   the express.static route in app.js.
 * ------------------------------------------------------------------
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

function randomFilename(originalname) {
  const unique = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalname).toLowerCase();
  return `${Date.now()}-${unique}${ext}`;
}

async function saveProductImage(file) {
  if (!file) return null;

  const filename = randomFilename(file.originalname);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    // ---- Vercel Blob storage (works on Vercel and locally if you set the token) ----
    const { put } = require('@vercel/blob');
    const blob = await put(`products/${filename}`, file.buffer, {
      access: 'public',
      contentType: file.mimetype,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return blob.url; // permanent public URL, e.g. https://<store>.public.blob.vercel-storage.com/products/...
  }

  // ---- Local disk fallback (self-hosted only — NOT persistent on Vercel) ----
  const uploadDir = path.join(__dirname, '..', 'uploads', 'products');
  fs.mkdirSync(uploadDir, { recursive: true });
  fs.writeFileSync(path.join(uploadDir, filename), file.buffer);
  return `/uploads/products/${filename}`;
}

module.exports = { saveProductImage };
