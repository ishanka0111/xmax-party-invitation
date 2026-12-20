/* GET /api/wrapped?player=<id>  ->  your own Party Wrapped (after the party, 20 Dec): rank, points by kind, fastest answer,
   X2 bets, flash / golden results, a title… (_wrap.js). Only for an id that belongs to a name + PIN (owner, login.js):
   the id is the key, the page gets it from /api/login with the PIN. 404 = no score under this id (or caught). */
const { SECRET, hasRedis, redis, validPlayer, send, handler } = require('./_lib.js');
const { wrapped } = require('./_wrap.js');

module.exports = handler('GET', async (req, res) => {
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  if(!SECRET.open) return send(res, 503, { error: 'locked' });
  const pid = req.query.player; if(!validPlayer(pid)) return send(res, 400, { error: 'bad' });
  const [name] = await redis(['HGET', 'owner', pid]); if(!name) return send(res, 401, { error: 'login' });
  const w = await wrapped(pid); if(!w) return send(res, 404, { error: 'none' });
  send(res, 200, w);
});
