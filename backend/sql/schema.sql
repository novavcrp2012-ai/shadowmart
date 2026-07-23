-- ============================================================
-- UPI Payment Collection System - MySQL Schema
-- ============================================================
CREATE DATABASE IF NOT EXISTS upi_payments
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE upi_payments;

-- ------------------------------------------------------------
-- USERS (merchants / dashboard admins)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(150) NOT NULL,
  email         VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  api_key       VARCHAR(64) NOT NULL UNIQUE,
  role          ENUM('admin', 'merchant') NOT NULL DEFAULT 'merchant',
  webhook_url   VARCHAR(500) DEFAULT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- ORDERS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_id        VARCHAR(40) NOT NULL UNIQUE,      -- e.g. ORD1A2B3C4D
  user_id         INT NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  currency        VARCHAR(10) NOT NULL DEFAULT 'INR',
  payment_method  ENUM('FAMPAY', 'UPI_QR', 'UPI_LINK') NOT NULL DEFAULT 'UPI_QR',
  order_type      ENUM('PAYMENT_LINK','STORE') NOT NULL DEFAULT 'PAYMENT_LINK',
  payee_vpa       VARCHAR(150) NOT NULL,
  payee_name      VARCHAR(150) NOT NULL,
  upi_link        VARCHAR(500) NOT NULL,
  qr_code_base64  LONGTEXT,                          -- data:image/png;base64,...
  status          ENUM('PENDING','PAID','FAILED','EXPIRED') NOT NULL DEFAULT 'PENDING',
  note            VARCHAR(255) DEFAULT NULL,
  customer_name   VARCHAR(150) DEFAULT NULL,
  customer_email  VARCHAR(191) DEFAULT NULL,
  customer_phone  VARCHAR(20) DEFAULT NULL,
  expires_at      DATETIME DEFAULT NULL,
  paid_at         DATETIME DEFAULT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_orders_status (status),
  INDEX idx_orders_created (created_at)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TRANSACTIONS (actual payment confirmations, from email or manual verify)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_id        VARCHAR(40) NOT NULL,
  utr             VARCHAR(50) DEFAULT NULL,          -- Unique Transaction Reference
  transaction_id  VARCHAR(100) DEFAULT NULL,         -- bank/app transaction id
  amount          DECIMAL(12,2) NOT NULL,
  sender_name     VARCHAR(150) DEFAULT NULL,
  source          ENUM('EMAIL_AUTO','MANUAL','WEBHOOK','API') NOT NULL DEFAULT 'MANUAL',
  raw_email_snippet TEXT DEFAULT NULL,
  status          ENUM('SUCCESS','FAILED') NOT NULL DEFAULT 'SUCCESS',
  paid_at         DATETIME DEFAULT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_txn_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  INDEX idx_txn_utr (utr),
  INDEX idx_txn_order (order_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- CATEGORIES (product categories, admin-managed)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  slug        VARCHAR(170) NOT NULL UNIQUE,
  description VARCHAR(500) DEFAULT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- PRODUCTS (digital store items, admin-managed)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  category_id  INT DEFAULT NULL,
  name         VARCHAR(200) NOT NULL,
  slug         VARCHAR(220) NOT NULL UNIQUE,
  description  TEXT DEFAULT NULL,
  price        DECIMAL(12,2) NOT NULL,
  image_url    VARCHAR(500) DEFAULT NULL,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  INDEX idx_products_category (category_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- PRODUCT_STOCK (individual redeemable units admin adds, e.g. a
-- license key / code / redeem link — one row = one sellable unit)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_stock (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  product_id       INT NOT NULL,
  content          TEXT NOT NULL,               -- the actual key/code/link delivered to buyer
  status           ENUM('AVAILABLE','SOLD') NOT NULL DEFAULT 'AVAILABLE',
  order_id         VARCHAR(40) DEFAULT NULL,     -- set once sold
  sold_at          DATETIME DEFAULT NULL,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_stock_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_stock_product_status (product_id, status)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- ORDER_ITEMS (line items for store checkout orders — links an
-- `orders` row, which already handles UPI payment/QR, to products)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      VARCHAR(40) NOT NULL,
  product_id    INT NOT NULL,
  product_name  VARCHAR(200) NOT NULL,   -- snapshot at time of purchase
  unit_price    DECIMAL(12,2) NOT NULL,  -- snapshot at time of purchase
  quantity      INT NOT NULL DEFAULT 1,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id),
  INDEX idx_order_items_order (order_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- WEBHOOKS (outgoing webhook delivery log)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhooks (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  order_id        VARCHAR(40) NOT NULL,
  event           VARCHAR(50) NOT NULL,              -- e.g. payment.success
  target_url      VARCHAR(500) NOT NULL,
  payload         JSON NOT NULL,
  status_code     INT DEFAULT NULL,
  response_body   TEXT DEFAULT NULL,
  attempt_count   INT NOT NULL DEFAULT 0,
  delivered       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_webhook_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  INDEX idx_webhook_order (order_id)
) ENGINE=InnoDB;
