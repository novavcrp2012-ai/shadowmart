/**
 * Generates a base64 PNG QR code (data URL) for a given UPI link,
 * suitable for embedding directly in <img src="..."> on the frontend.
 */
const QRCode = require('qrcode');

async function generateQrCodeBase64(upiLink) {
  try {
    const dataUrl = await QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 400,
    });
    return dataUrl; // e.g. "data:image/png;base64,iVBORw0..."
  } catch (err) {
    console.error('QR generation failed:', err.message);
    throw err;
  }
}

module.exports = generateQrCodeBase64;
