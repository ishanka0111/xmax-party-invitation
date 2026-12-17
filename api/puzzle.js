/* POST /api/puzzle { player, id, moves }  ->  { ok, pts, at }
   A photo cut in 12 pieces and mixed (quizShuffle in _quiz.js: another mix for each player). moves = the swaps the player
   made, [[a, b], ...] (places 0-11): they are played again here, and the picture has to come out right. Any time from its day until the
   quiz closes, no time limit, the points once. Stored like an answer (ans:<player>), so it counts in the total. */
const { PUZZLES, opensAt, shuffle, hasRedis, redis, isClosed, isPreview, validPlayer, send, handler, body } = require('./_lib.js');

module.exports = handler('POST', async (req, res) => {
  const b = body(req), now = Date.now(), p = PUZZLES.find(x => x.id === b.id);
  if(!p || !validPlayer(b.player) || !Array.isArray(b.moves) || b.moves.length > 2000) return send(res, 400, { error: 'bad' });
  const order = shuffle(p.id, b.player), place = n => Number.isInteger(n) && n >= 0 && n < order.length;
  for(const m of b.moves){
    if(!Array.isArray(m) || !place(m[0]) || !place(m[1])) return send(res, 400, { error: 'bad' });
    [order[m[0]], order[m[1]]] = [order[m[1]], order[m[0]]];
  }
  if(order.some((x, i) => x !== i)) return send(res, 400, { error: 'unsolved' });
  const rec = { ok: true, pts: p.pts, at: now };
  if(isPreview(req)) return send(res, 200, rec);
  if(isClosed(now) || now < opensAt(p)) return send(res, 403, { error: 'closed' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  const [name] = await redis(['HGET', 'owner', b.player]);
  if(!name) return send(res, 401, { error: 'login' });
  const [fresh] = await redis(['HSETNX', 'ans:' + b.player, p.id, JSON.stringify(rec)]);
  if(!fresh){ const [first] = await redis(['HGET', 'ans:' + b.player, p.id]); return send(res, 200, { ...JSON.parse(first), again: true }); }
  await redis(['ZINCRBY', 'lb', String(p.pts), b.player], ['HSET', 'names', b.player, name], ['HSET', 'last', b.player, String(now)]);
  send(res, 200, rec);
});
