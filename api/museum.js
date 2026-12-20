/* GET /api/museum  ->  the Museum of the Night (after the party, 20 Dec): the final top 10, the flash questions with their
   winners, the golden notes (codes revealed) with the first three, the puzzles and the quiz facts. Public, cached 5 minutes.
   Worked out in _wrap.js from what the quiz kept; caught cheaters are left out of every name. */
const { SECRET, hasRedis, send, handler } = require('./_lib.js');
const { museum } = require('./_wrap.js');

module.exports = handler('GET', async (req, res) => {
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  if(!SECRET.open) return send(res, 503, { error: 'locked' });
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  send(res, 200, await museum());
});
