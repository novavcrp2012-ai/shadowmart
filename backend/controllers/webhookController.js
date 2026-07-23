const crypto = require('crypto');
const OrderModel = require('../models/orderModel');
const { markOrderPaid } = require('../services/paymentService');

/**
 * POST /api/webhook
 * Generic incoming webhook receiver — e.g. if you later integrate a formal
 * payment gateway/PSP that can call back into this system directly instead
 * of (or in addition to) the Gmail IMAP auto-verification flow.
 *
 * Expects a signed payload (X-Webhook-Signature header) so we can trust it.
 * Body example:
 *   { "event": "payment.success", "order_id": "ORD123456", "amount": 80,
 *     "utr": "126561907038", "status": "PAID" }
 */
async function receiveWebhook(req, res) {
  try {
    const signature = req.headers['x-webhook-signature'];
    const secret = process.env.WEBHOOK_SECRET || 'default_secret';

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (!signature || signature !== expectedSignature) {
      return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
    }

    const { event, order_id: orderId, amount, utr, transaction_id: transactionId } = req.body;

    if (event !== 'payment.success') {
      return res.json({ success: true, message: 'Event ignored (not payment.success)' });
    }

    const order = await OrderModel.findByOrderId(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const result = await markOrderPaid({
      orderId,
      amount: amount || order.amount,
      utr,
      transactionId,
      source: 'WEBHOOK',
    });

    return res.json({ success: true, message: 'Webhook processed', data: result.order });
  } catch (err) {
    console.error('Receive webhook error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = { receiveWebhook };
