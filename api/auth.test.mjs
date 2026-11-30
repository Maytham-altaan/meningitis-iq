// node api/auth.test.mjs — signs tokens with a throwaway RSA key and checks every rejection path.
import assert from 'assert';
import { verifyIdToken, isAdmin } from './auth.js';

const { privateKey, publicKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const keys = [{ ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1', use: 'sig' }];
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
async function sign(payload, header = { alg: 'RS256', kid: 'k1', typ: 'JWT' }) {
  const data = enc(header) + '.' + enc(payload);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(data));
  return data + '.' + Buffer.from(sig).toString('base64url');
}
const now = 1_800_000_000, aud = 'client-123.apps.googleusercontent.com';
const good = { iss: 'https://accounts.google.com', aud, exp: now + 600, email: 'Admin@Gmail.com', email_verified: true };
const v = (t, o = {}) => verifyIdToken(t, { keys, aud, now, ...o });

assert.equal((await v(await sign(good))).email, 'Admin@Gmail.com');
assert.equal((await v(await sign({ ...good, iss: 'accounts.google.com' }))).aud, aud);
assert.equal(await v(await sign({ ...good, aud: 'someone-else' })), null, 'other app');
assert.equal(await v(await sign({ ...good, exp: now - 1 })), null, 'expired');
assert.equal(await v(await sign({ ...good, email_verified: false })), null, 'unverified email');
assert.equal(await v(await sign({ ...good, iss: 'https://evil.example' })), null, 'issuer');
assert.equal(await v(await sign(good, { alg: 'none', kid: 'k1' })), null, 'alg none');
assert.equal(await v(await sign(good, { alg: 'RS256', kid: 'unknown' })), null, 'unknown key');
const t = await sign(good), [h, , s] = t.split('.');
assert.equal(await v(h + '.' + enc({ ...good, email: 'attacker@gmail.com' }) + '.' + s), null, 'tampered payload');
assert.equal(await v(await sign(good), { aud: undefined }), null, 'no client id configured = locked');
assert.equal(await v('garbage'), null);
assert.equal(await v(''), null);

assert.equal(isAdmin({ email: 'Admin@Gmail.com' }, 'x@y.com, admin@gmail.com'), true);
assert.equal(isAdmin({ email: 'other@gmail.com' }, 'admin@gmail.com'), false);
assert.equal(isAdmin(null, 'admin@gmail.com'), false);
assert.equal(isAdmin({ email: 'admin@gmail.com' }, ''), false);

console.log('auth: all checks passed');
