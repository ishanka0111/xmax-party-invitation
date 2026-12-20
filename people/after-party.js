/* The morning after (19 Dec): the party is over, the quiz is gone and the drinkers are out cold all over the 3D map.
   Plain script, loaded after people/characters.js and before js/page.js. Set AFTER_PARTY = false to bring the party night
   (and the quiz) back: nothing was deleted, the API and the scores are untouched.

   out     asleep on the floor: at = the middle of the body in plan px (PLAN in map/map.js; a taken spot moves to the nearest
           free one), head = where the head points in degrees (0 = front wall, 90 = right), pose = star | belly | hand | side | flat
   woozy   up, but with a hangover: holding the head, swaying; they stay near their home place (walks:true = slow walks too)
   sober   don't drink: wide awake, as before. Everyone who is not in out or woozy is sober (all the ladies, T-Aunty too) */
const AFTER_PARTY = false;   // 20 Dec: the museum (people/museum.js) came after the morning after; true brings the sleepers back (set MUSEUM = false then)
const AFTER = {
  out: {
    // the dance floor and round it
    Chamod:    { at:[392, 330], head:40,  pose:'star' },
    Deshika:   { at:[350, 395], head:200, pose:'belly' },
    Suraj:     { at:[432, 290], head:120, pose:'side' },
    Harshana:  { at:[440, 385], head:310, pose:'hand' },
    Chanaka:   { at:[388, 428], head:90,  pose:'flat' },     // the DJ, in front of his decks
    Dineth:    { at:[330, 318], head:10,  pose:'hand' },     // the Mic Tysons, side by side by the JBL
    Eranga:    { at:[350, 322], head:190, pose:'star' },
    // round the tree, the hall, the entrance
    Sanjula:   { at:[283, 178], head:15,  pose:'side' },
    Haritha:   { at:[190, 125], head:80,  pose:'belly' },
    Nomina:    { at:[60, 104],  head:95,  pose:'flat' },
    Ishanka:   { at:[300, 474], head:265, pose:'star' },
    // the bar
    Thusitha:  { at:[100, 415], head:20,  pose:'belly' },
    Varuna:    { at:[60, 480],  head:85,  pose:'star' },
    Pulasthi:  { at:[96, 452],  head:170, pose:'side' },
    ChamodH:   { at:[140, 440], head:5,   pose:'hand' },     // didn't make it out of the bar door's way
    // the sitting area, the VIP rooms, the dinner room, the resting area
    Kalana:    { at:[214, 335], head:180, pose:'hand' },
    Manjula:   { at:[166, 330], head:0,   pose:'side' },
    Thilina:   { at:[80, 210],  head:30,  pose:'belly' },
    Thisanga:  { at:[300, 52],  head:90,  pose:'star' },
    Avantha:   { at:[390, 128], head:275, pose:'side' },
    Anurudda:  { at:[230, 560], head:60,  pose:'star' },
    Gihan:     { at:[330, 575], head:280, pose:'belly' },
  },
  woozy: {
    BOSS: {}, Lakshan: {}, Chamith: { walks:true }, Thisara: { walks:true },
    Gayan: {}, GayanC: {}, Lawan: {}, Thilanka: {}, Janak: {}, Janith: {}, Sampath: {}, Thiwanka: {},
  },
  puke: { toilet:-1, bubble:'ඕඑඑක්… 🤮' },   // nobody by name: the man in the gents, on his knees at the left (-1) or right (1) toilet
  own: ['Prabash', 'Prasan', 'Duka', 'Aunty'],              // they keep their own lines (they already say they don't drink)
  lines: {
    out:   ['Zzz… තව එකයි… Zzz 😴', 'ම්ම්… මාව නැගිට්ටන්න එපා බන්… 😵', 'ලයිට් එක නිවපන්කෝ… 💡', 'මේක මගේ ඇඳ නෙවෙයිද? 🛏️', 'අම්මේ… තව විනාඩි 5යි… 😴',
            'සඳුදා leave එකක් දාපන් මට… 🫠', 'කවුද මගේ සපත්තුව ගත්තේ… Zzz'],
    woozy: ['අනේ ඔලුව පැලෙනවා බන්… 🤕', 'හෙමින් කතා කරපන්… ඔලුවේ DJ සෙට් එකක් යනවා 😖', 'ආයේ නම් බොන්නේ නෑ… (ඊළඟ party එක වෙනකම්) 🤞', 'දෙහි වතුර ටිකක් තියෙනවද? 🍋',
            'ඊයේ රෑ මොකද වුණේ? මට මුකුත් මතක නෑ 😵‍💫', 'මේ ගෙවල් කැරකෙනවද, මමද කැරකෙන්නේ? 🌀'],
    sober: ['මම නම් බිව්වේ නෑ, ඒකයි හිටගෙන ඉන්නේ 😎', 'ඔක්කොගෙම photos ගත්තා. සඳුදා group එකට දානවා 📸', 'මෙයාලව ගෙදර යවන්නේ කොහොමද දැන්? 🤦', 'හෙමින් ඇවිදින්න, කාව හරි පෑගෙයි 😂'],
  },
};
if(AFTER_PARTY) document.documentElement.classList.add('after-party');   // style.css hides .quiz-part
