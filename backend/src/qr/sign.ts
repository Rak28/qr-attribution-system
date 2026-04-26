import crypto from 'crypto';

// Payload structure: base64url(JSON({ qr: qrCodeId, iat, exp, nonce })) + '.' + signature
// Signature: HMAC-SHA256(payload, QR_SIGNING_SECRET)

export interface QrPayload {
  qr: string;       // QR code ID (links to campaign_creators row)
  iat: number;      // issued at (unix seconds)
  exp: number;      // expires at (unix seconds)
  nonce: string;    // random nonce to prevent replay
}

function getSecret(): string {
  const s = process.env.QR_SIGNING_SECRET;
  if (!s) throw new Error('QR_SIGNING_SECRET is not set');
  return s;
}

function b64urlEncode(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url');
}

function b64urlDecode(s: string): Buffer {
  return Buffer.from(s, 'base64url');
}

export function signQr(qrCodeId: string, ttlSeconds?: number): string {
  const ttl = ttlSeconds ?? parseInt(process.env.QR_EXPIRY_SECONDS || '604800', 10);
  const now = Math.floor(Date.now() / 1000);
  const payload: QrPayload = {
    qr: qrCodeId,
    iat: now,
    exp: now + ttl,
    nonce: crypto.randomBytes(12).toString('base64url'),
  };
  const encoded = b64urlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export interface VerifyResult {
  ok: boolean;
  payload?: QrPayload;
  error?: string;
}

export function verifyQr(token: string): VerifyResult {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'malformed token' };
  const [encoded, sig] = parts;

  const expected = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  // Constant-time comparison
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { ok: false, error: 'invalid signature' };
  }

  let payload: QrPayload;
  try {
    payload = JSON.parse(b64urlDecode(encoded).toString('utf8'));
  } catch {
    return { ok: false, error: 'invalid payload' };
  }

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp < now) return { ok: false, error: 'expired' };
  if (payload.iat > now + 60) return { ok: false, error: 'issued in future' };
  if (!payload.qr || !payload.nonce) return { ok: false, error: 'missing fields' };

  return { ok: true, payload };
}
