/* 🚩 Anti-cheat (18 Dec): playing through an AI tool / browser agent is not allowed.
   POST /api/flag { player, kind, detail }   kind: trap (the hidden "AI assistant" button on the quiz card: no human sees it),
                                             bot (navigator.webdriver / headless), copy (copied a question), away (left mid-question)
                                             -> { caught }   (caught = a strong sign: trap, bot, or answers from outside LK, see _lib.js)
   GET  /api/flag                            -> { list:[{ name, why }] }  the ones caught (the tablet in BOSS's room, map.js)
   GET  /api/flag?player=<id>                -> { caught, log:[…] }  your own proof (the red screen shows it)
   GET  /api/flag?all=1&player=<Ishanka's id> = the same as the host (the admin)
   GET  /api/flag?host=<key>                 -> { all:[{ id, name, n, first, last, detail, strong, log:[…] }] }  everything + proof
   Proof = flaglog:<player> (_lib.js): what happened, when, which question, the country + city and the browser of the request.
   Caught players are off the leaderboard (leaderboard.js). Undo one: HDEL flags <player id> in Upstash. */
const { SECRET, flag, hasRedis, redis, validPlayer, send, handler, body } = require('./_lib.js');
const KINDS = ['trap', 'bot', 'copy', 'away', 'js'];
const ADMIN = 'Ishanka';
const WHY = { trap: 'මිනිස්සුන්ට නොපේන AI button එක click කළා 🤖', bot: 'Automation / bot browser එකක් 🤖', country: 'ලංකාවෙන් පිට server එකක browser එකකින් උත්තර දුන්නා 🌍' };
const log = async id => ((await redis(['LRANGE', 'flaglog:' + id, '0', '-1']))[0] || []).map(v => JSON.parse(v));

module.exports = handler(['GET', 'POST'], async (req, res) => {
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  if(req.method === 'GET'){   // (page.js adds ?player= to every call: the host key is looked at first)
    // the host key, or Ishanka (the admin, asked 18 Dec) playing with his own PIN-checked id (owner = the name the PIN gave it)
    const isHost = (!!SECRET.host && req.query.host === SECRET.host) || (!!req.query.all && validPlayer(req.query.player) && (await redis(['HGET', 'owner', req.query.player]))[0] === ADMIN);
    if(!isHost && validPlayer(req.query.player)){
      const [v] = await redis(['HGET', 'flags', req.query.player]), f = v ? JSON.parse(v) : null;
      return send(res, 200, { caught: !!(f && f.strong), log: f ? await log(req.query.player) : [] });
    }
    const [fl] = await redis(['HGETALL', 'flags']), rows = [];
    for(let i = 0; i < (fl || []).length; i += 2) rows.push({ id: fl[i], ...JSON.parse(fl[i + 1]) });
    const nameless = rows.filter(r => !r.name);   // caught before they had a PIN: their name from the PIN, if they made one later
    if(nameless.length){ const [ns] = await redis(['HMGET', 'owner', ...nameless.map(r => r.id)]); nameless.forEach((r, i) => r.name = (ns && ns[i]) || ''); }
    if(isHost){ for(const r of rows) r.log = await log(r.id); return send(res, 200, { all: rows }); }
    res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=10');
    const list = rows.filter(r => r.strong && r.name).sort((a, b) => a.first - b.first)
      .map(r => ({ name: r.name, why: WHY[['trap', 'bot', 'country'].find(k => r.n[k])] || '🤖' }));
    return send(res, 200, { list });
  }
  const b = body(req);
  if(!validPlayer(b.player) || !KINDS.includes(b.kind)) return send(res, 400, { error: 'bad' });
  const f = await flag(b.player, b.kind, b.detail, req);
  send(res, 200, { caught: !!f.strong });
});
