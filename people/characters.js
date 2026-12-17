/* Party characters: our office buddies in the 3D map (cartoon look, no photos).
   Plain script, loaded before the page scripts. Edit freely, one entry per person.

   gender   'm' | 'f'            (f = a dress in topColor, black / red dress code; no top / pants / beard needed)
   build    'medium' | 'tall-slim' | 'tall-big' | 'very-tall-gym' | 'medium-big' | 'short' | 'short-big'
   age      '20-30' | '30-40' | '40-50' | '50-60'   (50+ gets grey hair)
   top      'tshirt' | 'shirt'   topColor: '#rrggbb'   sleeves: 'long' | 'short' | 'none' (arm-cut)
   tucked   true = shirt tucked in with a belt     pockets: true = two chest pockets
   pants    'denim' | 'black'
   extras   'specs' | 'airpods' | 'watch' | 'smartwatch' | 'necklace' | 'ring' | 'tattoo' (left forearm)
   hair     'short' | 'combed' | 'wavy' | 'midlong' | 'balding'      ladies: 'long' | 'ponytail' | 'bun'
   beard    'none' | 'short' | 'full' | 'trim'
   skin     optional: 'fair' | 'wheat' | 'brown' | 'dark'   (left out = a mix)
   home     where they hang out: 'vip1' | 'vip2' (the office chair at VIP 2's desk) | 'bar' | 'dance' | 'sitting' | 'buffet'
            | 'karaoke' (by the JBL speaker, two spots: does 'sing' = a mic, and "give me the mic" is always refused)
            fixed spots (one person each, there all night, not in the walk-up chats):
            'dj' (behind the decks, a hand in the air)
            | 'sleep' (the bean bags in the resting area: first = left bag)
   does     what they do there: 'meeting' | 'drink' | 'dance' | 'chat' | 'laptop' | 'eat' | 'sing'
   stay     true = never goes anywhere, stays at home all night
   goes     the only places they go now and then: 'dance' 'buffet' 'bar' 'tree' 'vip' 'wash' 'hello' (over to a friend),
            or one VIP room 'vip2'..'vip5' (over there for a while, then back)
   guest    false = only in the map, not in the name list guests pick from (T-Aunty)
   seat     'sofa' = in a VIP room, the sofa instead of the desk chair (with 'laptop': a laptop on the lap)
   lines    what they say (speech bubble when they chat or when you walk up to them)

   Everybody also wanders now and then: buffet, bar, dance floor, the tree, a VIP room,
   the washroom, or over to a friend for a chat, then goes back home. */
const CHARACTERS = [
  { name:'BOSS', gender:'m', build:'medium', age:'50-60',
    top:'shirt', topColor:'#F2F2F2', sleeves:'long', tucked:true, pants:'denim',
    extras:['specs'], hair:'combed', beard:'none',
    home:'vip1', does:'meeting',
    lines:['කමෝන් පුතා ! ස්මාර්ට් වෙන්න.', 'කටුසුකොන්දේ යන්නේ නැද්ද?'] },
  { name:'Thilina', gender:'m', build:'tall-slim', age:'40-50',
    top:'shirt', topColor:'#2F5F9E', sleeves:'short', tucked:false, pants:'denim',
    extras:['specs', 'airpods', 'smartwatch'], hair:'short', beard:'none',
    home:'bar', does:'drink', goes:['vip4'],   // goes over to VIP 4 now and then, and back
    lines:['Mini යක් විකුණන්න නැද්ද බන්!'] },
  { name:'Thusitha', gender:'m', build:'short-big', age:'30-40',
    top:'tshirt', topColor:'#1E3A8A', pants:'denim',
    extras:['specs', 'necklace', 'ring', 'watch'], hair:'short', beard:'short',
    home:'bar', does:'drink',
    lines:['මල්ලි ,අලුත් Business එකකට අතගහන්න පොඩි Idea එකක් තියෙනවා.', 'පඩි මදි බන්'] },
  { name:'Chamod', gender:'m', build:'tall-big', age:'20-30',
    top:'tshirt', topColor:'#0F0F12', pants:'denim',
    extras:[], hair:'wavy', beard:'full',
    home:'dance', does:'dance',
    lines:['කේස් එකක් නම් කියපන්, අල්ලගෙන ගහමු .'] },
  { name:'Varuna', gender:'m', build:'medium-big', age:'20-30',
    top:'shirt', topColor:'#4F7DB8', sleeves:'long', tucked:false, pockets:true, pants:'denim',   // denim shirt (team photo)
    extras:['airpods', 'necklace', 'ring', 'watch'], hair:'short', beard:'full',
    home:'bar', does:'drink',
    lines:['තව බෝතල් දෙකයි, Spinnys එකෙන් හැදැල්ලෝ එකකුයි ගෙනෙන්'] },
  { name:'Sanjula', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#1D4ED8', sleeves:'short', tucked:false, pants:'denim',   // open-collar short-sleeve shirt + gold chain (team photo)
    extras:['airpods', 'watch', 'necklace'], hair:'wavy', beard:'trim',
    home:'dance', does:'dance',
    lines:['මන් හුචුස් ගාලා lap එක අරන් එන්නම්.'] },
  { name:'Prasan', gender:'m', build:'very-tall-gym', age:'20-30',
    top:'tshirt', topColor:'#16181D', pants:'denim',
    extras:[], hair:'short', beard:'short',
    home:'dance', does:'dance',
    lines:['දෝණිව හම්බෙලා එන්නම් මචං, අද බොන්න බෑ.'] },
  { name:'Suraj', gender:'m', build:'short', age:'20-30',
    top:'shirt', topColor:'#0F2A6B', sleeves:'short', tucked:false, pants:'denim',   // collared short-sleeve shirt (team photo)
    extras:['airpods', 'watch'], hair:'wavy', beard:'full',
    home:'dance', does:'dance',
    lines:['පිඟානක් නැද්ද බන් නළලේ ගහගන්න.', 'කෙල්ලෙක් සෙට් කරලා දියන්කෝ මට.'] },
  { name:'Dineth', gender:'m', build:'short', age:'20-30',
    top:'shirt', topColor:'#3E5F9C', sleeves:'long', tucked:false, pockets:true, pants:'black',   // blue check shirt (team photo)
    extras:['specs', 'watch'], hair:'short', beard:'short',
    home:'karaoke', does:'sing',   // one of the Mic Tysons: sings by the JBL, never passes the mic
    lines:['ජපන් වාහනයක් ගන්න ආසද?', '10 ට යනවා බන්, වයිෆ් ගෙදර තනියම.'] },
  { name:'Anurudda', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#16181D', pants:'denim',   // black tee (team photo)
    extras:['necklace', 'ring', 'watch'], hair:'short', beard:'full',
    home:'dance', does:'dance',
    lines:['සුරේ පොඟවලා සඳුදා උදේට එන්නම් සුද්දා.'] },
  { name:'Gihan', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#1E3A8A', sleeves:'short', tucked:false, pants:'denim',   // navy polo; built like Anurudda, with a cap (real model)
    extras:['watch'], hair:'short', beard:'full', skin:'brown',
    home:'dance', does:'dance',
    lines:['PR එක හරියට දාපන් බන්, එපා වෙනවා deploy කරන්න යද්දි'] },
  { name:'Duka', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#18181B', pants:'denim',
    extras:['watch'], hair:'midlong', beard:'trim',
    home:'sitting', does:'chat',
    lines:['සුදු පුතේ , ඔච්චර බොන්න එපා යකෝ! මැරෙයි', 'උඹව ගෙදරට දාලා එන්නද?'] },
  { name:'Gayan', gender:'m', build:'medium', age:'30-40',
    top:'tshirt', topColor:'#1D4ED8', pants:'denim',
    extras:['watch'], hair:'balding', beard:'none',
    home:'sitting', does:'chat', stay:true,
    lines:['පට්ට සයිස් කිඹුලෙක් සෙට් උනා , පට්ට රහයි.', 'ඩුබායි වලට වෙලාව කීයද බන්.'] },
  { name:'Deshika', gender:'m', build:'tall-big', age:'20-30',
    top:'tshirt', topColor:'#0B0B0E', pants:'denim',
    extras:['specs', 'watch'], hair:'short', beard:'full',
    home:'dance', does:'dance',
    lines:['VPN Issue එකක් තියෙන්නේ ඕයි.', 'Windows Update කරලා Restart කරපන්.'] },
  { name:'Kalana', gender:'m', build:'medium', age:'30-40',
    top:'shirt', topColor:'#1E2A4A', sleeves:'long', tucked:false, pants:'denim',   // dark check shirt (team photo)
    extras:['watch'], hair:'short', beard:'full',
    home:'sitting', does:'chat',
    lines:['Water came to my salary', 'ඔෆිස් එක ඉස්සරහා ඔලිම්පික් කාර් එකක් තියනවා දැක්කද.'] },
  { name:'Shamendra', gender:'m', build:'medium', age:'20-30', skin:'fair',
    top:'shirt', topColor:'#1E3A8A', sleeves:'long', tucked:true, pants:'black',
    extras:['watch'], hair:'short', beard:'none',
    home:'vip2', does:'laptop', stay:true,
    lines:['ඊයේ service policy එක රන් වෙලා නෑනෙ💻'] },
  { name:'Eranga', gender:'m', build:'medium', age:'30-40', skin:'brown',   // also called Era (one person)
    top:'tshirt', topColor:'#16181D', sleeves:'long', pants:'denim',
    extras:['smartwatch'], hair:'short', beard:'short',
    home:'karaoke', does:'sing',   // the other Mic Tyson (with Dineth)
    lines:['පාදුක්කෙ අලුත් බෝතල් ටිකක් තියේ, හෙට ගේමු.'] },

  // ---- the rest of the team, from the team photo (looks from the photo, colours kept to the dress code) ----
  // the ladies: a dress in black / red
  { name:'Sanduni', gender:'f', build:'medium', age:'20-30', topColor:'#7F1D1D',
    extras:['watch'], hair:'long',
    home:'sleep', does:'sleep', goes:['buffet'],   // asleep on a bean bag in the resting area; wakes up now and then for a round in the dinner room
    lines:['Zzz… 😴', 'Dessert එක කොහෙද?'] },
  { name:'Navoda', gender:'f', build:'medium', age:'20-30', topColor:'#B91C1C',
    extras:['necklace'], hair:'long',
    home:'dance', does:'dance',
    lines:['බොනියා දැක්කද බන්?'] },
  { name:'Imandi', gender:'f', build:'medium', age:'20-30', topColor:'#DC2626',
    extras:['specs', 'watch'], hair:'ponytail',
    home:'sitting', does:'chat',
    lines:['නුවරඑළියේ හොඳ carrot තියනව අනේ!'] },
  { name:'Bonani', gender:'f', build:'medium', age:'20-30', topColor:'#141418',
    extras:['ring'], hair:'bun',
    home:'dance', does:'dance',
    lines:['නවෝදා දැක්කද බන්?'] },
  // the guys
  { name:'Lakshan', gender:'m', build:'tall-slim', age:'20-30',
    top:'tshirt', topColor:'#16181D', pants:'denim',
    extras:['watch'], hair:'short', beard:'short',
    home:'bar', does:'drink',
    lines:['Wedding එක කියන්න , wife ගෙ saloon එකේ dress කරමු. - මෙය මුදල් ගෙවා ප්‍රචාරණය කරන ලදී -'] },
  { name:'Lawan', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#1E40AF', sleeves:'short', tucked:false, pants:'denim',
    extras:['watch'], hair:'short', beard:'short',
    home:'sitting', does:'chat', stay:true,
    lines:['මේ task එකක් තියනවා , පොඩිම පොඩි වැඩක් තියෙන්නෙ. අව්ලක් නෑනෙ'] },
  { name:'Janith', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#0F0F12', pants:'denim',
    extras:[], hair:'short', beard:'short',
    home:'vip5', does:'laptop', seat:'sofa', goes:['dance','buffet','bar','tree','wash','hello'],   // works on his laptop on the sofa, then out for a while
    lines:['ALOC එක අනිවාර්යෙන් Update කරහන්.'] },
  { name:'Janak', gender:'m', build:'tall-slim', age:'30-40',
    top:'shirt', topColor:'#2F5F9E', sleeves:'long', tucked:true, pants:'black',
    extras:['watch'], hair:'short', beard:'trim',
    home:'vip3', does:'laptop', seat:'sofa', goes:['dance','buffet','bar','tree','wash','hello'],   // works on his laptop on the sofa, then out for a while
    lines:['Laptop එක close කරන්න අමතක වුණා'] },
  { name:'Chanaka', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#3A5F8F', sleeves:'none', pants:'denim',   // the DJ: arm-cut denim T-shirt
    extras:['tattoo', 'watch'], hair:'short', beard:'full',
    home:'dj', does:'dj', stay:true,
    lines:['අද ටී ඩී එල් නෑ බන්, සැපක් දාපන්', 'රූෆ් ටොප් පැත්තේ පොඩ්ඩක් ගිහින් එමුද?'] },
  { name:'Ishanka', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#0F0F12', pants:'denim',
    extras:['watch'], hair:'wavy', beard:'trim',
    home:'dance', does:'dance',
    lines:['Backup එකක් දාන්න තියනවා , ගිහින් එන්නම්'] },
  { name:'Manjula', gender:'m', build:'tall-big', age:'30-40',
    top:'shirt', topColor:'#1E2A4A', sleeves:'long', tucked:false, pants:'denim',
    extras:['watch'], hair:'short', beard:'full',
    home:'sitting', does:'chat', stay:true,
    lines:['කොහොමද පාටි එක? සෙට් නේද?'] },
  { name:'Thisanga', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#16181D', pants:'denim',
    extras:['watch'], hair:'short', beard:'short',
    home:'buffet', does:'eat',
    lines:['කන්න කලින් ෆොටෝ එකක් ගමු!📸'] },
  { name:'Thiwanka', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#1D4ED8', sleeves:'short', tucked:false, pants:'denim',   // polo
    extras:['specs', 'watch'], hair:'short', beard:'full',
    home:'dinner', does:'chat', goes:['dance'],
    lines:['Machan, කෑම දෙන්නෙ කීයටද?🤫'] },
  { name:'Prabash', gender:'m', build:'medium-big', age:'20-30',
    top:'shirt', topColor:'#16181D', sleeves:'short', tucked:false, pants:'denim',   // polo
    extras:['watch'], hair:'short', beard:'short',
    home:'dinner', does:'chat', goes:['dance'],
    lines:['හලෝ මචන්, මන් බොන්නෙ නෑ බන්. 😄'] },
  { name:'Shanada', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#141418', pants:'black',
    extras:['specs', 'watch', 'ring'], hair:'short', beard:'short',
    home:'sleep', does:'sleep', goes:['buffet'],   // asleep on a bean bag in the resting area; wakes up now and then for a round in the dinner room
    lines:['Zzz… 😴', 'Dessert එක කොහෙද?'] },
  { name:'Nomina', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#0F2A6B', sleeves:'short', tucked:false, pants:'denim',   // navy polo
    extras:['watch'], hair:'wavy', beard:'short',
    home:'dance', does:'dance',
    lines:['කෝප්පයක් ගහමුද අයියේ!'] },
  // the rest of the team, added 16 Dec (looks from people/studio.html)
  { name:'Avantha', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#D61FD0', sleeves:'short', tucked:false, pants:'denim',
    extras:['watch'], hair:'short', beard:'full', skin:'brown',
    home:'dinner', does:'chat', goes:['dance'],
    lines:['මගේ ලැප්ටොප් එකේ නම් වැඩ කරනවා! 🤷'] },
  { name:'Chamith', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#16181D', sleeves:'short', tucked:false, pants:'denim',
    extras:[], hair:'short', beard:'none', skin:'brown',
    home:'bar', does:'drink',
    lines:['අද රෑටත් උබල ඔෆිස් එකේ ඉන්නවද?'] },
  { name:'GayanC', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#23B120', sleeves:'short', tucked:false, pants:'denim',
    extras:[], hair:'midlong', beard:'full', skin:'wheat',
    home:'sitting', does:'chat', stay:true,
    lines:['නෑ නෑ, මම පොඩි ගයාන්!😂', 'අද රෑටත් කුරුල්ලොන්ට කෑම දාන්න කලින් යන්නෝනී!'] },
  { name:'Haritha', gender:'m', build:'medium-big', age:'20-30',
    top:'tshirt', topColor:'#0F0F12', sleeves:'short', tucked:false, pants:'denim',
    extras:['watch'], hair:'combed', beard:'short', skin:'fair',
    home:'dance', does:'dance',
    lines:['Phone eka silent, mind eka party 🎉'] },
  { name:'Harshana', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#A63317', sleeves:'short', tucked:false, pants:'denim',
    extras:[], hair:'midlong', beard:'full', skin:'wheat',
    home:'dance', does:'dance',
    lines:['අලුතෙන් T shirt එකක් ඩිසයින් කරල ඇඳලා බලමුද?', 'සමාවෙන්න, ආයෙත් පොඩ්ඩක් කියනවද , මට ඇහුනෙ නෑ'] },
  { name:'Pulasthi', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#16181D', sleeves:'long', tucked:false, pants:'denim',
    extras:['smartwatch'], hair:'short', beard:'full', skin:'fair',
    home:'bar', does:'drink',
    lines:['Wifi පාස්වර්ඩ් එක මොකක්ද? Data ඉවර උනා📶'] },
  { name:'Sampath', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#1E40AF', sleeves:'short', tucked:false, pants:'denim',
    extras:['watch'], hair:'short', beard:'full', skin:'wheat',
    home:'dinner', does:'chat', goes:['dance'],
    lines:['පොඩි meeting එකක්… buffet එකේ😏'] },
  { name:'Thilanka', gender:'m', build:'medium', age:'20-30',
    top:'shirt', topColor:'#0F0F12', sleeves:'long', tucked:false, pants:'denim',
    extras:[], hair:'short', beard:'none', skin:'wheat',
    home:'sitting', does:'chat', stay:true,
    lines:['ගිටාර් එක ගහලා පොඩි සින්දුවක් කියමුනේ.'] },
  { name:'Thisara', gender:'m', build:'medium', age:'20-30',
    top:'tshirt', topColor:'#1B2A4A', sleeves:'short', tucked:false, pants:'denim',
    extras:['specs'], hair:'short', beard:'full', skin:'wheat',
    home:'buffet', does:'eat',
    lines:['Merge conflict එකක් ඇවිල්ලා, පස්සේ බලමු!'] },
  { name:'Binuri', gender:'f', build:'medium-big', age:'20-30', topColor:'#B91C1C',
    extras:[], hair:'long', skin:'wheat',
    home:'buffet', does:'eat',
    lines:['ළමයි , අයිස්ක්‍රීම් කමුද අද?'] },
  { name:'Harshani', gender:'f', build:'medium', age:'20-30', topColor:'#980DBF',
    extras:['specs', 'watch'], hair:'long', skin:'fair',
    home:'dance', does:'dance',
    lines:['කොටයි නෙවෙයි , මන් ලස්සන බිම්මලක්.'] },
  { name:'Hashini', gender:'f', build:'medium', age:'20-30', topColor:'#811838',
    extras:[], hair:'long', skin:'fair',
    home:'sitting', does:'chat',
    lines:['Christmas girl කෙනෙක් තෝරනවද?'] },
  { name:'Maleesha', gender:'f', build:'medium', age:'20-30', topColor:'#141418',
    extras:['smartwatch'], hair:'long', skin:'fair',
    home:'sitting', does:'chat',
    lines:['Bug එකක් නෙවෙයි, අලුත් Feature එකක්! 😌'] },
  { name:'Sasvi', gender:'f', build:'medium', age:'20-30', topColor:'#D0B81B',
    extras:['specs'], hair:'ponytail', skin:'fair',
    home:'buffet', does:'eat',
    lines:['Specs නැතුව මොකුත්ම පේන්නෙ නෑ අනේ මට.'] },
  { name:'Wasana', gender:'f', build:'medium', age:'20-30', topColor:'#2AD2D5',
    extras:['watch'], hair:'long', skin:'fair',
    home:'sitting', does:'chat', stay:true,
    lines:['කවුද මගේ පුටුව ගත්තේ? 🤨'] },
  { name:'ChamodH', gender:'m', build:'medium', age:'20-30',   // "Chamodh (hoda)", the good Chamod
    top:'tshirt', topColor:'#14532D', sleeves:'short', tucked:false, pants:'denim',
    extras:['specs'], hair:'short', beard:'short', skin:'fair',
    home:'bar', does:'drink',
    lines:['දකුණෙ ආවනම් සුපිරි පාටියක් සෙට් කරල දෙනවා ඔයාට හොඳේ'] },
  { name:'Aunty', gender:'f', build:'short', age:'50-60', topColor:'#EFC9CF', skirt:'#4A2436',   // T-Aunty: walks round with the tea tray all night
    extras:[], hair:'bun', skin:'dark',
    home:'tea', does:'tea', guest:false,   // guest:false = not in the "Who are you?" list, nobody can play as her
    lines:['කුණු හැමතැනම දාන්න එපා, මට අතුගාන්න එපා වෙනවා! 😤'] },
];

// Talking to someone (walk up, press T / Enter or tap "Talk to …"): they open with one of their own lines,
// then you pick a reply. `you` = your reply buttons, `doing` = their answer to "what are you doing?" (by what
// they are doing right now), `reply` = extra answers to your joke, `bye` = goodbye.
// The other keys are for places (buffet, bar, …) and may be used later.
const PARTY_LINES = {
  you:   { joke:'Ela machan! 😂', doing:'Monada karanne?', bye:'Passe hambemu 👋' },
  doing: {
    meeting: ['Meeting එකක් යනවා, පොඩ්ඩක් ඉන්න 📞'],
    drink:   ['Bar එකේ චිල් එකක් දාමු 🍸'],
    dance:   ['මාත් නටනවා මචං, ඇවිල්ලා නටමු! 💃'],
    laptop:  ['පොඩ්ඩක් වැඩ… production issue එකක් 😅'],
    chat:    ['Office gossip මොනවහරි තියද!🤫'],
    visit:   ['කාලෙකින් උබව සෙට් උනේ.'],
    eat:     ['කන්නෙ නැද්ද! 😋 Biryani එක නම් නියමයි!'],
    selfie:  ['Selfie එකක් ගමු📸'],
    look:    ['නයිස් room එක ආ, දැකලවත් නෑ මේකෙ ඇතුල මෙච්චර කල් ඉඳලත්.'],
    sink:    ['හෝදමු තව හෝදමු.. හෝදමු තව හෝදමු.. 🧼'],
    sing:    ['කෝ drop එක පුදන්න...'],
  },
  reply: ['Hahaha! 😂'],
  bye:   ['පස්සේ හම්බෙමු මචං! 👋'],
  mic:   ['Mic? මොන mic එකක්ද? 🎤', 'Sorry, මේ mic එක දැනටමත් මාත් එක්ක යාලුයි💍'],   // asking the Mic Tysons for the mic
  buffet: ['Kema nam niyamai! 😋', 'Thawa plate ekak 🍗', 'Dessert eka koheda?'],
  bar:    ['Cheers! 🥂', 'Ekak witharai… 😄'],
  dance:  ['මාත් නටනවා මචං, ඇවිල්ලා නටමු! 💃'],
  tree:   ['Selfie ekak! 📸', 'Tree eka lassanai 🎄'],
  wash:   ['Ah, eka hondai 😌'],
  hello:  ['Ah machan! 👋', 'Kohomada? 🎄', 'Party eka set da?'],
};
