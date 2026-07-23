const express = require('express');
const router = express.Router();
const store = require('../controllers/storeController');
const authenticateJWT = require('../middleware/auth');
const requireAdmin = require('../middleware/requireAdmin');
const upload = require('../middleware/upload');
const { apiLimiter } = require('../middleware/rateLimiter');

// ============================================================
// ADMIN ROUTES (JWT + admin role required)
// ============================================================
router.post('/admin/categories', authenticateJWT, requireAdmin, store.createCategory);
router.get('/admin/categories', authenticateJWT, requireAdmin, store.listCategoriesAdmin);
router.put('/admin/categories/:id', authenticateJWT, requireAdmin, store.updateCategory);
router.delete('/admin/categories/:id', authenticateJWT, requireAdmin, store.deleteCategory);

router.post('/admin/products', authenticateJWT, requireAdmin, upload.single('image'), store.createProduct);
router.get('/admin/products', authenticateJWT, requireAdmin, store.listProductsAdmin);
router.put('/admin/products/:id', authenticateJWT, requireAdmin, upload.single('image'), store.updateProduct);
router.delete('/admin/products/:id', authenticateJWT, requireAdmin, store.deleteProduct);

router.post('/admin/products/:id/stock', authenticateJWT, requireAdmin, store.addStock);
router.get('/admin/products/:id/stock', authenticateJWT, requireAdmin, store.listStock);
router.delete('/admin/stock/:stockId', authenticateJWT, requireAdmin, store.deleteStockUnit);

// ============================================================
// PUBLIC ROUTES (storefront — no login required)
// ============================================================
router.get('/categories', store.listCategoriesPublic);
router.get('/products', store.listProductsPublic);
router.get('/products/:id', store.getProductPublic);
router.post('/checkout', apiLimiter, store.checkout);
router.get('/orders/:orderId', store.getPublicOrder);

module.exports = router;
