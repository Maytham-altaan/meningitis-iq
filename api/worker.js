// API for the meningitis check: POST /submit stores one anonymous answer (public, no login);
// GET /stats returns the totals only with the secret admin key (the ADMIN_KEY secret, carried in the hidden admin link).
import { triage, whoSuspect, prophylaxis, vaccines, isInfant, SYMPTOMS, INFANT_SIGNS, AGES, SEXES, CONTACT, GOVS, WHEN, PATHOGENS, CONTACT_DETAILS, RISKS } from '../triage.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization' };
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (pathname === '/submit' && req.method === 'POST') return submit(req, env);
    if (pathname === '/stats' && req.method === 'GET') {
      const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!keyOk(given, env.ADMIN_KEY)) return json({ error: 'admins only' }, 401, { 'cache-control': 'no-store' });
      return json(await stats(env), 200, { 'cache-control': 'private, no-store' });
    }
    return json({ error: 'not found' }, 404);
  }
};

// constant-time compare; an unset ADMIN_KEY locks the numbers for everyone
function keyOk(given, real) {
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(real || '');
  return b.byteLength >= 32 && a.byteLength === b.byteLength && crypto.subtle.timingSafeEqual(a, b);
}

// optional list field: absent, or an array of known codes
const listOf = (v, allowed) => v === undefined || (Array.isArray(v) && v.length <= allowed.length && v.every(k => allowed.includes(k)));

async function submit(req, env) {
  // ponytail: per-IP limit stops floods, not a patient spammer; add Turnstile if the numbers start looking gamed
  if (env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || '-' })).success) return json({ error: 'too many' }, 429);
  let b;
  try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const ok = b && typeof b.id === 'string' && /^[\w-]{8,64}$/.test(b.id) && (b.gov === '' || GOVS.includes(b.gov)) && AGES.includes(b.age) &&
    (b.sex === '' || SEXES.includes(b.sex)) &&   // blank on the short no-symptom answers
    CONTACT.includes(b.contact) && Array.isArray(b.sym) && b.sym.length <= SYMPTOMS.length &&
    b.sym.every(k => SYMPTOMS.includes(k)) &&
    (b.when === undefined || WHEN.includes(b.when)) && (b.pathogen === undefined || PATHOGENS.includes(b.pathogen)) && listOf(b.ctype, CONTACT_DETAILS) && listOf(b.risk, RISKS) &&
    (b.epilepsy === undefined || typeof b.epilepsy === 'boolean');
  if (!ok) return json({ error: 'invalid' }, 400);
  const sym = [...new Set(b.sym)].filter(k => isInfant(b.age) || !INFANT_SIGNS.includes(k));
  const a = { age: b.age, sym, contact: b.contact, when: b.when, pathogen: b.contact === 'yes' ? b.pathogen : undefined, ctype: b.ctype, risk: b.risk, epilepsy: b.epilepsy === true };
  const { level } = triage(a);   // level, prophylaxis and vaccines are recomputed here, never trusted from the browser
  await env.DB.prepare('INSERT OR IGNORE INTO r (id, gov, age, sex, contact, sym, level, pathogen, pep, vax) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(b.id, b.gov, b.age, b.sex, b.contact, sym.join(','), level, a.pathogen || '', prophylaxis(a) || '', vaccines(a).join(',')).run();
  return json({ ok: true, level });
}

async function stats(env) {
  const c = await env.DB.prepare('SELECT j, at FROM cache WHERE k = 1').first();
  if (c) {
    const s = JSON.parse(c.j);
    // ponytail: one full scan per refresh; the refresh gap grows with the table (5 min, then total/50 s)
    // so D1 rows-read stays near 4.3M/day, under the free 5M. Move to counter tables past ~100k rows.
    if (Date.now() - c.at < Math.max(300, s.total / 50) * 1000) return s;
  }
  const { results } = await env.DB.prepare("SELECT date(ts, '+3 hours') AS d, gov, age, sex, contact, sym, level, pathogen, pep, vax FROM r").all();
  const s = { total: results.length, level: { red: 0, orange: 0, green: 0 }, who: 0, nosym: 0, contact: 0, sex: {}, age: {}, gov: {}, day: {}, sym: {}, pathogen: {}, pep: {}, vax: {}, updated: new Date().toISOString() };
  const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const r of results) {
    const sym = r.sym ? r.sym.split(',') : [];
    s.level[r.level]++;
    if (whoSuspect({ age: r.age, sym })) s.who++;
    if (r.contact === 'yes') s.contact++;
    if (!sym.length) s.nosym++;
    inc(s.sex, r.sex); inc(s.age, r.age); inc(s.day, r.d);
    for (const k of sym) inc(s.sym, k);
    if (r.pathogen) inc(s.pathogen, r.pathogen);
    if (r.pep) inc(s.pep, r.pep);
    for (const k of r.vax ? r.vax.split(',') : []) inc(s.vax, k);
    const g = s.gov[r.gov] ||= [0, 0];
    g[0]++; if (r.level === 'red') g[1]++;
  }
  await env.DB.prepare('INSERT OR REPLACE INTO cache (k, j, at) VALUES (1, ?, ?)').bind(JSON.stringify(s), Date.now()).run();
  return s;
}
