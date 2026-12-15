/* Party characters: our office buddies in the 3D map (cartoon look, no photos).
   Plain script, loaded before the page scripts. Edit freely, one entry per person.

   gender   'm' | 'f'            (f = black / red dress code; ladies to be added later)
   build    'medium' | 'tall-slim' | 'tall-big' | 'very-tall-gym' | 'medium-big' | 'short' | 'short-big'
   age      '20-30' | '30-40' | '40-50' | '50-60'   (50+ gets grey hair)
   top      'tshirt' | 'shirt'   topColor: '#rrggbb'   sleeves: 'long' | 'short' | 'none' (arm-cut)
   tucked   true = shirt tucked in with a belt     pockets: true = two chest pockets
   pants    'denim' | 'black'
   extras   'specs' | 'airpods' | 'watch' | 'smartwatch' | 'necklace' | 'ring' | 'tattoo' (left forearm)
   hair     'short' | 'combed' | 'wavy' | 'midlong' | 'balding'
   beard    'none' | 'short' | 'full' | 'trim'
   skin     optional: 'fair' | 'wheat' | 'brown' | 'dark'   (left out = a mix)
   home     where they hang out: 'vip1' | 'vip2' (the office chair at VIP 2's desk) | 'bar' | 'dance' | 'sitting'
            | 'karaoke' (by the JBL speaker, two spots: does 'sing' = a mic, and "give me the mic" is always refused)
            fixed spots (one person each, there all night, not in the walk-up chats):
            'dj' (behind the decks, a hand in the air)
            | 'sleep' (the bean bags in the resting area: first = left bag)
   does     what they do there: 'meeting' | 'drink' | 'dance' | 'chat' | 'laptop' | 'sing'
   stay     true = never goes anywhere, stays at home all night
   lines    what they say (speech bubble when they chat or when you walk up to them)

   Everybody also wanders now and then: buffet, bar, dance floor, the tree, a VIP room,
   the washroom, or over to a friend for a chat, then goes back home. */
const CHARACTERS = [
  { name:'BOSS', gender:'m', build:'medium', age:'50-60',
    top:'shirt', topColor:'#F2F2F2', sleeves:'long', tucked:true, pants:'denim',
    extras:['specs'], hair:'combed', beard:'none',
    home:'vip1', does:'meeting',
    lines:['AI use karapan!', 'Adventure ekak yanne nedda?'] },
  { name:'Thilina', gender:'m', build:'tall-slim', age:'40-50',
    top:'shirt', topColor:'#2F5F9E', sleeves:'short', tucked:false, pants:'denim',
    extras:['specs', 'airpods', 'smartwatch'], hair:'short', beard:'none',
    home:'bar', does:'drink',
    lines:['SP liyaddi piliwelakata liyapan!'] },
  { name:'Era', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#16181D', pants:'denim',
    extras:['watch'], hair:'short', beard:'short',
    home:'sitting', does:'laptop',
    lines:['OGF eke network eka kelewela ban'] },
  { name:'Thusitha', gender:'m', build:'short-big', age:'30-40',
    top:'tshirt', topColor:'#1E3A8A', pants:'denim',
    extras:['necklace', 'ring', 'watch'], hair:'short', beard:'short',
    home:'bar', does:'drink',
    lines:['Aluth business ekakata athagahanna podi idea ekak thiyanawa'] },
  { name:'Chamod', gender:'m', build:'tall-big', age:'20-30',
    top:'tshirt', topColor:'#0F0F12', pants:'denim',
    extras:[], hair:'wavy', beard:'full',
    home:'dance', does:'dance',
    lines:['Case ekak nam kiyapan, allagena gahamu okata'] },
  { name:'Varuna', gender:'m', build:'medium-big', age:'20-30',
    top:'tshirt', topColor:'#2563EB', pants:'denim',
    extras:['airpods', 'necklace', 'ring', 'watch'], hair:'short', beard:'short',
    home:'bar', does:'drink',
    lines:['Thawa bothal dekai, Spinnys eken hedello ekai genin'] },
  { name:'Sanjula', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#1D4ED8', pants:'denim',
    extras:['airpods', 'watch'], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['Sura patta modayek bn'] },
  { name:'Prasan', gender:'m', build:'very-tall-gym', age:'20-30',
    top:'tshirt', topColor:'#16181D', pants:'denim',
    extras:[], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['Doniwa hambela ennam mchn, ada bonn ba'] },
  { name:'Suraj', gender:'m', build:'short', age:'20-30',
    top:'tshirt', topColor:'#0F2A6B', pants:'denim',
    extras:['airpods', 'watch'], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['Sanjula patta modaya bn'] },
  { name:'Dineth', gender:'m', build:'short', age:'20-30',
    top:'shirt', topColor:'#141418', sleeves:'long', tucked:false, pockets:true, pants:'black',
    extras:['specs', 'watch'], hair:'short', beard:'short',
    home:'karaoke', does:'sing',   // one of the Mic Tysons: sings by the JBL, never passes the mic
    lines:['MY mic. MY rules 🎤', 'Ada bonne na, ikmanata yanna oni anniversary ekak'] },
  { name:'Anurudda', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#1E40AF', pants:'denim',
    extras:['necklace', 'ring', 'watch'], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['Hawasata 100 damu sadellen'] },
  { name:'Duka', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#18181B', pants:'denim',
    extras:['watch'], hair:'midlong', beard:'trim',
    home:'sitting', does:'chat',
    lines:['DTAP project eke PR eka ready da?'] },
  { name:'Gayan', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#1D4ED8', pants:'denim',
    extras:['watch'], hair:'balding', beard:'none',
    home:'sitting', does:'chat',
    lines:['Hindi sinduwak dapan'] },
  { name:'Deshika', gender:'m', build:'tall-big', age:'20-30',
    top:'tshirt', topColor:'#0B0B0E', pants:'denim',
    extras:['specs', 'watch'], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['VPN issue ekak thiyenne oy'] },
  { name:'Kalana', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#1E3A8A', pants:'denim',
    extras:['watch'], hair:'short', beard:'short',
    home:'sitting', does:'chat',
    lines:['Sudu nonagen call ekak enawa'] },
  { name:'Shamendra', gender:'m', build:'medium', age:'20-30', skin:'fair',
    top:'shirt', topColor:'#1E3A8A', sleeves:'long', tucked:true, pants:'black',
    extras:['watch'], hair:'short', beard:'none',
    home:'vip2', does:'laptop', stay:true,
    lines:['Poddak inna, me bug eka fix karala ennam 💻', 'Party eka? Deploy eka iwara unama ennam 😅'] },
  // Eranga (the other Mic Tyson), then the people with a fixed spot all night: the DJ, the two sleepers on the bean bags
  { name:'Chanaka', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#3A5F8F', sleeves:'none', pants:'denim',   // arm-cut denim T-shirt
    extras:['tattoo', 'watch'], hair:'short', beard:'none',
    home:'dj', does:'dj', stay:true,
    lines:['Hands up! 🙌', 'Next track eka bass ekka 🔊'] },
  { name:'Eranga', gender:'m', build:'medium', age:'30-40', skin:'brown',
    top:'tshirt', topColor:'#101014', pants:'denim',
    extras:['specs', 'watch'], hair:'short', beard:'short',
    home:'karaoke', does:'sing',   // the other Mic Tyson
    lines:['Next song is also ours 🎶'] },
  { name:'Shanada', gender:'m', build:'medium-big', age:'30-40',
    top:'tshirt', topColor:'#1D4ED8', pants:'denim',
    extras:['watch'], hair:'short', beard:'none',
    home:'sleep', does:'sleep', stay:true,
    lines:['Zzz… 😴'] },
  { name:'Sanduni', gender:'f', build:'medium', age:'20-30',
    top:'dress', topColor:'#B3122A', extras:[], hair:'short', beard:'none',
    home:'sleep', does:'sleep', stay:true,
    lines:['Zzz… 😴'] },
];

// Talking to someone (walk up, press T / Enter or tap "Talk to …"): they open with one of their own lines,
// then you pick a reply. `you` = your reply buttons, `doing` = their answer to "what are you doing?" (by what
// they are doing right now), `reply` = extra answers to your joke, `bye` = goodbye.
// The other keys are for places (buffet, bar, …) and may be used later.
const PARTY_LINES = {
  you:   { joke:'Ela machan! 😂', doing:'Monada karanne?', bye:'Passe hambemu 👋' },
  doing: {
    meeting: ['Meeting ekak yanawa, poddak inna 📞', 'Year-end sync eka… ikmanata iwara karannam'],
    drink:   ['Bar eke chill karanawa 🍸', 'Ekak witharai, sathyamai 😄'],
    dance:   ['Natanawa machan, ewilla natamu! 💃', 'Me song eka maru!'],
    laptop:  ['Poddak wada… production issue ekak 😅', 'Deploy eka iwara wenakan inne'],
    chat:    ['Kathawak dagena innawa', 'Office gossip 🤫'],
    visit:   ['Yaluwo ekka katha karanawa'],
    eat:     ['Kanawa 😋 Biryani eka niyamai!'],
    selfie:  ['Selfie ekak gannawa 📸'],
    look:    ['Room eka balanawa, lassanai neda?'],
    sink:    ['Ath hodanawa 🧼'],
    sing:    ['Karaoke! Ahanna, me part eka maru 🎤', 'Encore ekak dennam 🎶'],
  },
  reply: ['Hahaha! 😂', 'Ela ela!', 'Party eka set neda? 🎄'],
  bye:   ['Hari hari, enjoy! 🎄', 'Passe hambemu machan 👋', 'Gift ekak dinapan! 🎁'],
  buffet: ['Kema nam niyamai! 😋', 'Thawa plate ekak 🍗', 'Dessert eka koheda?'],
  bar:    ['Cheers! 🥂', 'Ekak witharai… 😄'],
  dance:  ['Song eka maru! 💃', 'Hari hari, natamu!'],
  tree:   ['Selfie ekak! 📸', 'Tree eka lassanai 🎄'],
  wash:   ['Ah, eka hondai 😌'],
  hello:  ['Ah machan! 👋', 'Kohomada? 🎄', 'Party eka set da?'],
};
