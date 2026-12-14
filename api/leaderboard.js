/* GET /api/leaderboard?player=<id>[&n=10]  ->  { top:[{ rank, name, pts, me }], me:{ rank, pts } | null, players, closed }
   Same points: whoever got there first (time of the last correct answer) ranks higher. */
const { hasRedis, redis, isClosed, validPlayer, send, handler } = require('./_lib.js');

module.exports = handler('GET', async (req, res) => {
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  const pid = validPlayer(req.query.player) ? req.query.player : null;
  const n = Math.min(50, Math.max(1, parseInt(req.query.n, 10) || 10));
  const [flat, players] = await redis(['ZREVRANGE', 'lb', '0', '99', 'WITHSCORES'], ['ZCARD', 'lb']);
  const ids = [], pts = {};
  for(let i = 0; i < (flat || []).length; i += 2){ ids.push(flat[i]); pts[flat[i]] = Number(flat[i + 1]); }
  let names = [], last = [];
  if(ids.length) [names, last] = await redis(['HMGET', 'names', ...ids], ['HMGET', 'last', ...ids]);
  const rows = ids.map((id, i) => ({ id, name: names[i] || 'Player', pts: pts[id], last: Number(last[i]) || Infinity }))
    .sort((a, b) => b.pts - a.pts || (a.last - b.last) || 0);
  rows.forEach((r, i) => { r.rank = i + 1; });

  let me = null;
  if(pid){
    const row = rows.find(r => r.id === pid);
    if(row) me = { rank: row.rank, pts: row.pts };
    else {   // not in the top 100: rank by points only
      const [s, rk] = await redis(['ZSCORE', 'lb', pid], ['ZREVRANK', 'lb', pid]);
      if(s != null) me = { rank: Number(rk) + 1, pts: Number(s) };
    }
  }
  send(res, 200, {
    top: rows.slice(0, n).map(r => ({ rank: r.rank, name: r.name, pts: r.pts, me: r.id === pid })),
    me, players: Number(players) || 0, closed: isClosed(Date.now())
  });
});
