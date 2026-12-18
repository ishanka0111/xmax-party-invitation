/* POST /api/answer { player, id, choice, secs }  ->  { ok, pts, bonus, choice, secs, answer, note }
   Only players who have a name + PIN (login.js); the name is the one from there.
   Checked here, so the answers never reach the browser before you answer. One try per question: a second
   answer gets the first result back. The speed bonus uses the time since /api/open (secs from the browser
   is only used in preview, where nothing is stored).
   x2 (bet on when it was opened, open.js): right = its points twice, wrong = minus its points, but never below 0 in all. */
const { geo, ptsOf, QS, openRec, hasRedis, redis, isOpen, isPreview, validPlayer, score, send, handler, body } = require('./_lib.js');

const bet = (s, q, ok, x2, have) => !x2 ? s : { pts: ok ? s.pts + ptsOf(q) : -Math.min(ptsOf(q), Math.max(0, have)), bonus: s.bonus, x2: true };

module.exports = handler('POST', async (req, res) => {
  const b = body(req), now = Date.now(), q = QS.find(x => x.id === b.id), choice = b.choice;
  if(q && !q.options) return send(res, 503, { error: 'locked' });
  if(!q || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return send(res, 400, { error: 'bad' });
  if(isPreview(req)){   // check only, store nothing
    const secs = Math.max(0, Number(b.secs) || 0), ok = choice === q.answer;
    return send(res, 200, { ok, ...bet(score(q, ok, secs), q, ok, b.double, 1e9), choice, secs, at: now, answer: q.answer, note: q.note });
  }
  if(!validPlayer(b.player)) return send(res, 400, { error: 'player' });
  if(!isOpen(q, now, false)) return send(res, 403, { error: 'closed' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  await geo(req, b.player);

  const again = v => send(res, 200, { ...JSON.parse(v), answer: q.answer, note: q.note, again: true });
  const [name, op, before, have] = await redis(['HGET', 'owner', b.player], ['HGET', 'open:' + b.player, q.id], ['HGET', 'ans:' + b.player, q.id], ['ZSCORE', 'lb', b.player]);
  if(!name) return send(res, 401, { error: 'login' });
  if(before) return again(before);

  const o = openRec(op), secs = o ? Math.round((now - o.at) / 100) / 10 : 999;
  const ok = choice === q.answer, rec = { ok, ...bet(score(q, ok, secs), q, ok, o && o.bet === 2, Number(have) || 0), choice, secs, at: now };
  const [fresh] = await redis(['HSETNX', 'ans:' + b.player, q.id, JSON.stringify(rec)]);
  if(!fresh){   // answered twice at the same moment: keep the first
    const [first] = await redis(['HGET', 'ans:' + b.player, q.id]);
    return again(first);
  }
  const cmds = [['ZINCRBY', 'lb', String(rec.pts), b.player], ['HSET', 'names', b.player, name]];
  if(ok) cmds.push(['HSET', 'last', b.player, String(now)]);
  await redis(...cmds);
  send(res, 200, { ...rec, answer: q.answer, note: q.note });
});
