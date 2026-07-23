/**
 * emailParser.js
 * ------------------------------------------------------------------
 * Parses "payment received" notification emails from FamPay so the
 * IMAP watcher can auto-verify pending orders.
 *
 * Based on the real FamPay email template, which looks like:
 *
 *   Hey <Name>,
 *   You have successfully received
 *   ₹<Amount>
 *   from <Sender Name>
 *
 *   Transaction ID :
 *   <FMPIBxxxxxxxxxx>
 *
 *   Date :
 *   <hh:mm AM/PM IST, DD Month YYYY>
 *
 *   Updated Balance :
 *   ₹<Balance>
 *
 *   UTR :
 *   <12-digit UTR number>
 *
 *   Purpose :
 *   <UPI | Refund for <order note/reference> | etc.>
 *
 * Two payment methods map to two different "match keys":
 *   - FAMPAY   -> match against the FamPay Transaction ID (e.g. FMPIB6216856857)
 *   - UPI_QR / UPI_LINK -> match against the UTR number (e.g. 126561907038)
 *
 * The "Purpose" line often contains our order_id/note (we set `tn=` in the
 * UPI deep link to the order_id, and FamPay/UPI apps frequently echo this
 * back as the payment note/purpose), which gives us a second, more direct
 * way to match a payment to a pending order.
 * ------------------------------------------------------------------
 */

/**
 * Extract the plain-text body from a parsed email (mailparser output).
 * Falls back to stripping HTML tags if only `html` is available.
 */
function extractPlainText(parsedMail) {
  if (parsedMail.text) return parsedMail.text;
  if (parsedMail.html) {
    return parsedMail.html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return '';
}

/**
 * Core parser: takes raw email text and returns a normalized payment object,
 * or null if this doesn't look like a FamPay payment-received email.
 *
 * @param {string} body - plain text (or HTML-stripped) email body
 * @returns {{
 *   amount: number,
 *   transactionId: string|null,
 *   utr: string|null,
 *   senderName: string|null,
 *   date: Date|null,
 *   purpose: string|null
 * } | null}
 */
function parseFamPayEmail(body) {
  if (!body || !/successfully received/i.test(body)) {
    return null; // not a payment-received email
  }

  // Amount: "You have successfully received ₹80.0" (also tolerate "Rs." or "INR")
  const amountMatch = body.match(/successfully received\s*[₹Rs.]*\s*([\d,]+(?:\.\d+)?)/i);
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : null;

  // Sender: "from SINDHU M"
  const senderMatch = body.match(/from\s+([A-Za-z][A-Za-z .]*?)(?:\s*Transaction ID|\s*$)/i);
  const senderName = senderMatch ? senderMatch[1].trim() : null;

  // Transaction ID: "Transaction ID : FMPIB6216856857"
  const txnMatch = body.match(/Transaction ID\s*:?\s*([A-Za-z0-9]+)/i);
  const transactionId = txnMatch ? txnMatch[1].trim() : null;

  // UTR: "UTR : 126561907038" (typically 12 digits, but keep flexible)
  const utrMatch = body.match(/UTR\s*:?\s*([0-9]{6,20})/i);
  const utr = utrMatch ? utrMatch[1].trim() : null;

  // Date: "Date : 09:26 PM IST, 19 July 2026"
  const dateMatch = body.match(/Date\s*:?\s*([0-9:]{4,8}\s*[APap][Mm]\s*IST,\s*\d{1,2}\s+\w+\s+\d{4})/);
  let date = null;
  if (dateMatch) {
    date = parseFamPayDate(dateMatch[1]);
  }

  // Purpose: "Purpose : UPI" or "Purpose : Refund for <order_id>"
  const purposeMatch = body.match(/Purpose\s*:?\s*([^\n\r]+)/i);
  const purpose = purposeMatch ? purposeMatch[1].trim() : null;

  if (!amount || (!transactionId && !utr)) {
    return null; // not enough data to reliably match a payment
  }

  return { amount, transactionId, utr, senderName, date, purpose };
}

/**
 * Parses FamPay's "hh:mm AM/PM IST, DD Month YYYY" date string into a JS Date.
 * IST is UTC+5:30 — we build the date explicitly rather than relying on the
 * host machine's timezone/locale parsing of "IST" (which is ambiguous in JS).
 */
function parseFamPayDate(str) {
  try {
    const match = str.match(/(\d{1,2}):(\d{2})\s*([APap][Mm])\s*IST,\s*(\d{1,2})\s+(\w+)\s+(\d{4})/);
    if (!match) return null;

    let [, hh, mm, ampm, day, monthName, year] = match;
    hh = parseInt(hh, 10);
    mm = parseInt(mm, 10);
    day = parseInt(day, 10);
    year = parseInt(year, 10);

    if (/pm/i.test(ampm) && hh !== 12) hh += 12;
    if (/am/i.test(ampm) && hh === 12) hh = 0;

    const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
    const month = months.indexOf(monthName.toLowerCase());
    if (month === -1) return null;

    // Construct as UTC then subtract 5:30 to convert IST -> UTC
    const utcMs = Date.UTC(year, month, day, hh, mm) - (5 * 60 + 30) * 60 * 1000;
    return new Date(utcMs);
  } catch (e) {
    return null;
  }
}

/**
 * Given a parsed payment object, try to extract our own order_id if it was
 * echoed back in the "Purpose" field (we set tn=<order_id> in the UPI link).
 */
function extractOrderIdFromPurpose(purpose) {
  if (!purpose) return null;
  // Matches our order id format e.g. ORD1A2B3C4D, allowing it anywhere in the string
  const match = purpose.match(/ORD[A-Z0-9]{6,}/i);
  return match ? match[0].toUpperCase() : null;
}

module.exports = {
  extractPlainText,
  parseFamPayEmail,
  extractOrderIdFromPurpose,
};
