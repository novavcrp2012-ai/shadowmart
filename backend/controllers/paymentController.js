const OrderModel = require('../models/orderModel');
const TransactionModel = require('../models/transactionModel');
const { markOrderPaid } = require('../services/paymentService');

/**
 * POST /api/payment/verify
 * Manually verify a payment (e.g. merchant/admin confirms it themselves,
 * or a customer submits their UTR/transaction ID for confirmation).
 *
 * Body (choose fields relevant to the order's payment_method):
 *   { orderId, utr }              -> for UPI_QR / UPI_LINK orders
 *   { orderId, transactionId }    -> for FAMPAY orders
 */
async function verifyPayment(req, res) {
  try {
    const { orderId, utr, transactionId, senderName } = req.body;

    if (!orderId) {
      return res.status(400).json({ success: false, message: 'orderId is required' });
    }
    if (!utr && !transactionId) {
      return res.status(400).json({ success: false, message: 'Provide utr (for UPI) or transactionId (for FamPay)' });
    }

    const order = await OrderModel.findByOrderId(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.status === 'PAID') {
      return res.json({ success: true, message: 'Order already marked as paid', data: order });
    }

    // Prevent reusing the same UTR/transaction ID across multiple orders
    if (utr) {
      const existing = await TransactionModel.findByUtr(utr);
      if (existing) {
        return res.status(409).json({ success: false, message: 'This UTR has already been used for another order' });
      }
    }
    if (transactionId) {
      const existing = await TransactionModel.findByTransactionId(transactionId);
      if (existing) {
        return res.status(409).json({ success: false, message: 'This transaction ID has already been used for another order' });
      }
    }

    const result = await markOrderPaid({
      orderId,
      amount: order.amount,
      utr,
      transactionId,
      senderName,
      source: 'MANUAL',
    });

    return res.json({ success: true, message: 'Payment verified and order marked as PAID', data: result.order });
  } catch (err) {
    console.error('Verify payment error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * GET /api/payment/search?utr=xxxx
 * Dashboard "Search by UTR" feature.
 */
async function searchByUtr(req, res) {
  try {
    const { utr } = req.query;
    if (!utr) {
      return res.status(400).json({ success: false, message: 'utr query param is required' });
    }
    const results = await TransactionModel.searchByUtr(req.user.id, utr);
    return res.json({ success: true, data: results });
  } catch (err) {
    console.error('Search by UTR error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = { verifyPayment, searchByUtr };
