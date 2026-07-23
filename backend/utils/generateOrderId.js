/**
 * Generates unique, human-friendly order IDs like: ORD7F3A9C2E
 */
const crypto = require('crypto');

function generateOrderId() {
  const random = crypto.randomBytes(5).toString('hex').toUpperCase(); // 10 hex chars
  return `ORD${random}`;
}

module.exports = generateOrderId;
