/* POST /api/login { name, player, pin? }  — a score belongs to a name (since 17 Dec): the first time, the guest picks a
   4-digit PIN for their name; on any other phone or browser the same name + PIN gives the same player back.
     without pin  ->  { exists }                  (is there a PIN for this name already?)
     with pin     ->  { ok:true, player, name }   (the id to play with; the browser keeps it)
     wrong PIN    ->  403 { error:'pin' };  no PIN for this name after the quiz closed -> 403 { error:'nopin' }, after 8 wrong ones in 10 minutes 429 { error:'tries' }
   The player id is the key to the score, so it never goes to anyone else (the leaderboard only shows names).
   First time: everything already played under this name (from any browser) is joined: the earliest answer to each question counts.
   Somebody forgot their PIN, or took a wrong name: in the Upstash console  HDEL acct "<name in small letters>"
   and they can pick a new PIN; the score stays. */
const { webcrypto } = require('crypto');
const { hasRedis, redis, isClosed, validPlayer, cleanName, send, handler, body } = require('./_lib.js');

const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
async function hashPin(pin, salt){
  const enc = new TextEncoder(), key = await webcrypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await webcrypto.subtle.deriveBits({ name:'PBKDF2', hash:'SHA-256', salt:enc.encode(salt), iterations:50000 }, key, 256));
}
const pairs = flat => { const o = {}; for(let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1]; return o; };

// put the answers of every id in `from` together under `id`
async function join(id, from, name){
  const all = await redis(...from.map(p => ['HGETALL', 'ans:' + p])), best = {};
  all.forEach(flat => { for(const [q, v] of Object.entries(pairs(flat))){ const a = JSON.parse(v); if(!best[q] || a.at < best[q].at) best[q] = a; } });
  const qs = Object.entries(best); if(!qs.length) return;
  const last = Math.max(0, ...qs.filter(([, a]) => a.ok).map(([, a]) => a.at));
  const cmds = [['HSET', 'ans:' + id, ...qs.flatMap(([q, a]) => [q, JSON.stringify(a)])],
    ['ZADD', 'lb', String(qs.reduce((s, [, a]) => s + a.pts, 0)), id], ['HSET', 'names', id, name]];
  if(last) cmds.push(['HSET', 'last', id, String(last)]);
  const others = from.filter(p => p !== id);
  if(others.length) cmds.push(['ZREM', 'lb', ...others], ['HDEL', 'names', ...others]);
  await redis(...cmds);
}

module.exports = handler('POST', async (req, res) => {
  const b = body(req), name = cleanName(b.name), key = name.toLowerCase();
  if(!name) return send(res, 400, { error: 'bad' });
  if(!hasRedis) return send(res, 503, { error: 'storage' });
  let [acct] = await redis(['HGET', 'acct', key]);
  if(b.pin == null) return send(res, 200, { exists: !!acct });
  if(typeof b.pin !== 'string' || !/^\d{4}$/.test(b.pin)) return send(res, 400, { error: 'bad' });

  // after the party (the quiz is closed) no new PINs: a name nobody has a PIN for could be taken by anyone, and with it their Wrapped
  if(!acct && isClosed(Date.now())) return send(res, 403, { error: 'nopin' });
  if(!acct){   // first time: this PIN is theirs from now on
    const [names, owners] = (await redis(['HGETALL', 'names'], ['HGETALL', 'owner'])).map(pairs);
    const mine = p => owners[p] ? owners[p].toLowerCase() === key : (names[p] || '').toLowerCase() === key;
    const from = [...new Set([...Object.keys(owners), ...Object.keys(names)])].filter(mine);
    const here = validPlayer(b.player) ? b.player : null;
    // the id they had before (a PIN reset), else this browser's own if nobody else uses it, else another one of theirs, else a new one
    const id = from.find(p => owners[p]) || (here && !owners[here] && (!names[here] || mine(here)) ? here : null) || from[0] || webcrypto.randomUUID();
    const salt = webcrypto.randomUUID(), rec = JSON.stringify({ id, salt, hash: await hashPin(b.pin, salt) });
    const [fresh] = await redis(['HSETNX', 'acct', key, rec]);
    if(fresh){
      await redis(['HSET', 'owner', id, name]);
      if(from.length > 1 || (from.length && from[0] !== id)) await join(id, [...new Set([id, ...from])], name);
      return send(res, 200, { ok: true, player: id, name });
    }
    [acct] = await redis(['HGET', 'acct', key]);   // somebody was faster: their PIN counts
  }
  const tries = 'try:' + key, [n] = await redis(['INCR', tries], ['EXPIRE', tries, '600']);
  if(n > 8) return send(res, 429, { error: 'tries' });
  const a = JSON.parse(acct);
  if(await hashPin(b.pin, a.salt) !== a.hash) return send(res, 403, { error: 'pin' });
  await redis(['DEL', tries]);
  send(res, 200, { ok: true, player: a.id, name });
});
