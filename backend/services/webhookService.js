/**
 * webhookService.js
 * Sends outbound webhooks to the merchant's configured URL whenever an
 * order's payment status changes, and logs the attempt/response in DB.
 */
const axios = require('axios');
const crypto = require('crypto');
const WebhookModel = require('../models/webhookModel');

/**
 * Signs the payload with HMAC-SHA256 so the merchant can verify authenticity.
 * Merchant should recompute this signature with the shared WEBHOOK_SECRET.
 */
function signPayload(payload) {
  const secret = process.env.WEBHOOK_SECRET || 'default_secret';
  return crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
}

/**
 * Sends the webhook with basic retry (3 attempts, exponential backoff).
 *
 * @param {string} targetUrl - merchant's webhook receiving endpoint
 * @param {object} payload - e.g. { event, order_id, amount, utr, status }
 */
async function sendWebhook(targetUrl, payload) {
  if (!targetUrl) {
    console.warn('⚠️  No webhook URL configured — skipping webhook for order', payload.order_id);
    return;
  }

  const logId = await WebhookModel.log({
    orderId: payload.order_id,
    event: payload.event,
    targetUrl,
    payload,
  });

  const signature = signPayload(payload);
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await axios.post(targetUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
        },
        timeout: 8000,
      });

      await WebhookModel.updateDeliveryResult(logId, {
        statusCode: response.status,
        responseBody: JSON.stringify(response.data).slice(0, 2000),
        delivered: true,
      });

      console.log(`✅ Webhook delivered for ${payload.order_id} (attempt ${attempt})`);
      return;
    } catch (err) {
      const statusCode = err.response?.status || 0;
      const responseBody = err.response ? JSON.stringify(err.response.data).slice(0, 2000) : err.message;

      await WebhookModel.updateDeliveryResult(logId, {
        statusCode,
        responseBody,
        delivered: false,
      });

      console.error(`❌ Webhook attempt ${attempt} failed for ${payload.order_id}:`, err.message);

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000)); // backoff
      }
    }
  }

  console.error(`🚫 Webhook permanently failed for order ${payload.order_id} after ${maxAttempts} attempts`);
}

module.exports = { sendWebhook, signPayload };
