import React from 'react';

export default function QRDisplay({ qrCodeBase64, upiLink }) {
  return (
    <div className="qr-box">
      {qrCodeBase64 && <img src={qrCodeBase64} alt="UPI QR Code" />}
      <p style={{ marginTop: 12, fontSize: 13, wordBreak: 'break-all', color: '#555' }}>{upiLink}</p>
      <a className="btn" href={upiLink} style={{ display: 'inline-block', marginTop: 8, textDecoration: 'none' }}>
        Open in UPI App
      </a>
    </div>
  );
}
