/* Museum of the Night + Party Wrapped (20 Dec, after the party): everything is worked out from what the quiz kept in Redis
   (_lib.js has the keys). Nothing new is stored. Players caught cheating (flags, strong) are left out of every list and name,
   kept secret on purpose (the museum never says why). Used by museum.js (everyone) and wrapped.js (your own). */
const { SECRET, QS, PUZZLES, redis } = require('./_lib.js');

const pairs = flat => { const o = {}; for(let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1]; return o; };
const kindOf = id => /^f\d/.test(id) ? 'flash' : /^g\d/.test(id) ? 'gold' : /^pz\d/.test(id) ? 'puzzle' : 'q';
const qById = id => QS.find(q => q.id === id);
const short = (s, n = 90) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// every player with a score: { id, name, pts, last, rank, ans:{ id: rec } }, best first (same order as leaderboard.js)
async function loadAll(){
  const [flat, names, last, fl] = await redis(['ZREVRANGE', 'lb', '0', '-1', 'WITHSCORES'], ['HGETALL', 'names'], ['HGETALL', 'last'], ['HGETALL', 'flags']);
  const LBL = { GayanC: 'Gayan C', ChamodH: 'Chamodh (hoda)', Aunty: 'T-Aunty' }, N = Object.fromEntries(Object.entries(pairs(names)).map(([k, v]) => [k, LBL[v] || v])), L = pairs(last), F = pairs(fl), caught = new Set(Object.keys(F).filter(k => { try { return JSON.parse(F[k]).strong; } catch(e){ return false; } }));
  const rows = [];
  for(let i = 0; i < (flat || []).length; i += 2) if(!caught.has(flat[i])) rows.push({ id: flat[i], name: N[flat[i]] || 'Player', pts: Number(flat[i + 1]), last: Number(L[flat[i]]) || Infinity });
  rows.sort((a, b) => b.pts - a.pts || a.last - b.last);
  rows.forEach((r, i) => { r.rank = i + 1; });
  const ans = rows.length ? await redis(...rows.map(r => ['HGETALL', 'ans:' + r.id])) : [];
  rows.forEach((r, i) => { r.ans = {}; for(const [k, v] of Object.entries(pairs(ans[i]))){ try { r.ans[k] = JSON.parse(v); } catch(e){} } });
  return rows;
}

// how everyone did on each quiz question: { id: { n, right, picks:[count per option] } }
function perQuestion(rows){
  const s = {};
  for(const r of rows) for(const [id, a] of Object.entries(r.ans)){ if(kindOf(id) !== 'q') continue;
    const x = s[id] = s[id] || { n: 0, right: 0, picks: [0, 0, 0, 0] }; x.n++; if(a.ok) x.right++; if(Number.isInteger(a.choice) && a.choice < 4) x.picks[a.choice]++; }
  return s;
}

const winnersOf = async (key, ids, byId) => { const lists = ids.length ? await redis(...ids.map(id => ['LRANGE', key + id, '0', '-1'])) : [];
  return Object.fromEntries(ids.map((id, i) => [id, (lists[i] || []).filter(p => byId[p]).map(p => byId[p].name)])); };

// the museum (everyone): the final top 10, the flash room, the golden notes, the puzzles and the quiz facts
async function museum(){
  const rows = await loadAll(), byId = Object.fromEntries(rows.map(r => [r.id, r])), per = perQuestion(rows);
  const flashIds = (SECRET.flash || []).map(f => f.id), goldIds = (SECRET.golden || []).map(g => g.id);
  const [fw, gw, fn] = await Promise.all([winnersOf('flashwin:', flashIds, byId), winnersOf('goldwin:', goldIds, byId), redis(['HGETALL', 'flashn'])]);
  const flashN = pairs(fn[0]);
  const flash = (SECRET.flash || []).map((f, i) => ({ id: f.id, n: i + 1, q: f.q, options: f.options, answer: f.answer, answered: Number(flashN[f.id]) || 0, winners: fw[f.id].slice(0, 5) }));
  const golden = (SECRET.golden || []).map(g => ({ id: g.id, at: g.at, title: g.title, text: g.text, code: g.code || null, pts: g.pts || [200, 100, 50],
    solved: gw[g.id].length, top: gw[g.id].slice(0, 3) }));
  const puzzles = PUZZLES.map(p => { const done = rows.filter(r => r.ans[p.id] && r.ans[p.id].ok).sort((a, b) => a.ans[p.id].at - b.ans[p.id].at);
    return { id: p.id, img: p.img, solved: done.length, first: done.slice(0, 3).map(r => r.name) }; });
  // quiz facts
  const qs = Object.entries(per).filter(([id, x]) => x.n >= 3 && qById(id) && qById(id).q).map(([id, x]) => ({ id, ...x, pct: Math.round(x.right / x.n * 100), q: qById(id) }));
  const hard = qs.slice().sort((a, b) => a.pct - b.pct)[0], easy = qs.slice().sort((a, b) => b.pct - a.pct)[0];
  let trap = null;   // the wrong answer most people fell for
  for(const x of qs){ x.picks.forEach((c, i) => { if(i !== x.q.answer && (!trap || c > trap.count)) trap = { count: c, of: x.n, q: short(x.q.q), wrong: x.q.options[i], right: x.q.options[x.q.answer] }; }); }
  let fast = null, owl = null, early = null, answers = 0, right = 0, x2 = 0, x2won = 0;
  for(const r of rows) for(const [id, a] of Object.entries(r.ans)){
    if(kindOf(id) !== 'q') continue; answers++; if(a.ok) right++; if(a.x2){ x2++; if(a.ok) x2won++; }
    if(a.ok && a.secs > 0 && a.secs < 900 && (!fast || a.secs < fast.secs)) fast = { name: r.name, secs: a.secs, q: short((qById(id) || {}).q, 70) };
    if(!owl || a.at > owl.at) owl = { name: r.name, at: a.at };
    if(!early || a.at < early.at) early = { name: r.name, at: a.at };
  }
  const q = x => x && { q: short(x.q.q), pct: x.pct, n: x.n, answer: x.q.options[x.q.answer] };
  return { players: rows.length, top: rows.slice(0, 10).map(r => ({ rank: r.rank, name: r.name, pts: r.pts })),
    flash, golden, puzzles, lines: Object.fromEntries(rows.map(r => [r.name, (SECRET.lines || {})[r.name] || linesOf(stats(r, rows, per))])),   // written by hand per person (quiz-secret.json `lines`), else made here
    facts: { answers, pctRight: answers ? Math.round(right / answers * 100) : 0, x2, x2won, hardest: q(hard), easiest: q(easy), trap, fastest: fast, owl, early } };
}

// your own Wrapped
async function wrapped(pid){
  const rows = await loadAll(), me = rows.find(r => r.id === pid); if(!me) return null;
  return stats(me, rows, perQuestion(rows));
}
// one player's night (the Wrapped slides, and the lines their character says in the map: linesOf)
function stats(me, rows, per){
  const A = Object.entries(me.ans), qa = A.filter(([id]) => kindOf(id) === 'q');
  const right = qa.filter(([, a]) => a.ok), sum = k => A.filter(([id, a]) => kindOf(id) === k && (a.ok || a.x2)).reduce((s, [, a]) => s + (a.pts || 0), 0);
  const timed = right.filter(([, a]) => a.secs > 0 && a.secs < 900);
  const fastest = timed.slice().sort((a, b) => a[1].secs - b[1].secs)[0], slowest = qa.filter(([, a]) => a.secs > 0 && a.secs < 900).sort((a, b) => b[1].secs - a[1].secs)[0];
  // the hardest one you still got right (fewest people did)
  const brag = right.map(([id]) => ({ id, x: per[id] })).filter(o => o.x && o.x.n >= 3).sort((a, b) => a.x.right / a.x.n - b.x.right / b.x.n)[0];
  const x2 = qa.filter(([, a]) => a.x2), x2won = x2.filter(([, a]) => a.ok);
  const bonus = right.reduce((s, [, a]) => s + (a.bonus || 0), 0);
  const flash = A.filter(([id, a]) => kindOf(id) === 'flash').map(([id, a]) => ({ id, ok: !!a.ok, rank: a.rank || null, pts: a.pts || 0 }));
  const gold = A.filter(([id, a]) => kindOf(id) === 'gold' && a.ok).map(([id, a]) => ({ id, rank: a.rank, pts: a.pts }));
  const puzzles = A.filter(([id, a]) => kindOf(id) === 'puzzle' && a.ok).length;
  const times = A.map(([, a]) => a.at).filter(Boolean).sort((a, b) => a - b);
  const pts = { quiz: sum('q'), flash: sum('flash'), gold: sum('gold'), puzzle: sum('puzzle') };
  const avgRight = rows.length ? rows.reduce((s, r) => { const q = Object.entries(r.ans).filter(([id]) => kindOf(id) === 'q'); return s + (q.length ? q.filter(([, a]) => a.ok).length / q.length : 0); }, 0) / rows.length : 0;
  const pct = qa.length ? right.length / qa.length : 0;
  const nightOwl = times.length && new Date(times[times.length - 1]).getUTCHours() + 5.5 >= 21;   // last answer after 9 PM (Sri Lanka)
  // one title, the first that fits
  const title = me.rank === 1 ? ['👑', 'Party Champion', 'Leaderboard එකේ උඩින්ම. සෙට් එකටම ලොක්කා!']
    : me.rank <= 3 ? ['🏆', 'Podium Legend', `Top 3 එකේ. #${me.rank}!`]
    : flash.filter(f => f.pts).length >= 2 ? ['⚡', 'Flash King', 'තත්පර 10න් උත්තර දෙන්න උඹට තමයි පුළුවන්.']
    : gold.length >= 2 ? ['🌟', 'Golden Hunter', 'රන් කොල හොයන්න උඹට තමයි ඇහැ.']
    : x2.length >= 3 && x2won.length >= x2.length - 1 ? ['🎲', 'X2 Gambler', 'Double or nothing. උඹ double එක ගත්තා.']
    : pct >= .8 && qa.length >= 10 ? ['🧠', 'Office Encyclopedia', 'ඔෆිස් එකේ හැමෝගෙම කතා උඹ දන්නවා 👀']
    : fastest && fastest[1].secs < 5 ? ['🚀', 'Speed Runner', 'කියවන්නත් කලින් උත්තර දුන්නා වගේ.']
    : nightOwl ? ['🦉', 'Night Owl', 'පාටිය මැද්දෙත් quiz එක ගැහුවා.']
    : puzzles >= 2 ? ['🧩', 'Puzzle Master', 'කෑලි 12ම හරියට.']
    : ['🎄', 'Party Animal', 'ආවා, ගැහුවා, ගියා. ඒ ඇති!'];
  return { name: me.name, rank: me.rank, players: rows.length, pts: me.pts, top: me.rank <= 3,
    beat: rows.length > 1 ? Math.round((rows.length - me.rank) / (rows.length - 1) * 100) : 100,
    answered: qa.length, right: right.length, pct: Math.round(pct * 100), avgPct: Math.round(avgRight * 100), bonus, by: pts,
    fastest: fastest && { secs: fastest[1].secs, q: short((qById(fastest[0]) || {}).q, 80) },
    slowest: slowest && { secs: slowest[1].secs, q: short((qById(slowest[0]) || {}).q, 80) },
    brag: brag && { q: short((qById(brag.id) || {}).q, 80), pct: Math.round(brag.x.right / brag.x.n * 100) },
    x2: { bets: x2.length, won: x2won.length }, flash, gold, puzzles,
    first: times[0] || null, last: times[times.length - 1] || null, title: { icon: title[0], name: title[1], text: title[2] },
    x2lost: -x2.filter(([, a]) => !a.ok).reduce((s, [, a]) => s + (a.pts || 0), 0) };
}

// what a player's character says in the map (20 Dec; the hand-written ones in quiz-secret.json `lines` come first): only from their own data, said by them, in the first person.
// Rank and points only for the top 10 (already on the TV); nothing at all for players caught cheating (left out in loadAll).
function linesOf(w){   // 3 at most: the title, the rank (top 10 only), the best thing of their night
  const L = [`මගේ Party Wrapped title එක ${w.title.icon} "${w.title.name}"! ඔයාගේ එක මොකක්ද? 👀`];
  if(w.rank <= 10) L.push(w.rank <= 3 ? `Dance floor එකේ statue එක දැක්කද? ඒ මම! #${w.rank} 🏆` : `Leaderboard එකේ මම #${w.rank}. ලකුණු ${w.pts} 💪`);
  const fw = w.flash.filter(f => f.pts).sort((a, b) => a.rank - b.rank), gw = w.gold.slice().sort((a, b) => a.rank - b.rank);
  const best = [
    fw.length && (fw[0].rank === 1 ? 'Flash ප්‍රශ්නෙකට මම #1! තත්පර 10න් ⚡' : `Flash ප්‍රශ්න ${fw.length}කින් ලකුණු ගත්තා ⚡ හොඳම එක #${fw[0].rank}`),
    gw.length && `Golden note ${gw[0].id.slice(1)} එකේ code එක මම හොයාගත්තා 🌟 #${gw[0].rank}`,
    w.answered >= 5 && w.pct >= 75 && `ප්‍රශ්න ${w.answered}න් ${w.right}ක්ම හරි ✅`,
    w.title.name !== 'Speed Runner' && w.fastest && w.fastest.secs >= 1 && w.fastest.secs < 8 && `එක ප්‍රශ්නෙකට මම උත්තර දුන්නේ තත්පර ${w.fastest.secs}න් 🚀`,
    w.x2.bets && !w.x2lost && `X2 ${w.x2.bets}ක් ගැහුවා, ඔක්කොම දිනුවා 🎲😎`,
    w.puzzles >= 2 && 'Puzzle දෙකම මම හැදුවා 🧩',
  ].find(Boolean);
  if(best) L.push(best);
  return L.slice(0, 3);
}

module.exports = { museum, wrapped };
