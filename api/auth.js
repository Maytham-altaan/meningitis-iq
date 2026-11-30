// Verify a "Sign in with Google" ID token (RS256 JWT) with WebCrypto, no libraries.
// Returns the token payload when it is genuine, unexpired, for our client id and a verified email; otherwise null.

const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64u(s)));

export async function verifyIdToken(token, { keys, aud, now = Date.now() / 1000 }) {
  const [h, p, sig] = String(token || '').split('.');
  if (!sig || !aud) return null;
  let header, payload;
  try { header = jsonPart(h); payload = jsonPart(p); } catch { return null; }
  const jwk = keys.find(k => k.kid === header.kid);
  if (header.alg !== 'RS256' || !jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p)))) return null;
  const okIss = payload.iss === 'accounts.google.com' || payload.iss === 'https://accounts.google.com';
  if (!okIss || payload.aud !== aud || !(payload.exp > now) || payload.email_verified !== true) return null;
  return payload;
}

// ponytail: per-isolate memory cache of Google's signing keys; Google rotates them every few weeks, 1 h is plenty
let cached = null, cachedAt = 0;
export async function googleKeys() {
  if (!cached || Date.now() - cachedAt > 3600e3) {
    cached = (await (await fetch('https://www.googleapis.com/oauth2/v3/certs')).json()).keys;
    cachedAt = Date.now();
  }
  return cached;
}

export const isAdmin = (payload, list) =>
  !!payload && String(list || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean).includes(String(payload.email).toLowerCase());
