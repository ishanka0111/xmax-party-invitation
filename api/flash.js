/* Flash questions (party night, 18 Dec): they start by themselves on a schedule (CFG.flash in _quiz.js: f1 at 8 PM, then
   one every `gap` s); the big screen (map.js, ?podium=<host>&screen) and every phone
   sees it within a few seconds (page.js polls GET, shared through the CDN cache), 10 s to answer, one try, the first
   five right get 100 / 75 / 50 / 25 / 25. Questions + answers only in _secret.js (`flash`).
   GET  /api/flash                    -> { id, at, ends, q, options } | { id:null }
   GET  /api/flash?host=<key>         -> the same + answer, winners [{ name, pts }], right, wrong
   POST /api/flash { player, id, choice } -> { ok, pts, rank, answer } */
const { geo, SECRET, CFG, hasRedis, redis, isClosed, validPlayer, send, handler, body } = require('./_lib.js');
const PTS = [100, 75, 50, 25, 25], LEN = 10000, GRACE = 3000;   // 10 s to answer (asked 18 Dec: 20 s, then 7, then 10) + 3 s for slow phones
const isHost = k => !!SECRET.host && k === SECRET.host;
const START = Date.parse(CFG.flash.at), GAP = CFG.flash.gap * 1000;
// the flash question on now: the i-th one from START + i*GAP until the next one starts
const onNow = now => { const i = Math.floor((now - START) / GAP); return i >= 0 && i < SECRET.flash.length ? { id: SECRET.flash[i].id, at: START + i*GAP } : null; };

module.exports = handler(['GET', 'POST'], async (req, res) => {
  if(!SECRET.open) return send(res, 503, { error: 'locked' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  const now = Date.now();
  if(req.method === 'GET'){
    const f = onNow(now), q = f && SECRET.flash.find(x => x.id === f.id);
    const host = isHost(req.query.host);
    if(!host) res.setHeader('Cache-Control', 'public, s-maxage=1, stale-while-revalidate=1');
    if(!q || (!host && now > f.at + LEN + GRACE)) return send(res, 200, { id: null, now });
    const out = { id: q.id, at: f.at, ends: f.at + LEN, now, q: q.q, options: q.options, n: SECRET.flash.indexOf(q) + 1, of: SECRET.flash.length };
    if(host){
      const [win, all] = await redis(['LRANGE', 'flashwin:' + q.id, '0', '4'], ['HGET', 'flashn', q.id]);
      const names = win && win.length ? (await redis(['HMGET', 'names', ...win]))[0] : [];
      Object.assign(out, { answer: q.answer, winners: (win || []).map((p, i) => ({ name: names[i] || 'Player', pts: PTS[i] })), answered: Number(all) || 0 });
    }
    return send(res, 200, out);
  }
  const b = body(req), q = SECRET.flash.find(x => x.id === b.id);
  if(!q) return send(res, 400, { error: 'bad' });
  const choice = Number(b.choice);
  if(!validPlayer(b.player) || !(choice >= 0 && choice < q.options.length)) return send(res, 400, { error: 'bad' });
  if(isClosed(now)) return send(res, 403, { error: 'closed' });
  await geo(req, b.player);
  const [name] = await redis(['HGET', 'owner', b.player]), f = onNow(now) || onNow(now - LEN - GRACE);
  if(!f || f.id !== q.id || now > f.at + LEN + GRACE) return send(res, 403, { error: 'late' });
  if(!name) return send(res, 401, { error: 'login' });
  const right = choice === q.answer, rec = { ok: right, pts: 0, choice, at: now, answer: q.answer };
  const [fresh] = await redis(['HSETNX', 'ans:' + b.player, q.id, JSON.stringify(rec)]);
  if(!fresh){ const [first] = await redis(['HGET', 'ans:' + b.player, q.id]); return send(res, 200, { ...JSON.parse(first), again: true }); }
  await redis(['HINCRBY', 'flashn', q.id, '1']);
  if(right){
    const [rank] = await redis(['RPUSH', 'flashwin:' + q.id, b.player]);
    rec.rank = rank; rec.pts = PTS[rank - 1] || 0;
    if(rec.pts) await redis(['HSET', 'ans:' + b.player, q.id, JSON.stringify(rec)], ['ZINCRBY', 'lb', String(rec.pts), b.player], ['HSET', 'names', b.player, name], ['HSET', 'last', b.player, String(now)]);
    else await redis(['HSET', 'ans:' + b.player, q.id, JSON.stringify(rec)]);
  }
  send(res, 200, rec);
});
