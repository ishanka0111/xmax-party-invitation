/* Shared code for the quiz API (Vercel serverless functions, Node 18+). No npm packages:
   Upstash Redis is called over its REST API with fetch. Files in api/ that start with "_" are not endpoints.

   Redis keys (all small; delete them after the party):
     lb            sorted set  player id -> total points (the leaderboard)
     names         hash        player id -> name shown on the leaderboard
     last          hash        player id -> time of their last correct answer (tie-break: earlier wins)
     ans:<player>  hash        question id -> JSON { ok, pts, bonus, choice, secs, at }   (one try per question)
     open:<player> hash        question id -> time the card was first opened (for the speed bonus)
     acct          hash        name in small letters -> JSON { id, salt, hash } (the PIN, see login.js)
     owner         hash        player id -> name (only these ids may answer)
     try:<name>    number      wrong PINs in the last 10 minutes

   Env (set by the Upstash integration in Vercel): UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
   (or KV_REST_API_URL + KV_REST_API_TOKEN). Optional QUIZ_PREVIEW_KEY: ?quiz=preview&key=<it> plays every
   round on the live site without counting. On Vercel preview deployments preview needs no key. */
const { config: CFG, questions: QS } = require('./_quiz.js');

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
const isOpen = (q, now, preview) => preview || (now >= opensAt(roundOf(q)) && !isClosed(now));

function isPreview(req){
  if(req.query.preview !== '1') return false;
  if(process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') return true;   // Vercel preview deployments
  const key = process.env.QUIZ_PREVIEW_KEY;
  return !!key && req.query.key === key;
}
const validPlayer = id => typeof id === 'string' && /^[A-Za-z0-9-]{8,40}$/.test(id);
const cleanName = n => typeof n === 'string' ? n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';

// points: level points + up to speedBonus for answering fast (full bonus under 5 s, none after 30 s)
function score(q, ok, secs){
  if(!ok) return { pts: 0, bonus: 0 };
  const bonus = Math.round(CFG.speedBonus * Math.max(0, Math.min(1, 1 - (secs - 5) / 25)));
  return { pts: CFG.points[q.level] + bonus, bonus };
}

function send(res, code, body){
  res.setHeader('Cache-Control', 'no-store');
  res.status(code).json(body);
}
// GET only / POST only, and a friendly 500 instead of a crash
const handler = (method, fn) => async (req, res) => {
  if(req.method !== method) return send(res, 405, { error: 'method' });
  try { await fn(req, res); }
  catch(e){ console.error(e); send(res, 500, { error: 'server' }); }
};
const body = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) || {};

module.exports = { CFG, QS, hasRedis, redis, isOpen, isClosed, closesAt, isPreview, validPlayer, cleanName, score, send, handler, body };
