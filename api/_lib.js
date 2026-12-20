/* Shared code for the quiz API (Vercel serverless functions, Node 18+). No npm packages:
   Upstash Redis is called over its REST API with fetch. Files in api/ that start with "_" are not endpoints.

   Redis keys (all small; delete them after the party):
     lb            sorted set  player id -> total points (the leaderboard)
     names         hash        player id -> name shown on the leaderboard
     last          hash        player id -> time of their last correct answer (tie-break: earlier wins)
     ans:<player>  hash        question id -> JSON { ok, pts, bonus, choice, secs, at, x2 }   (one try per question; pz1.. = the photo puzzles)
     open:<player> hash        question id -> time the card was first opened (for the speed bonus), "|2" after it = bet on (x2)
     acct          hash        name in small letters -> JSON { id, salt, hash } (the PIN, see login.js)
     owner         hash        player id -> name (only these ids may answer)
     try:<name>    number      wrong PINs in the last 10 minutes
     gold:<player> hash        golden note id -> JSON { n, next } (wrong tries, when the next one is allowed)
     flags         hash        player id -> JSON { name, n:{ kind: count }, first, last, detail, strong } (anti-cheat, flag.js)
     flaglog:<player> list     the proof: JSON { kind, at, detail, country, city, ua } per sign, the last 30
     flashwin:<id> list        who got a flash question right, in order; flashn = hash id -> how many answered
     goldwin:<id>  list        who got a golden note right, in order (200 / 100 / 50, then 25)

   Env (set by the Upstash integration in Vercel): UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
   (or KV_REST_API_URL + KV_REST_API_TOKEN). QUIZ_SECRET_KEY opens _secret.js (below).
   Optional QUIZ_PREVIEW_KEY: ?quiz=preview&key=<it> plays every
   round on the live site without counting. On Vercel preview deployments preview needs no key. */
const { config: CFG, questions: QS, puzzles: PUZZLES, shuffle, spotsFor, gold3 } = require('./_quiz.js');

// the secret part (round 2's questions and answers, golden notes): locked in _secret.js by tools/secret.ps1, opened once with
// QUIZ_SECRET_KEY. Without the right key everything else still works, round 2 just has no questions (`locked` in /api/quiz).
const { webcrypto } = require('crypto');
const SECRET = { open: false, golden: [], flash: [], host: '', lines: {} };
let opening = null;
const unlock = () => opening = opening || (async () => {
  const key = (process.env.QUIZ_SECRET_KEY || '').trim(); if(!key) return console.error('QUIZ_SECRET_KEY is not set');
  try {
    const S = webcrypto.subtle, enc = new TextEncoder(), all = Uint8Array.from(atob(require('./_secret.js')), c => c.charCodeAt(0));
    const part = async p => S.digest('SHA-256', enc.encode(key + p)), iv = all.slice(0, 16), tag = all.slice(16, 48), ct = all.slice(48), signed = new Uint8Array([...iv, ...ct]);
    const mk = await S.importKey('raw', await part('|mac'), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if(!await S.verify('HMAC', mk, tag, signed)) throw new Error('wrong key');
    const ek = await S.importKey('raw', await part('|enc'), 'AES-CBC', false, ['decrypt']);
    const d = JSON.parse(new TextDecoder().decode(await S.decrypt({ name: 'AES-CBC', iv }, ek, ct)));
    QS.forEach(q => Object.assign(q, d.questions[q.id])); SECRET.golden = d.golden || []; SECRET.host = d.host || ''; SECRET.flash = d.flash || []; SECRET.lines = d.lines || {}; SECRET.open = true;
  } catch(e){ console.error('quiz secret: ' + e.message); }
})();

const RURL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const RTOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const hasRedis = !!(RURL && RTOKEN);

// run several Redis commands in one round trip: redis(['HGET','k','f'], ['ZSCORE','lb','id']) -> [r1, r2]
async function redis(...cmds){
  const r = await fetch(RURL.replace(/\/$/, '') + '/pipeline', {
    method: 'POST', headers: { Authorization: 'Bearer ' + RTOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds)
  });
  if(!r.ok) throw new Error('redis http ' + r.status);
  return (await r.json()).map(o => { if(o.error) throw new Error('redis: ' + o.error); return o.result; });
}

const opensAt = r => Date.parse(r.opens + 'T00:00:00+05:30');
const closesAt = Date.parse(CFG.closes);
const roundOf = q => CFG.rounds.find(r => r.n === q.round);
const isClosed = now => now >= closesAt;
const ended = (r, now) => !!r.closes && now >= Date.parse(r.closes);
const isOpen = (q, now, preview) => preview || (now >= opensAt(roundOf(q)) && (!q.opens || now >= Date.parse(q.opens)) && !ended(roundOf(q), now) && !isClosed(now));

function isPreview(req){
  if(req.query.preview !== '1') return false;
  if(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return true;   // Vercel preview deployments
  const key = process.env.QUIZ_PREVIEW_KEY;
  return !!key && req.query.key === key;
}
const validPlayer = id => typeof id === 'string' && /^[A-Za-z0-9-]{8,40}$/.test(id);
const cleanName = n => typeof n === 'string' ? n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';

const ptsOf = q => roundOf(q).points || CFG.points[q.level];
// points: the question's points + up to speedBonus for answering fast (full bonus under 5 s, none after 30 s)
function score(q, ok, secs){
  if(!ok) return { pts: 0, bonus: 0 };
  const bonus = Math.round(CFG.speedBonus * Math.max(0, Math.min(1, 1 - (secs - 5) / 25)));
  return { pts: ptsOf(q) + bonus, bonus };
}

// golden notes: g1 has one code; g2's three digits differ per player (from its secret salt). place = one of round 1's spots, per player
function goldDigits(g, player){ let h = 2166136261; for(const c of g.salt + player) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return [h % 10, (h >>> 8) % 10, (h >>> 16) % 10]; }
const goldCode = (g, player) => g.code || goldDigits(g, player).join('');
const GOLD_SPOTS = QS.filter(q => q.round === 1).map(q => q.spot);
const goldPlace = (g, player) => g.id === 'g3' ? gold3(player) : GOLD_SPOTS[seededOrder(GOLD_SPOTS.length, g.id + player)[0]];
const openRec = v => v == null ? null : { at: parseInt(v, 10), bet: String(v).endsWith('|2') ? 2 : 1 };   // a value of open:<player>

function send(res, code, body){
  if(!(res.getHeader && res.getHeader('Cache-Control'))) res.setHeader('Cache-Control', 'no-store');
  res.status(code).json(body);
}
// GET only / POST only, and a friendly 500 instead of a crash
const handler = (method, fn) => async (req, res) => {
  if(![].concat(method).includes(req.method)) return send(res, 405, { error: 'method' });
  try { await unlock(); await fn(req, res); }
  catch(e){ console.error(e); send(res, 500, { error: 'server' }); }
};
const body = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};

// 🚩 anti-cheat (18 Dec): someone playing through an AI browser agent. Strong signs (the AI
// trap on the quiz card, a bot browser, an answer from outside Sri Lanka) put the name on the tablet in BOSS's room (VIP 1)
// and take them off the leaderboard; weak ones (copying the question) are only logged for the host. Undo: HDEL flags <player id>
const STRONG = ['trap', 'bot', 'country'];
// each sign is kept as proof (flaglog:<player>, the last 30): what, when, which question, the country and the browser
async function flag(player, kind, detail, req){
  const h = (req && req.headers) || {}, ev = { kind, at: Date.now(), detail: String(detail || '').slice(0, 80), country: h['x-vercel-ip-country'] || '', city: h['x-vercel-ip-city'] ? decodeURIComponent(h['x-vercel-ip-city']) : '', ua: String(h['user-agent'] || '').slice(0, 200) };
  await redis(['RPUSH', 'flaglog:' + player, JSON.stringify(ev)], ['LTRIM', 'flaglog:' + player, '-30', '-1']);
  const [v, name] = await redis(['HGET', 'flags', player], ['HGET', 'owner', player]);
  const f = v ? JSON.parse(v) : { n: {}, first: Date.now() };
  f.name = name || f.name || ''; f.n[kind] = (f.n[kind] || 0) + 1; f.last = Date.now(); if(detail) f.detail = String(detail).slice(0, 80);
  f.strong = !!f.strong || STRONG.includes(kind);
  await redis(['HSET', 'flags', player, JSON.stringify(f)]); return f;
}
// the guests are all in Sri Lanka; an AI agent's cloud browser is not (Vercel tells the country of each request)
async function geo(req, player){ const c = req.headers && req.headers['x-vercel-ip-country']; if(c && c !== 'LK' && validPlayer(player) && hasRedis) await flag(player, 'country', c, req); }

module.exports = { flag, geo, STRONG, SECRET, goldDigits, goldCode, goldPlace, CFG, QS, PUZZLES, shuffle, spotsFor, roundOf, opensAt, ptsOf, openRec, hasRedis, redis, isOpen, isClosed, closesAt, isPreview, validPlayer, cleanName, score, send, handler, body };
