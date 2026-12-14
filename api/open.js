/* POST /api/open { player, id }  — a card was opened: remember when (first time only), for the speed bonus. */
const { QS, hasRedis, redis, isOpen, isPreview, validPlayer, send, handler, body } = require('./_lib.js');

module.exports = handler('POST', async (req, res) => {
  const { player, id } = body(req), now = Date.now(), q = QS.find(x => x.id === id);
  if(isPreview(req)) return send(res, 200, { ok: true });
  if(!q || !validPlayer(player)) return send(res, 400, { error: 'bad' });
  if(!isOpen(q, now, false)) return send(res, 403, { error: 'closed' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  await redis(['HSETNX', 'open:' + player, id, String(now)]);
  send(res, 200, { ok: true });
});
