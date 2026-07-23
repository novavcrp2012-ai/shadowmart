const express = require('express');
const router = express.Router();
const { receiveWebhook } = require('../controllers/webhookController');
const { apiLimiter } = require('../middleware/rateLimiter');

// No JWT/API-key auth here — authenticity is verified via HMAC signature instead
router.post('/', apiLimiter, receiveWebhook);

module.exports = router;
