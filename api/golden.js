/* POST /api/golden { player, id, code }  ->  right: { ok:true, pts, rank, at }   wrong: { ok:false, tries, wait }
   The golden notes (18 Dec, in _secret.js): a code to find in the map. Only from its time; 3 tries, a minute between them.
   The first three right ones get 200 / 100 / 50, everyone else who gets it 25 (a note may set its own: g3 = 300 / 200 / 100, then 10). g2's code is another one for every player
   (goldDigits in _lib.js: the newspaper, the DJ board and T-Aunty show its three digits). */
const { geo, SECRET, goldCode, hasRedis, redis, isClosed, isPreview, validPlayer, send, handler, body } = require('./_lib.js');
const PTS = [200, 100, 50], LATE = 25, TRIES = 3, WAIT = 60000;

module.exports = handler('POST', async (req, res) => {
  const b = body(req), now = Date.now(), g = SECRET.golden.find(x => x.id === b.id), code = String(b.code || '').replace(/\D/g, '');
  if(!SECRET.open) return send(res, 503, { error: 'locked' });
  if(!g || !validPlayer(b.player) || !code) return send(res, 400, { error: 'bad' });
  const preview = isPreview(req), right = code === goldCode(g, b.player);
  if(preview) return send(res, 200, right ? { ok: true, pts: PTS[0], rank: 1, at: now } : { ok: false, tries: 1, wait: 0 });
  if(now < Date.parse(g.at) || isClosed(now)) return send(res, 403, { error: 'closed' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  await geo(req, b.player);
  const [name, before, st] = await redis(['HGET', 'owner', b.player], ['HGET', 'ans:' + b.player, g.id], ['HGET', 'gold:' + b.player, g.id]);
  if(!name) return send(res, 401, { error: 'login' });
  if(before) return send(res, 200, { ...JSON.parse(before), again: true });
  const s = st ? JSON.parse(st) : { n: 0, next: 0 };
  if(s.n >= TRIES) return send(res, 200, { ok: false, tries: s.n, wait: 0 });
  if(now < s.next) return send(res, 429, { error: 'wait', wait: s.next - now });
  if(!right){
    s.n++; s.next = now + WAIT; await redis(['HSET', 'gold:' + b.player, g.id, JSON.stringify(s)]);
    return send(res, 200, { ok: false, tries: s.n, wait: s.n < TRIES ? WAIT : 0 });
  }
  const [fresh] = await redis(['HSETNX', 'ans:' + b.player, g.id, JSON.stringify({ ok: true, pts: 0, at: now })]);
  if(!fresh){ const [first] = await redis(['HGET', 'ans:' + b.player, g.id]); return send(res, 200, { ...JSON.parse(first), again: true }); }
  const [rank] = await redis(['RPUSH', 'goldwin:' + g.id, b.player]);
  const pts = g.pts || PTS, late = g.late != null ? g.late : LATE;
  const rec = { ok: true, pts: pts[rank - 1] || late, rank, at: now };
  await redis(['HSET', 'ans:' + b.player, g.id, JSON.stringify(rec)], ['ZINCRBY', 'lb', String(rec.pts), b.player], ['HSET', 'names', b.player, name], ['HSET', 'last', b.player, String(now)]);
  send(res, 200, rec);
});
