// HS256 JWT helper using Web Crypto API (matches backend/config/jwt_helper.php)

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlEncode(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(secret, usages) {
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages
  );
}

export async function generateJwt(payload, secret) {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + 86400 * 7, // 7 days
  };

  const headerPart = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'HS256' })));
  const payloadPart = base64UrlEncode(encoder.encode(JSON.stringify(fullPayload)));
  const signingInput = `${headerPart}.${payloadPart}`;

  const key = await getHmacKey(secret, ['sign']);
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${base64UrlEncode(sigBuffer)}`;
}

export async function verifyJwt(token, secret) {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerPart, payloadPart, sigPart] = parts;
    const payloadJson = decoder.decode(base64UrlDecode(payloadPart));
    const payloadObj = JSON.parse(payloadJson);
    const now = Math.floor(Date.now() / 1000);
    if (!payloadObj || typeof payloadObj.exp !== 'number' || payloadObj.exp < now) {
      return null;
    }

    const key = await getHmacKey(secret, ['verify']);
    const sigBytes = base64UrlDecode(sigPart);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      encoder.encode(`${headerPart}.${payloadPart}`)
    );
    return valid ? payloadObj : null;
  } catch {
    return null;
  }
}

export function getBearerToken(request) {
  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/Bearer\s+(\S+)/i);
  return match ? match[1] : null;
}
