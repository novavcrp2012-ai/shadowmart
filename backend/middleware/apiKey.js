/**
 * API key middleware — used for server-to-server calls (e.g. an external
 * merchant backend creating an order) as an alternative to JWT dashboard auth.
 * Expects header: x-api-key: <key>
 */
const UserModel = require('../models/userModel');

async function authenticateApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return res.status(401).json({ success: false, message: 'Missing x-api-key header' });
  }

  try {
    const user = await UserModel.findByApiKey(apiKey);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid API key' });
    }
    req.apiUser = user; // full user row (merchant/admin)
    next();
  } catch (err) {
    console.error('API key auth error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * Combined auth: allows either a valid JWT (dashboard/browser) OR a valid
 * API key (server-to-server). Attaches req.user in either case.
 */
async function authenticateJWTOrApiKey(req, res, next) {
  const authHeader = req.headers.authorization;
  const apiKey = req.headers['x-api-key'];

  if (authHeader && authHeader.startsWith('Bearer ')) {
    return require('./auth')(req, res, next);
  }

  if (apiKey) {
    const user = await UserModel.findByApiKey(apiKey);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid API key' });
    }
    req.user = { id: user.id, email: user.email, role: user.role };
    return next();
  }

  return res.status(401).json({ success: false, message: 'Authentication required (JWT or API key)' });
}

module.exports = { authenticateApiKey, authenticateJWTOrApiKey };
