/**
 * imapService.js
 * ------------------------------------------------------------------
 * Connects to Gmail via IMAP, polls the inbox on an interval (default
 * 15s), parses FamPay "payment received" emails, and matches them
 * against pending orders to auto-mark them PAID.
 *
 * Matching strategy (in priority order):
 *   1. If the "Purpose" field contains our order_id (e.g. "ORD7F3A9C2E"),
 *      match directly on order_id.
 *   2. Else, match by payment method:
 *        - FAMPAY orders  -> match pending order whose amount equals the
 *          email amount (since FamPay's own transaction ID has no direct
 *          link to our order_id unless echoed in Purpose).
 *        - UPI_QR/UPI_LINK orders -> same amount-based fallback, but the
 *          UTR is what's stored against the order once matched.
 *   3. If multiple pending orders share the same amount, the oldest
 *      matching pending order is used (first-in-first-matched) — for
 *      higher precision, encourage merchants to keep amounts distinct
 *      or rely on the order_id-in-purpose matching (step 1).
 *
 * IMPORTANT: Use a Gmail "App Password", not your real password:
 * https://myaccount.google.com/apppasswords
 * ------------------------------------------------------------------
 */
const Imap = require('imap');
const { simpleParser } = require('mailparser');
const { extractPlainText, parseFamPayEmail, extractOrderIdFromPurpose } = require('./emailParser');
const OrderModel = require('../models/orderModel');
const TransactionModel = require('../models/transactionModel');
const { markOrderPaid } = require('./paymentService');

let isPolling = false; // simple mutex to avoid overlapping poll cycles

function buildImapConnection() {
  return new Imap({
    user: process.env.GMAIL_USER,
    password: process.env.GMAIL_APP_PASSWORD,
    host: process.env.GMAIL_IMAP_HOST || 'imap.gmail.com',
    port: Number(process.env.GMAIL_IMAP_PORT) || 993,
    tls: true,
    tlsOptions: { rejectUnauthorized: false },
    authTimeout: 10000,
  });
}

/**
 * Fetches unseen emails from the inbox, parses them, and attempts to
 * match + mark orders as paid. Marks processed emails as \Seen so they
 * aren't reprocessed on the next poll.
 */
function pollInboxOnce() {
  return new Promise((resolve, reject) => {
    const imap = buildImapConnection();

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          imap.end();
          return reject(err);
        }

        // Only fetch unread emails to avoid re-processing the same messages
        imap.search(['UNSEEN'], (searchErr, results) => {
          if (searchErr) {
            imap.end();
            return reject(searchErr);
          }

          if (!results || results.length === 0) {
            imap.end();
            return resolve({ processed: 0 });
          }

          const fetch = imap.fetch(results, { bodies: '', markSeen: true });
          let processedCount = 0;
          const pending = [];

          fetch.on('message', (msg) => {
            const chunks = [];
            msg.on('body', (stream) => {
              stream.on('data', (chunk) => chunks.push(chunk));
            });
            msg.once('end', () => {
              const raw = Buffer.concat(chunks);
              pending.push(
                simpleParser(raw)
                  .then((parsedMail) => handleParsedEmail(parsedMail))
                  .then((matched) => {
                    if (matched) processedCount++;
                  })
                  .catch((e) => console.error('Error parsing email:', e.message))
              );
            });
          });

          fetch.once('error', (fetchErr) => {
            imap.end();
            reject(fetchErr);
          });

          fetch.once('end', () => {
            Promise.all(pending).then(() => {
              imap.end();
              resolve({ processed: processedCount });
            });
          });
        });
      });
    });

    imap.once('error', (err) => reject(err));
    imap.connect();
  });
}

/**
 * Given a fully parsed email (mailparser), extract payment details and
 * try to match + settle a pending order. Returns true if an order was
 * matched and marked paid.
 */
async function handleParsedEmail(parsedMail) {
  const subject = parsedMail.subject || '';
  const from = parsedMail.from?.text || '';

  // Basic sanity filter - only process emails that look like FamPay notifications.
  // Adjust this filter if your FamPay notification sender address differs.
  if (!/fampay/i.test(from) && !/successfully received/i.test(subject + ' ' + parsedMail.text)) {
    return false;
  }

  const bodyText = extractPlainText(parsedMail);
  const payment = parseFamPayEmail(bodyText);

  if (!payment) return false; // not a recognizable payment-received email

  console.log('📩 Parsed payment email:', {
    amount: payment.amount,
    transactionId: payment.transactionId,
    utr: payment.utr,
    senderName: payment.senderName,
  });

  // Avoid double-processing the same transaction if seen before
  if (payment.utr) {
    const existing = await TransactionModel.findByUtr(payment.utr);
    if (existing) {
      console.log('⏭️  UTR already recorded, skipping:', payment.utr);
      return false;
    }
  }
  if (payment.transactionId) {
    const existingTxn = await TransactionModel.findByTransactionId(payment.transactionId);
    if (existingTxn) {
      console.log('⏭️  Transaction ID already recorded, skipping:', payment.transactionId);
      return false;
    }
  }

  // Strategy 1: order_id echoed back in the Purpose field
  const orderIdFromPurpose = extractOrderIdFromPurpose(payment.purpose);
  let targetOrder = null;

  if (orderIdFromPurpose) {
    const order = await OrderModel.findByOrderId(orderIdFromPurpose);
    if (order && order.status === 'PENDING') {
      targetOrder = order;
    }
  }

  // Strategy 2: fallback to matching the oldest pending order with the same amount
  if (!targetOrder) {
    const candidates = await OrderModel.findPendingByAmount(payment.amount);
    if (candidates.length > 0) {
      targetOrder = candidates[candidates.length - 1]; // oldest of the candidates
    }
  }

  if (!targetOrder) {
    console.log('⚠️  No matching pending order found for amount', payment.amount);
    return false;
  }

  // Determine the correct match key based on the order's chosen payment method
  const matchKey = targetOrder.payment_method === 'FAMPAY'
    ? payment.transactionId
    : payment.utr;

  await markOrderPaid({
    orderId: targetOrder.order_id,
    amount: payment.amount,
    utr: payment.utr,
    transactionId: payment.transactionId,
    senderName: payment.senderName,
    source: 'EMAIL_AUTO',
    rawEmailSnippet: bodyText.slice(0, 1000),
  });

  console.log(`✅ Order ${targetOrder.order_id} auto-marked PAID via ${targetOrder.payment_method} (${matchKey})`);
  return true;
}

/**
 * Starts the recurring poll loop. Call once from server.js on startup.
 */
function startImapWatcher() {
  const intervalMs = Number(process.env.IMAP_POLL_INTERVAL_MS) || 15000;

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.warn('⚠️  GMAIL_USER / GMAIL_APP_PASSWORD not set — IMAP auto-verification disabled.');
    return;
  }

  console.log(`📬 Starting Gmail IMAP watcher (every ${intervalMs / 1000}s)...`);

  setInterval(async () => {
    if (isPolling) return; // skip overlapping cycles
    isPolling = true;
    try {
      const result = await pollInboxOnce();
      if (result.processed > 0) {
        console.log(`📬 IMAP poll complete — matched ${result.processed} payment(s).`);
      }
    } catch (err) {
      console.error('❌ IMAP poll error:', err.message);
    } finally {
      isPolling = false;
    }
  }, intervalMs);
}

module.exports = { startImapWatcher, pollInboxOnce, handleParsedEmail };
