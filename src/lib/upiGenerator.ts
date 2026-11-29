/**
 * Server-Locked NPCI UPI Deep-Link & UPI QR builder (LOX-03 & PAT-05).
 * The QR comes from a real encoder, so a customer's camera opens a payment app.
 */

import qrcode from "qrcode-generator";

export interface UpiPaymentPayload {
  merchantVpa: string;
  merchantName: string;
  amountInr: number;
  transactionNote: string;
  upiUri: string;
}

/**
 * Builds a compliant NPCI `upi://pay` URI using the server-locked Merchant VPA.
 */
export function buildLockedUpiPaymentPayload(params: {
  amountInr: number;
  vehicleRegDisplay: string;
  jobId: string;
  serverMerchantVpa?: string;
  serverMerchantName?: string;
}): UpiPaymentPayload {
  const merchantVpa = params.serverMerchantVpa || "autocraftgarage@okaxis";
  const merchantName = params.serverMerchantName || "AutoCraft Workshop";
  const sanitizedAmount = Math.max(0, Number(params.amountInr.toFixed(2)));
  const transactionNote = `AUTTO ${params.vehicleRegDisplay} (${params.jobId})`;

  const query = [
    `pa=${encodeURIComponent(merchantVpa)}`,
    `pn=${encodeURIComponent(merchantName)}`,
    `am=${sanitizedAmount.toFixed(2)}`,
    `cu=INR`,
    `tn=${encodeURIComponent(transactionNote)}`
  ].join("&");

  return {
    merchantVpa,
    merchantName,
    amountInr: sanitizedAmount,
    transactionNote,
    upiUri: `upi://pay?${query}`
  };
}

/**
 * Renders the payment URI as a real QR code. qrcode(0, "M") auto-picks the
 * smallest version that fits and level M survives a printed receipt. The SVG
 * holds only numeric attributes, so it is safe to inject as markup.
 */
export function generateUpiQrSvg(upiUri: string): string {
  const qr = qrcode(0, "M");
  qr.addData(upiUri);
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

