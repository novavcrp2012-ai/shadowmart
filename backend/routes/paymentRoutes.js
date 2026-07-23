const express = require('express');
const router = express.Router();
const { verifyPayment, searchByUtr } = require('../controllers/paymentController');
const { authenticateJWTOrApiKey } = require('../middleware/apiKey');
const { apiLimiter } = require('../middleware/rateLimiter');

router.post('/verify', apiLimiter, authenticateJWTOrApiKey, verifyPayment);
router.get('/search', authenticateJWTOrApiKey, searchByUtr);

module.exports = router;
