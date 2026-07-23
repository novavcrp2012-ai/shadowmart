/**
 * Restricts a route to users with role === 'admin'.
 * Must run AFTER authenticateJWT (or authenticateJWTOrApiKey) so req.user exists.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  next();
}

module.exports = requireAdmin;
