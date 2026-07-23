/**
 * storeController.js
 * ------------------------------------------------------------------
 * Admin-managed digital storefront: categories, products (name, price,
 * description, image) and stock (the actual keys/codes/links admin adds
 * for each product). Customers browse publicly and check out without
 * logging in; payment reuses the existing UPI order/QR/IMAP-verification
 * flow. The moment an order's payment is confirmed, `paymentService`
 * automatically claims stock units and delivers them to the buyer.
 * ------------------------------------------------------------------
 */
const slugify = require('slugify');
const CategoryModel = require('../models/categoryModel');
const ProductModel = require('../models/productModel');
const ProductStockModel = require('../models/productStockModel');
const OrderModel = require('../models/orderModel');
const OrderItemModel = require('../models/orderItemModel');
const UserModel = require('../models/userModel');
const generateOrderId = require('../utils/generateOrderId');
const buildUpiLink = require('../utils/upi');
const generateQrCodeBase64 = require('../utils/qrcode');
const { saveProductImage } = require('../services/imageUploadService');

function makeSlug(name) {
  return `${slugify(name, { lower: true, strict: true })}-${Date.now().toString(36)}`;
}

// ============================================================
// ADMIN: Categories
// ============================================================
async function createCategory(req, res) {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'name is required' });

    const slug = makeSlug(name);
    const id = await CategoryModel.create({ name, slug, description });
    const category = await CategoryModel.findById(id);
    return res.status(201).json({ success: true, data: category });
  } catch (err) {
    console.error('Create category error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function listCategoriesAdmin(req, res) {
  try {
    const categories = await CategoryModel.findAll();
    return res.json({ success: true, data: categories });
  } catch (err) {
    console.error('List categories error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function updateCategory(req, res) {
  try {
    const { name, description, isActive } = req.body;
    await CategoryModel.update(req.params.id, { name, description, isActive });
    const category = await CategoryModel.findById(req.params.id);
    return res.json({ success: true, data: category });
  } catch (err) {
    console.error('Update category error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function deleteCategory(req, res) {
  try {
    await CategoryModel.remove(req.params.id);
    return res.json({ success: true, message: 'Category deleted' });
  } catch (err) {
    console.error('Delete category error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

// ============================================================
// ADMIN: Products
// ============================================================
async function createProduct(req, res) {
  try {
    const { name, price, description, categoryId } = req.body;
    if (!name || !price) {
      return res.status(400).json({ success: false, message: 'name and price are required' });
    }

    const slug = makeSlug(name);
    const imageUrl = req.file ? await saveProductImage(req.file) : (req.body.imageUrl || null);

    const id = await ProductModel.create({
      categoryId: categoryId || null,
      name,
      slug,
      description,
      price: Number(price),
      imageUrl,
    });

    const product = await ProductModel.findById(id);
    return res.status(201).json({ success: true, data: product });
  } catch (err) {
    console.error('Create product error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function updateProduct(req, res) {
  try {
    const { name, price, description, categoryId, isActive } = req.body;
    const imageUrl = req.file ? await saveProductImage(req.file) : req.body.imageUrl;

    await ProductModel.update(req.params.id, {
      categoryId,
      name,
      description,
      price: price ? Number(price) : undefined,
      imageUrl,
      isActive,
    });

    const product = await ProductModel.findById(req.params.id);
    return res.json({ success: true, data: product });
  } catch (err) {
    console.error('Update product error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function deleteProduct(req, res) {
  try {
    await ProductModel.remove(req.params.id);
    return res.json({ success: true, message: 'Product deleted' });
  } catch (err) {
    console.error('Delete product error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function listProductsAdmin(req, res) {
  try {
    const { categoryId, search } = req.query;
    const products = await ProductModel.findAll({ categoryId, search });
    return res.json({ success: true, data: products });
  } catch (err) {
    console.error('List products (admin) error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

// ============================================================
// ADMIN: Stock
// ============================================================
async function addStock(req, res) {
  try {
    const productId = req.params.id;
    const { lines } = req.body; // array of strings, or newline-separated string

    let entries = lines;
    if (typeof lines === 'string') {
      entries = lines.split('\n').map((l) => l.trim()).filter(Boolean);
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ success: false, message: 'Provide `lines` as an array or newline-separated string of stock codes' });
    }

    const product = await ProductModel.findById(productId);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const added = await ProductStockModel.bulkAdd(productId, entries);
    const available = await ProductStockModel.countAvailable(productId);

    return res.status(201).json({ success: true, message: `${added} stock unit(s) added`, data: { added, available } });
  } catch (err) {
    console.error('Add stock error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function listStock(req, res) {
  try {
    const { status } = req.query;
    const stock = await ProductStockModel.listByProduct(req.params.id, { status });
    return res.json({ success: true, data: stock });
  } catch (err) {
    console.error('List stock error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function deleteStockUnit(req, res) {
  try {
    await ProductStockModel.remove(req.params.stockId);
    return res.json({ success: true, message: 'Stock unit removed (only unsold units can be removed)' });
  } catch (err) {
    console.error('Delete stock unit error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

// ============================================================
// PUBLIC: Storefront browsing
// ============================================================
async function listCategoriesPublic(req, res) {
  try {
    const categories = await CategoryModel.findAll({ activeOnly: true });
    return res.json({ success: true, data: categories });
  } catch (err) {
    console.error('Public list categories error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function listProductsPublic(req, res) {
  try {
    const { categoryId, search } = req.query;
    const products = await ProductModel.findAll({ categoryId, search, activeOnly: true });
    // Hide raw stock content, only expose whether it's in stock
    const sanitized = products.map((p) => ({ ...p, in_stock: p.stock_count > 0 }));
    return res.json({ success: true, data: sanitized });
  } catch (err) {
    console.error('Public list products error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

async function getProductPublic(req, res) {
  try {
    const product = await ProductModel.findById(req.params.id);
    if (!product || !product.is_active) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    return res.json({ success: true, data: { ...product, in_stock: product.stock_count > 0 } });
  } catch (err) {
    console.error('Public get product error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

// ============================================================
// PUBLIC: Checkout
// ============================================================

/**
 * Resolves which merchant account "owns" the storefront — i.e. whose UPI
 * VPA/QR the customer pays into. Configure STORE_OWNER_EMAIL in .env;
 * falls back to the first admin account found.
 */
async function resolveStoreOwner() {
  if (process.env.STORE_OWNER_EMAIL) {
    const owner = await UserModel.findByEmail(process.env.STORE_OWNER_EMAIL);
    if (owner) return owner;
  }
  // Fallback: the seeded default admin
  const fallback = await UserModel.findByEmail('admin@example.com');
  if (fallback) return fallback;
  throw new Error('No store owner account configured. Set STORE_OWNER_EMAIL in .env.');
}

/**
 * POST /api/store/checkout
 * Body: { items: [{ productId, quantity }], customerName, customerEmail, customerPhone, paymentMethod }
 * Creates a STORE-type order (reusing the existing UPI/QR payment flow).
 * Stock is only *reserved conceptually* here (soft-checked); it is
 * atomically claimed once payment is actually confirmed, avoiding
 * holding stock hostage for abandoned/never-paid carts.
 */
async function checkout(req, res) {
  try {
    const { items, customerName, customerEmail, customerPhone, paymentMethod = 'UPI_QR' } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'items must be a non-empty array of { productId, quantity }' });
    }

    let total = 0;
    const resolvedItems = [];

    for (const item of items) {
      const product = await ProductModel.findById(item.productId);
      if (!product || !product.is_active) {
        return res.status(400).json({ success: false, message: `Product ${item.productId} not found or inactive` });
      }
      const quantity = Math.max(1, Number(item.quantity) || 1);
      if (product.stock_count < quantity) {
        return res.status(409).json({ success: false, message: `"${product.name}" is out of stock` });
      }
      total += Number(product.price) * quantity;
      resolvedItems.push({ product, quantity });
    }

    const owner = await resolveStoreOwner();
    const orderId = generateOrderId();
    const payeeVpa = process.env.UPI_PAYEE_VPA || 'myupi@fam';
    const payeeName = process.env.UPI_PAYEE_NAME || 'MyApp';
    const upiLink = buildUpiLink({ payeeVpa, payeeName, amount: total, orderId });
    const qrCodeBase64 = await generateQrCodeBase64(upiLink);

    await OrderModel.create({
      orderId,
      userId: owner.id,
      amount: total,
      currency: 'INR',
      paymentMethod,
      orderType: 'STORE',
      payeeVpa,
      payeeName,
      upiLink,
      qrCodeBase64,
      note: 'Store purchase',
      customerName,
      customerEmail,
      customerPhone,
      expiresAt: null,
    });

    for (const { product, quantity } of resolvedItems) {
      await OrderItemModel.create({
        orderId,
        productId: product.id,
        productName: product.name,
        unitPrice: product.price,
        quantity,
      });
    }

    const order = await OrderModel.findByOrderId(orderId);
    const orderItems = await OrderItemModel.findByOrderId(orderId);

    return res.status(201).json({ success: true, data: { ...order, items: orderItems } });
  } catch (err) {
    console.error('Checkout error:', err);
    return res.status(500).json({ success: false, message: err.message || 'Internal server error' });
  }
}

/**
 * GET /api/store/orders/:orderId
 * Public order-status/receipt page for customers (no login) — the
 * random order_id itself acts as the access token, same pattern used by
 * most checkout-session-style payment flows. Returns delivered stock
 * codes once the order is PAID.
 */
async function getPublicOrder(req, res) {
  try {
    const order = await OrderModel.findByOrderId(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

    const items = await OrderItemModel.findByOrderId(order.order_id);
    let delivered = [];
    if (order.status === 'PAID') {
      delivered = await ProductStockModel.findByOrderId(order.order_id);
    }

    return res.json({
      success: true,
      data: {
        order_id: order.order_id,
        amount: order.amount,
        status: order.status,
        payment_method: order.payment_method,
        upi_link: order.upi_link,
        qr_code_base64: order.qr_code_base64,
        created_at: order.created_at,
        paid_at: order.paid_at,
        items,
        delivered_codes: delivered.map((d) => ({ product_name: d.product_name, content: d.content })),
      },
    });
  } catch (err) {
    console.error('Get public order error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

module.exports = {
  createCategory, listCategoriesAdmin, updateCategory, deleteCategory,
  createProduct, updateProduct, deleteProduct, listProductsAdmin,
  addStock, listStock, deleteStockUnit,
  listCategoriesPublic, listProductsPublic, getProductPublic,
  checkout, getPublicOrder,
};
