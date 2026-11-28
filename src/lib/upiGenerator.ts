/**
 * Server-Locked NPCI UPI Deep-Link & Deterministic 25x25 QR Matrix Engine (LOX-03 & PAT-05)
 */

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
 * Generates a deterministic 25x25 QR-style matrix with standard 7x7 finder patterns,
 * quiet separators, timing patterns, alignment pattern, and FNV-1a seeded data cells
 * so the UI renders an instant SVG QR representation with zero external network calls.
 */
export function generateDeterministicQrMatrix(seedString: string): boolean[][] {
  const size = 25;
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );

  const placeFinderPattern = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;

        if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
          const isOuterBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isInnerCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          matrix[rr][cc] = isOuterBorder || isInnerCore;
        } else {
          matrix[rr][cc] = false;
        }
      }
    }
  };

  placeFinderPattern(0, 0);
  placeFinderPattern(0, size - 7);
  placeFinderPattern(size - 7, 0);

  for (let r = 16; r <= 20; r++) {
    for (let c = 16; c <= 20; c++) {
      reserved[r][c] = true;
      const isBorder = r === 16 || r === 20 || c === 16 || c === 20;
      const isCenter = r === 18 && c === 18;
      matrix[r][c] = isBorder || isCenter;
    }
  }

  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < seedString.length; i++) {
    hash ^= seedString.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      const charCode = seedString.charCodeAt((r * size + c) % seedString.length);
      hash ^= charCode + r * 31 + c * 17;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (Math.abs(hash) & 1) === 1;
    }
  }

  return matrix;
}