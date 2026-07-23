const express = require('express');
const router = express.Router();
const { createOrder, getOrder, listOrders, getStats } = require('../controllers/orderController');
const { authenticateJWTOrApiKey } = require('../middleware/apiKey');
const { apiLimiter } = require('../middleware/rateLimiter');

// All order routes accept either a dashboard JWT or a merchant API key
router.post('/create', apiLimiter, authenticateJWTOrApiKey, createOrder);
router.get('/stats/summary', authenticateJWTOrApiKey, getStats);
router.get('/:id', authenticateJWTOrApiKey, getOrder);
router.get('/', authenticateJWTOrApiKey, listOrders);

module.exports = router;
