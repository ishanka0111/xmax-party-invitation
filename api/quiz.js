/* GET /api/quiz?player=<id>[&preview=1&key=..]
   Every question's id, round, spot, level and topic (the map hides a card for each), but the question text and
   options only for rounds that are open now. Never the answers, except for questions this player already
   answered (their result, the right answer and the note). `known` = this id belongs to a name + PIN (login.js). */
const { SECRET, CFG, QS, PUZZLES, shuffle, spotsFor, opensAt, openRec, hasRedis, redis, isOpen, isPreview, validPlayer, send, handler } = require('./_lib.js');

module.exports = handler('GET', async (req, res) => {
  const now = Date.now(), preview = isPreview(req), pid = req.query.player;
  if(!hasRedis && !preview) return send(res, 503, { error: 'storage' });
  const mine = {}, opened = {}; let name = '', known = false;
  if(!preview && validPlayer(pid)){
    const [flat, n, owner, op] = await redis(['HGETALL', 'ans:' + pid], ['HGET', 'names', pid], ['HGET', 'owner', pid], ['HGETALL', 'open:' + pid]);
    for(let i = 0; i < (flat || []).length; i += 2) mine[flat[i]] = JSON.parse(flat[i + 1]);
    for(let i = 0; i < (op || []).length; i += 2) opened[op[i]] = openRec(op[i + 1]).bet;
    name = owner || n || ''; known = !!owner;
  }
  const spots = validPlayer(pid) ? spotsFor(pid) : {};   // round 2: places mixed per player
  const questions = QS.map(q => {
    const out = { id: q.id, round: q.round, spot: spots[q.id] || q.spot, level: q.level, topic: q.topic };
    if(q.q && (isOpen(q, now, preview) || mine[q.id])){ out.q = q.q; out.options = q.options; }
    if(opened[q.id]) out.bet = opened[q.id];   // 2 = bet on (x2), 1 = opened without
    if(mine[q.id]) out.result = { ...mine[q.id], answer: q.answer, note: q.note };
    return out;
  });
  send(res, 200, {
    now, preview, name, known, locked: !SECRET.open,
    config: { rounds: CFG.rounds, closes: CFG.closes, points: CFG.points, speedBonus: CFG.speedBonus },
    questions,
    puzzles: validPlayer(pid) ? PUZZLES.map(p => preview || now >= opensAt(p) ? { id: p.id, opens: p.opens, img: p.img, pts: p.pts, order: shuffle(p.id, pid), result: mine[p.id] } : { id: p.id, opens: p.opens, pts: p.pts })   // no img = not open yet
      : []
  });
});
