const OrderModel = require('../models/orderModel');
const generateOrderId = require('../utils/generateOrderId');
const buildUpiLink = require('../utils/upi');
const generateQrCodeBase64 = require('../utils/qrcode');

/**
 * POST /api/orders/create
 * Body: { amount, paymentMethod: 'FAMPAY'|'UPI_QR'|'UPI_LINK', note, customerName, customerEmail, customerPhone, expiresInMinutes }
 */
async function createOrder(req, res) {
  try {
    const {
      amount,
      paymentMethod = 'UPI_QR',
      note,
      customerName,
      customerEmail,
      customerPhone,
      expiresInMinutes,
    } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'A valid positive amount is required' });
    }

    const allowedMethods = ['FAMPAY', 'UPI_QR', 'UPI_LINK'];
    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: `paymentMethod must be one of ${allowedMethods.join(', ')}` });
    }

    const orderId = generateOrderId();
    const payeeVpa = process.env.UPI_PAYEE_VPA || 'myupi@fam';
    const payeeName = process.env.UPI_PAYEE_NAME || 'MyApp';

    // The order_id is embedded as the transaction note (`tn`) so we can
    // match the payment back to this order from the confirmation email.
    const upiLink = buildUpiLink({ payeeVpa, payeeName, amount, orderId });
    const qrCodeBase64 = await generateQrCodeBase64(upiLink);

    const expiresAt = expiresInMinutes
      ? new Date(Date.now() + Number(expiresInMinutes) * 60 * 1000)
      : null;

    await OrderModel.create({
      orderId,
      userId: req.user.id,
      amount,
      currency: 'INR',
      paymentMethod,
      payeeVpa,
      payeeName,
      upiLink,
      qrCodeBase64,
      note,
      customerName,
      customerEmail,
      customerPhone,
      expiresAt,
    });

    const order = await OrderModel.findByOrderId(orderId);

    return res.status(201).json({ success: true, data: order });
  } catch (err) {
    console.error('Create order error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * GET /api/orders/:id
 * :id can be the order_id (e.g. ORD7F3A9C2E)
 */
async function getOrder(req, res) {
  try {
    const order = await OrderModel.findByOrderId(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Basic ownership check — merchants can only view their own orders
    if (order.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    return res.json({ success: true, data: order });
  } catch (err) {
    console.error('Get order error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * GET /api/orders
 * Query params: status, search, limit, offset
 */
async function listOrders(req, res) {
  try {
    const { status, search, limit, offset } = req.query;
    const orders = await OrderModel.listByUser(req.user.id, { status, search, limit, offset });
    return res.json({ success: true, data: orders });
  } catch (err) {
    console.error('List orders error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

/**
 * GET /api/orders/stats/summary
 * Dashboard summary counts.
 */
async function getStats(req, res) {
  try {
    const stats = await OrderModel.getStats(req.user.id);
    return res.json({ success: true, data: stats });
  } catch (err) {
    console.error('Get stats error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = { createOrder, getOrder, listOrders, getStats };
