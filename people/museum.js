/* Party Wrapped 2026 (20 Dec, two days after the party; called "the museum" in the code only: the word is never shown). Plain script, loaded after people/after-party.js
   and before js/page.js. MUSEUM = true: no quiz (like the morning after), the 3D map is a museum of the night (map.js `museum`:
   an exhibit in every VIP room, the Hall of Fame statues on the dance floor, the final leaderboard on the TV, a ticket machine
   in the lift lobby = your Wrapped), and the party people walk round it as visitors. The data: api/museum.js + api/wrapped.js.
   false = back to people/after-party.js (or the party night if that is false too). */
const MUSEUM = true;
const MUSEUM_LINES = {
  // anyone with no lines of their own (didn't play; their real lines come from /api/museum `lines`): too cool for the quiz, said in
  // turn (asked 20 Dec)
  hint: ['මට ඔය සෙල්ලම තේරෙන්නේ නෑ 🤷', 'මං මේ වගේ වැඩ වලට ආස නෑ 😒', 'කොල්ලන්ගේ වැඩක් ඕක. මට try කරලා බලන්නවත් හිතුනේ නෑ 🙄',],
  // they played, but never made a PIN, so their score never reached the board (asked 20 Dec)
  noPin: ['Varuna', 'Gihan', 'Eranga', 'Nomina'],
  forgot: ['මමත් ගැහුවා! ඒත් PIN එක හදන්න අමතක වුණා 🤦', 'Leaderboard එකේ මගේ නම නෑ නේද? PIN එක නැති නිසා ලු 😭',
    'PIN එක හැදුවා නම් ඔය statue එකක් මගේ 🏆 ඇත්තටම!'],
  statue: ['මගේ statue එක දැක්කද? රත්තරන් 😎'],
};
if(MUSEUM) document.documentElement.classList.add('museum');   // style.css hides .quiz-part, shows .museum-part
