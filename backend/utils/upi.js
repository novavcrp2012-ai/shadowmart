/**
 * Builds a standard UPI deep link.
 * Format: upi://pay?pa=<vpa>&pn=<payee_name>&am=<amount>&tn=<note>&cu=INR
 *
 * `tn` (transaction note) is set to the order_id — most UPI apps (FamPay,
 * GPay, PhonePe, Paytm) echo this note back in the payer's/payee's
 * transaction history, which we use as a matching hint in emailParser.js.
 */
function buildUpiLink({ payeeVpa, payeeName, amount, orderId, currency = 'INR' }) {
  const params = new URLSearchParams({
    pa: payeeVpa,
    pn: payeeName,
    am: Number(amount).toFixed(2),
    tn: orderId,
    cu: currency,
  });

  return `upi://pay?${params.toString()}`;
}

module.exports = buildUpiLink;
