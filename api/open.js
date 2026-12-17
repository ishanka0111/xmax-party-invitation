/* POST /api/open { player, id, double? }  ->  { ok, bet }
   A card was opened: remember when (first time only), for the speed bonus. double = bet on it (x2, a few times per round: `double`
   in _quiz.js): only before the question was ever opened, so nobody reads it first. bet = 2 when it counts double, else 1. */
const { QS, hasRedis, redis, isOpen, roundOf, openRec, isPreview, validPlayer, send, handler, body } = require('./_lib.js');

module.exports = handler('POST', async (req, res) => {
  const { player, id, double } = body(req), now = Date.now(), q = QS.find(x => x.id === id);
  if(isPreview(req)) return send(res, 200, { ok: true, bet: double ? 2 : 1 });
  if(!q || !validPlayer(player)) return send(res, 400, { error: 'bad' });
  if(!isOpen(q, now, false)) return send(res, 403, { error: 'closed' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  const key = 'open:' + player, max = roundOf(q).double || 0; let bet = 1;
  if(double && max){ const [all] = await redis(['HVALS', key]); if((all || []).filter(v => openRec(v).bet === 2).length < max) bet = 2; }
  const [, kept] = await redis(['HSETNX', key, id, now + (bet === 2 ? '|2' : '')], ['HGET', key, id]);
  send(res, 200, { ok: true, bet: openRec(kept).bet });
});
