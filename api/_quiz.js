/* IT Quiz Hunt — questions, answers + schedule (Anurudda's file).
   Lives in api/ so the answers stay on the server: the site gets the questions from /api/quiz (without answers,
   and only for rounds that are open) and every answer is checked by /api/answer. vercel.json blocks direct
   downloads of this file. Local testing without the API (tools/serve.ps1): the page loads this file itself and
   plays offline (scores stay in that browser).
   The hunt runs on two days only: round 1 on Thu 17 Dec, round 2 on Fri 18 Dec (party day, until 10 PM: moved from 5 PM on 18 Dec).
   Each question is a yellow "?" sticky note stuck on something in the 3D map. spot = where (hideAt() in map/map.js):
   laptops: vip1-laptop..vip5-laptop (on the screen), dj-laptop, bar-laptop, sitting-laptop1..2 (on the lid);
   vip1-tv; pictures: vip2-art..vip5-art, buffet-wreath, buffet-art1..2, bar-art, hall-art1..3, resting-art1..3;
   calendars: buffet-calendar, hall-calendar, resting-calendar; washM-mirror1..2, washF-mirror1..2 (under the signs by the washroom doors).
   (Flat cards on tables / chairs also work: vip1-table, vip1-chair, buffet-chair4, bar-stool2, washM-sink1…)
   Round 2: only the places are here. Its questions and answers are in tools/quiz-secret.json (only on Ishanka's computer, the repo is
   public), locked into api/_secret.js by tools/secret.ps1; the server opens it with QUIZ_SECRET_KEY.
   Keep every question on its own spot.
   id must stay unique and never change once the round is open (scores are stored by id).
   level = easy | medium | hard, 4 options and the index (0–3) of the right one.
   The questions are in Sinhala and about the people in the 3D map and what they say (people/characters.js `lines`):
   if a line there changes, check its question here. No technical questions on purpose (since 16 Dec). */

globalThis.QUIZ_CONFIG = {
  // each round unlocks at 00:00 Sri Lanka time on its date
  rounds: [
    { n:1, opens:'2026-12-17', closes:'2026-12-18T00:00:00+05:30', name:'Thursday' },   // closes = its notes leave the map (asked 18 Dec), the points stay
    { n:2, opens:'2026-12-18', name:'Party day', points:150, double:5 }   // points = the same for every question of the round (else by level, below; the level is never shown). double = how many questions a player may bet on (x2 when right, minus the points when wrong)
  ],
  closes: '2026-12-18T22:00:00+05:30',      // leaderboard closes, winners announced at the party
  flash: { at:'2026-12-18T20:00:00+05:30', gap:120 },   // ⚡ flash questions start by themselves: f1 at 8 PM, the next every gap seconds (api/flash.js)
  points: { easy:100, medium:200, hard:300 },
  speedBonus: 50                            // extra points for answering fast (full bonus under 5 s, none after 30 s)
};

globalThis.QUIZ_QUESTIONS = [
  /* ========== Round 1 · Thu 17 Dec ========== */
  { id:'r1q1', round:1, spot:'vip1-laptop', level:'easy', topic:'කවුද කිව්වේ?',
    q:'"කමෝන් පුතා! ස්මාර්ට් වෙන්න" කියලා හැමෝවම ස්මාර්ට් කරන්නේ කවුද?',
    options:['බොස්','ඩුකා','තුසිත','මංජුල'], answer:0,
    note:'VIP 1 එකේ meeting එකක් අස්සෙත් බොස්ගේ ඇහැ උඹලා දිහා. ස්මාර්ට් වෙයල්ලා!' },
  { id:'r1q2', round:1, spot:'vip3-laptop', level:'easy', topic:'කවුද කිව්වේ?',
    q:'"බොනියා දැක්කද බන්?" කිය කියා පාටිය පුරා හොයන්නේ කවුද?',
    options:['ඉමන්දි','නවෝදා','හර්ෂනි','සස්වි'], answer:1,
    note:'බොනානිත් ඒ වෙලාවෙම නවෝදාව හොයනවා. දෙන්නම රවුම් ගහනවා.' },
  { id:'r1q3', round:1, spot:'vip5-laptop', level:'medium', topic:'අභිරහස',
    q:'කලණගේ පඩියට මොකද වුණේ?',
    options:['බෝනස් එකක් ආවා','හොරු ගත්තා','වතුර ආවා','තාම ලෝඩ් වෙනවා'], answer:2,
    note:'Water came to my salary. ඉංග්‍රීසි මිස් මේක දැක්කොත් ඉවරයි.' },
  { id:'r1q4', round:1, spot:'dj-laptop', level:'easy', topic:'අභිරහස',
    q:'සුරාජ් පිඟානක් ඉල්ලන්නේ මොකටද?',
    options:['බිරියානි කන්න','නළලේ ගහගන්න','සෙල්ෆි එකකට','හෝදන්න'], answer:1,
    note:'කෙල්ලෙක් සෙට් කරලා දුන්නොත් පිඟාන ඕන වෙන්නේ නෑ.' },
  { id:'r1q5', round:1, spot:'sitting-laptop1', level:'medium', topic:'අභිරහස',
    q:'තිළිණ ගන්න හොයන වාහනේ මොකක්ද?',
    options:['ත්‍රීවීල් එකක්','ලෑන්ඩ් මාස්ටර් එකක්','බයිසිකලයක්','මිනි එකක්'], answer:3,
    note:'විකුණන්න කෙනෙක් ඉන්නවා නම් බාර් එක ළඟට එන්න.' },
  { id:'r2q1', round:1, spot:'vip2-art', level:'easy', topic:'අභිරහස',
    q:'ගයාන්ට සෙට් වුණේ මොකාද?',
    options:['පට්ට සයිස් කිඹුලෙක්','අලියෙක්','ක්ලයන්ට් කෙනෙක්','පූස් පැටියෙක්'], answer:0,
    note:'පට්ට රහයි කියලත් කිව්වා. තව ප්‍රශ්න අහන්න එපා.' },
  { id:'r2q2', round:1, spot:'vip4-art', level:'medium', topic:'අභිරහස',
    q:'ඉමන්දි නුවරඑළියෙන් රෙකමන්ඩ් කරන්නේ මොනවද?',
    options:['ස්ට්‍රෝබෙරි','තේ','කැරට්','සීතල'], answer:2,
    note:'හාවෝ ටිකකුත් පාටියට එන්න ලෑස්තියි.' },
  { id:'r2q3', round:1, spot:'buffet-wreath', level:'easy', topic:'හිස්තැන පුරවන්න',
    q:'"කොටයි නෙවෙයි, මන් ලස්සන …" හර්ෂනි කවුද?',
    options:['රෝස මලක්','බිම්මලක්','තරුවක්','කප්කේක් එකක්'], answer:1,
    note:'Confidence එක නම් අඩි හයයි!' },
  { id:'r2q4', round:1, spot:'buffet-art1', level:'easy', topic:'කවුද කිව්වේ?',
    q:'"අද ටී ඩී එල් නෑ බන්, සැපක් දාපන්" කියලා හැමෝටම නිවාඩු දෙන්නේ කවුද?',
    options:['එරංග','දිනෙත්','සුරාජ්','චානක'], answer:3,
    note:'රූෆ් ටොප් පැත්තේ යමුද ඇහුවොත් නම් දෙපාරක් හිතන්න.' },
  { id:'r2q5', round:1, spot:'hall-art1', level:'medium', topic:'කවුද මේ?',
    q:'පාටිය පටන් ගන්නත් කලින් බෑටරි බැහැලා නිදි දෙන්නා කවුද?',
    options:['ශනදයි සඳුනියි','බොසුයි ඩුකයි','නවෝදයි බොනානියි','වරුණයි තිළිණයි'], answer:0,
    note:'Dessert එක ආවම විතරක් ඇහැරවන්න.' },
  { id:'r5q1', round:1, spot:'hall-art3', level:'easy', topic:'අභිරහස',
    q:'දිනෙත් 10ට ගෙදර දුවන්නේ ඇයි?',
    options:['නිදිමතයි','බස් එක මිස් වෙනවා','වයිෆ් ගෙදර තනියම','සින්දු ඉවරයි'], answer:2,
    note:'10යි 1ට ගියොත් ඊළඟ පාටියට දිනෙත් නෑ.' },
  { id:'r5q2', round:1, spot:'resting-art1', level:'medium', topic:'ඕඩරය',
    q:'බෝතල් දෙකට අමතරව වරුණ Spinnys එකෙන් ගේන්න කියන්නේ මොනවද?',
    options:['කොත්තුවක්','හැදැල්ලෝ එකක්','අයිස් පැකට් එකක්','පැනඩෝල් කාඩ් එකක්'], answer:1,
    note:'Bite එක නැතුව පාටියක් නෑ, ඒක නීතියක්.' },
  { id:'r5q3', round:1, spot:'resting-art2', level:'easy', topic:'කවුද කිව්වේ?',
    q:'"නෑ නෑ, මම පොඩි ගයාන්!" කියලා හැමදාම පැහැදිලි කරන්න වෙන්නේ කාටද?',
    options:['ගිහාන්','ජනක','ගයාන් චතුරංග','ලොකු ගයාන්'], answer:2,
    note:'ගයාන්ලා දෙන්නෙක් එක office එකේ. Merge conflict එකක්!' },
  { id:'r5q4', round:1, spot:'washM-mirror1', level:'easy', topic:'අභිරහස',
    q:'මොනවා නැතුවද සස්විට මොකුත්ම පේන්නේ නැත්තේ?',
    options:['වයිෆයි','කෝපි','පඩිය','කණ්ණාඩි'], answer:3,
    note:'කණ්ණාඩි දැම්මත් bug එක නම් පේන්නේ නෑ.' },
  { id:'r5q5', round:1, spot:'washF-mirror2', level:'hard', topic:'කවුද මේ?',
    q:'මයික් එක කාටවත් දෙන්නේ නැති "මයික් ටයිසන්ස්" ලා දෙන්නා කවුද?',
    options:['දිනෙතුයි එරංගයි','සංජුලයි චමෝදුයි','ලක්ෂානුයි ලවනුයි','තිළංකයි හරිතයි'], answer:0,
    note:'මයික් එක ඉල්ලන්න එපා. ඒක දැනටමත් එයාලා එක්ක යාලුයි.' },

  /* ========== Round 2 · Fri 18 Dec (party day) ========== */
  { id:'r3q1', round:2, spot:'vip2-laptop', level:'easy', topic:'කවුද කිව්වේ?' },
  { id:'r3q2', round:2, spot:'vip4-laptop', level:'medium', topic:'දැන්වීමක්' },
  { id:'r3q3', round:2, spot:'vip1-tv', level:'easy', topic:'කවුද කිව්වේ?' },
  { id:'r3q4', round:2, spot:'bar-laptop', level:'medium', topic:'අභිරහස' },
  { id:'r3q5', round:2, spot:'sitting-laptop2', level:'medium', topic:'අභිරහස' },
  { id:'r4q1', round:2, spot:'vip3-art', level:'easy', topic:'හිස්තැන පුරවන්න' },
  { id:'r4q2', round:2, spot:'vip5-art', level:'medium', topic:'කවුද මේ?' },
  { id:'r4q3', round:2, spot:'buffet-calendar', level:'hard', topic:'කවුද කිව්වේ?' },
  { id:'r4q4', round:2, spot:'buffet-art2', level:'medium', topic:'කවුද කිව්වේ?' },
  { id:'r4q5', round:2, spot:'hall-art2', level:'easy', topic:'අපරාධ විමර්ශනය' },
  { id:'r6q1', round:2, spot:'hall-calendar', level:'easy', topic:'හිස්තැන පුරවන්න' },
  { id:'r6q2', round:2, spot:'bar-art', level:'easy', topic:'අභිරහස' },
  { id:'r6q3', round:2, spot:'resting-art3', level:'hard', topic:'කවුද කිව්වේ?' },
  { id:'r6q4', round:2, spot:'washM-mirror2', level:'medium', topic:'අභිරහස' },
  { id:'r6q5', round:2, spot:'washF-mirror1', level:'easy', topic:'Dress code' },
  { id:'r7q1', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r7q2', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r7q3', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r7q4', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r7q5', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r8q1', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r8q2', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r8q3', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r8q4', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' },
  { id:'r8q5', round:2, opens:'2026-12-18T16:30:00+05:30', spot:'late', level:'medium', topic:'IT 😂' }   // 10 more at 4:30 PM on the 18th (asked that day): `opens` = per question
];

// Photo puzzles (17 Dec): 12 pieces, 3 across and 4 down, to swap back into place (api/puzzle.js, map.js `puzBoard`)
globalThis.QUIZ_PUZZLES = [
  { id:'pz1', opens:'2026-12-17', img:'assets/opt/puzzle-1.jpg', pts:100 },
  { id:'pz2', opens:'2026-12-18', img:'assets/opt/puzzle-2.jpg', pts:100 }   // opens at 00:00
];
// a random order that is always the same for one `seed` (a player id): seededOrder(n, seed) = 0..n-1 mixed; cyc = nothing stays in its place
globalThis.seededOrder = (n, seed, cyc) => {
  let h = 2166136261; for(const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const o = Array.from({ length:n }, (_, i)=>i);
  for(let i = n - 1; i > 0; i--){ h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = (h >>> 8) % (cyc ? i : i + 1); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
};
globalThis.quizShuffle = (id, player) => seededOrder(12, id + player, true);

// round 2: the same 15 places, but another question in each for every player (so "it is on the bar laptop" is no help to a friend)
globalThis.quizSpots = player => { const qs = QUIZ_QUESTIONS.filter(q=>q.round === 2 && !q.opens), o = seededOrder(qs.length, 'spots' + player);
  const m = Object.fromEntries(qs.map((q, i)=>[q.id, qs[o[i]].spot]));
  // the 4:30 PM ones go on round 1's old spots, but not where this player's golden notes are (_lib.js goldPlace)
  const r1 = QUIZ_QUESTIONS.filter(q=>q.round === 1).map(q=>q.spot), gold = ['g1', 'g2'].map(g=>r1[seededOrder(r1.length, g + player)[0]]),
    free = r1.filter(s=>!gold.includes(s)), o2 = seededOrder(free.length, 'late' + player);
  QUIZ_QUESTIONS.filter(q=>q.opens).forEach((q, i)=>{ m[q.id] = free[o2[i % free.length]]; });
  return m; };
// golden note 3 (7 PM): one of round 1's spots that has neither g1, g2 nor a 4:30 question for this player (_lib.js goldPlace)
globalThis.quizGold3 = player => { const r1 = QUIZ_QUESTIONS.filter(q=>q.round === 1).map(q=>q.spot), gold = ['g1', 'g2'].map(g=>r1[seededOrder(r1.length, g + player)[0]]),
  free = r1.filter(s=>!gold.includes(s)), o2 = seededOrder(free.length, 'late' + player); return free[o2[QUIZ_QUESTIONS.filter(q=>q.opens).length % free.length]]; };

// the API (Node) reads it with require(); the page (offline mode) loads it as a plain script
if(typeof module !== "undefined") module.exports = { config: globalThis.QUIZ_CONFIG, questions: globalThis.QUIZ_QUESTIONS, puzzles: globalThis.QUIZ_PUZZLES, shuffle: globalThis.quizShuffle, spotsFor: globalThis.quizSpots, gold3: globalThis.quizGold3 };
