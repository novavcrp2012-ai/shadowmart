const express = require('express');
const router = express.Router();
const { register, login, me } = require('../controllers/authController');
const authenticateJWT = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', authenticateJWT, me);

module.exports = router;
