/* POST /api/rename { player, name }  — change the name shown on the leaderboard (only for someone who has played). */
const { hasRedis, redis, isPreview, validPlayer, cleanName, send, handler, body } = require('./_lib.js');

module.exports = handler('POST', async (req, res) => {
  const b = body(req), name = cleanName(b.name);
  if(isPreview(req)) return send(res, 200, { ok: true });
  if(!validPlayer(b.player) || !name) return send(res, 400, { error: 'bad' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  const [s] = await redis(['ZSCORE', 'lb', b.player]);
  if(s != null) await redis(['HSET', 'names', b.player, name]);
  send(res, 200, { ok: true });
});
