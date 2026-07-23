/**
 * paymentService.js
 * Central place that marks an order PAID, records the transaction,
 * emits a real-time Socket.IO event, and fires the merchant webhook.
 * Used by both the manual /api/payment/verify endpoint and the
 * automatic Gmail IMAP verifier.
 */
const OrderModel = require('../models/orderModel');
const TransactionModel = require('../models/transactionModel');
const UserModel = require('../models/userModel');
const OrderItemModel = require('../models/orderItemModel');
const ProductStockModel = require('../models/productStockModel');
const { getIO } = require('../config/socket');
const { sendWebhook } = require('./webhookService');

/**
 * @param {object} params
 * @param {string} params.orderId
 * @param {number} params.amount
 * @param {string} [params.utr]
 * @param {string} [params.transactionId]
 * @param {string} [params.senderName]
 * @param {'EMAIL_AUTO'|'MANUAL'|'WEBHOOK'|'API'} params.source
 * @param {string} [params.rawEmailSnippet]
 */
async function markOrderPaid({ orderId, amount, utr, transactionId, senderName, source, rawEmailSnippet }) {
  const order = await OrderModel.findByOrderId(orderId);
  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  if (order.status === 'PAID') {
    return { alreadyPaid: true, order };
  }

  const paidAt = new Date();

  // 1. Record the transaction
  await TransactionModel.create({
    orderId,
    utr,
    transactionId,
    amount,
    senderName,
    source,
    rawEmailSnippet,
    status: 'SUCCESS',
    paidAt,
  });

  // 2. Update order status
  await OrderModel.updateStatus(orderId, 'PAID', paidAt);

  const updatedOrder = await OrderModel.findByOrderId(orderId);

  // 2b. STORE orders: automatically claim + deliver stock units (license
  // keys / codes) for every line item now that payment is confirmed.
  let deliveredItems = [];
  if (updatedOrder.order_type === 'STORE') {
    deliveredItems = await deliverStockForOrder(orderId);
  }

  // 3. Emit real-time update to dashboard + storefront clients
  try {
    const io = getIO();
    io.emit('order:updated', updatedOrder);
    io.emit('payment:success', {
      order_id: orderId,
      amount,
      utr,
      status: 'PAID',
    });
    if (deliveredItems.length > 0) {
      io.emit('order:delivered', { order_id: orderId, items: deliveredItems });
    }
  } catch (e) {
    console.warn('Socket.IO not available:', e.message);
  }

  // 4. Fire merchant webhook (per-user webhook URL, fallback to global env var)
  const merchant = await UserModel.findById(order.user_id);
  const targetUrl = merchant?.webhook_url || process.env.MERCHANT_WEBHOOK_URL;

  sendWebhook(targetUrl, {
    event: 'payment.success',
    order_id: orderId,
    amount: Number(amount),
    utr: utr || null,
    transaction_id: transactionId || null,
    status: 'PAID',
  }).catch((e) => console.error('Webhook dispatch error:', e.message));

  return { alreadyPaid: false, order: updatedOrder, deliveredItems };
}

/**
 * For a STORE order, claims the required quantity of AVAILABLE stock
 * units for each purchased product and links them to this order.
 * Uses row-level locking (see ProductStockModel.claimStockForOrder) so
 * concurrent checkouts can never be handed the same code twice.
 *
 * If a product runs out of stock mid-flight (e.g. two people bought the
 * last unit at the same time), that line item is skipped and logged —
 * the merchant/admin can top up stock and manually re-trigger delivery
 * via the admin dashboard rather than the customer being silently stuck.
 */
async function deliverStockForOrder(orderId) {
  const items = await OrderItemModel.findByOrderId(orderId);
  const delivered = [];

  for (const item of items) {
    try {
      const claimed = await ProductStockModel.claimStockForOrder(item.product_id, item.quantity, orderId);
      delivered.push({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        codes: claimed.map((c) => c.content),
      });
    } catch (err) {
      console.error(`⚠️  Stock delivery failed for order ${orderId}, product ${item.product_id}:`, err.message);
      delivered.push({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        codes: [],
        error: 'Out of stock — awaiting manual fulfillment by admin',
      });
    }
  }

  return delivered;
}

module.exports = { markOrderPaid, deliverStockForOrder };
