/* IT Quiz Hunt — questions, answers + schedule (Anurudda's file).
   Lives in api/ so the answers stay on the server: the site gets the questions from /api/quiz (without answers,
   and only for rounds that are open) and every answer is checked by /api/answer. vercel.json blocks direct
   downloads of this file. Local testing without the API (tools/serve.ps1): the page loads this file itself and
   plays offline (scores stay in that browser).
   The hunt runs on two days only: round 1 on Thu 17 Dec, round 2 on Fri 18 Dec (party day, until 5 PM).
   Each question is a yellow "?" sticky note stuck on something in the 3D map. spot = where (hideAt() in map/map.js):
   laptops: vip1-laptop..vip5-laptop (on the screen), dj-laptop, bar-laptop, sitting-laptop1..2 (on the lid);
   vip1-tv; pictures: vip2-art..vip5-art, buffet-wreath, buffet-art1..2, bar-art, hall-art1..3, resting-art1..3;
   calendars: buffet-calendar, hall-calendar, resting-calendar; mirrors: washM-mirror1..2, washF-mirror1..2.
   (Flat cards on tables / chairs also work: vip1-table, vip1-chair, buffet-chair4, bar-stool2, washM-sink1…)
   Keep every question on its own spot.
   id must stay unique and never change once the round is open (scores are stored by id).
   level = easy | medium | hard, 4 options and the index (0–3) of the right one.
   "DB Review" questions come from what our own DB pull-request reviews keep asking for
   (no internal table / procedure names on purpose: the site is public). */

globalThis.QUIZ_CONFIG = {
  // each round unlocks at 00:00 Sri Lanka time on its date; round 1 stays playable on the 18th too
  rounds: [
    { n:1, opens:'2026-12-17', name:'Thursday' },
    { n:2, opens:'2026-12-18', name:'Party day' }
  ],
  closes: '2026-12-18T17:00:00+05:30',      // leaderboard closes, winners announced at the party
  points: { easy:100, medium:200, hard:300 },
  speedBonus: 50                            // extra points for answering fast (full bonus under 5 s, none after 30 s)
};

globalThis.QUIZ_QUESTIONS = [
  /* ========== Round 1 · Thu 17 Dec ========== */
  { id:'r1q1', round:1, spot:'vip1-laptop', level:'easy', topic:'Web',
    q:'What does the HTTP status code 404 mean?',
    options:['Server crashed','Not Found','Access denied','Too many requests'], answer:1,
    note:'404 = Not Found. 500 = the server crashed, 403 = access denied, 429 = slow down.' },
  { id:'r1q2', round:1, spot:'vip3-laptop', level:'easy', topic:'.NET',
    q:'Which C# keyword lets a method use await inside it?',
    options:['yield','async','defer','parallel'], answer:1,
    note:'async Task DoItAsync() { await … } — and never async void (except event handlers).' },
  { id:'r1q3', round:1, spot:'vip5-laptop', level:'easy', topic:'DB Review',
    q:'Most of our stored procedures start with SET NOCOUNT ON. What does it do?',
    options:['Stops the "n rows affected" messages being sent back','Disables COUNT(*)','Hides the procedure from other users','Turns off transaction logging'], answer:0,
    note:'Less chatter between SQL Server and the app on every call.' },
  { id:'r1q4', round:1, spot:'dj-laptop', level:'easy', topic:'Angular',
    q:'Which Angular decorator marks a class as a service that can be injected?',
    options:['@Component','@Injectable','@Input','@Pipe'], answer:1,
    note:'@Injectable({ providedIn: \'root\' }) gives you one app-wide instance.' },
  { id:'r1q5', round:1, spot:'sitting-laptop1', level:'hard', topic:'DB Review',
    q:'DB review says: rename your procedure from sp_… to usp_…. Why is the sp_ prefix a bad idea?',
    options:['SQL Server first looks for sp_ procedures in the master database','sp_ procedures can\'t take parameters','sp_ is only allowed for triggers','sp_ procedures are always read-only'], answer:0,
    note:'sp_ is meant for system procedures: an extra lookup, and a name clash waiting to happen.' },
  { id:'r2q1', round:1, spot:'vip2-art', level:'easy', topic:'AI',
    q:'What does "LLM" stand for?',
    options:['Linear Learning Machine','Large Language Model','Low-Latency Memory','Logical Language Module'], answer:1,
    note:'The thing that writes your commit messages now.' },
  { id:'r2q2', round:1, spot:'vip4-art', level:'easy', topic:'Fun',
    q:'In a code review, what does "LGTM" mean?',
    options:['Let\'s Go To Market','Lunch Get-Together Monday','Looks Good To Me','Logs Got Too Messy'], answer:2,
    note:'Ideally typed after actually reading the code.' },
  { id:'r2q3', round:1, spot:'buffet-wreath', level:'medium', topic:'.NET',
    q:'In ASP.NET Core dependency injection, which lifetime gives ONE instance per HTTP request?',
    options:['Singleton','Transient','Scoped','Pooled'], answer:2,
    note:'DbContext is Scoped by default. Don\'t inject it into a Singleton!' },
  { id:'r2q4', round:1, spot:'buffet-art1', level:'medium', topic:'DB Review',
    q:'Review comment: "WHERE YEAR(CreatedDate) = 2026 is not SARGable." What\'s the problem?',
    options:['A function on the column stops SQL Server from using the index','YEAR() doesn\'t exist in SQL Server','Dates can\'t be filtered in a WHERE','It returns duplicate rows'], answer:0,
    note:'Write CreatedDate >= \'2026-01-01\' AND CreatedDate < \'2027-01-01\' and the index can seek.' },
  { id:'r2q5', round:1, spot:'hall-art1', level:'medium', topic:'Angular',
    q:'Which Angular change detection strategy only checks a component when its inputs change or an event fires in it?',
    options:['Default','OnPush','Detached','Lazy'], answer:1,
    note:'ChangeDetectionStrategy.OnPush: fewer checks, faster apps.' },
  { id:'r5q1', round:1, spot:'hall-art3', level:'easy', topic:'MS SQL',
    q:'Which SQL keyword removes duplicate rows from a SELECT result?',
    options:['UNIQUE','DISTINCT','ONLY','GROUP'], answer:1,
    note:'SELECT DISTINCT City FROM Customers' },
  { id:'r5q2', round:1, spot:'resting-art1', level:'easy', topic:'Fun',
    q:'Which day is famously the WORST day to deploy to production?',
    options:['Monday','Wednesday','Friday','Payday'], answer:2,
    note:'Fridays are for parties, not deployments. See you on the 18th!' },
  { id:'r5q3', round:1, spot:'resting-art2', level:'medium', topic:'Angular',
    q:'Angular 17 added new built-in template syntax for conditions. Which one is it?',
    options:['v-if="…"','{{#if …}}','@if (…) { … }','<if condition="…">'], answer:2,
    note:'Control flow blocks: @if, @for, @switch. Goodbye (slowly) *ngIf.' },
  { id:'r5q4', round:1, spot:'washM-mirror1', level:'medium', topic:'DB Review',
    q:'DB review: "This table is a heap." What usually fixes it?',
    options:['Add a clustered index (for example on an identity Id)','Add more columns','Delete the old rows','Use WITH (NOLOCK) everywhere'], answer:0,
    note:'A heap is a table with no clustered index: rows in no order, slower lookups.' },
  { id:'r5q5', round:1, spot:'washF-mirror2', level:'medium', topic:'.NET',
    q:'With Entity Framework, what\'s the main difference between IQueryable<T> and IEnumerable<T>?',
    options:['They are the same','IQueryable runs the filter in the database; IEnumerable filters in memory','IEnumerable is always faster','IQueryable only works with arrays'], answer:1,
    note:'Call .AsEnumerable() too early and you pull the whole table into memory.' },

  /* ========== Round 2 · Fri 18 Dec (party day) ========== */
  { id:'r3q1', round:2, spot:'vip2-laptop', level:'easy', topic:'Azure',
    q:'Which Azure service is made for hosting static websites with a free tier and GitHub deploys?',
    options:['Azure Static Web Apps','Azure SQL Database','Azure Service Bus','Azure Key Vault'], answer:0,
    note:'Free hosting, HTTPS and deploy-on-push. Perfect for party invites.' },
  { id:'r3q2', round:2, spot:'vip4-laptop', level:'easy', topic:'Fun',
    q:'What does "git blame" show you?',
    options:['Who broke the build','Who last changed each line of a file','All merge conflicts','Deleted branches'], answer:1,
    note:'Often reveals that the culprit was… you, six months ago.' },
  { id:'r3q3', round:2, spot:'vip1-tv', level:'easy', topic:'.NET',
    q:'Which LINQ method runs the query right away and gives you a List<T>?',
    options:['Select()','Where()','OrderBy()','ToList()'], answer:3,
    note:'Select, Where and OrderBy wait; ToList, ToArray, Count, First… run it now.' },
  { id:'r3q4', round:2, spot:'bar-laptop', level:'easy', topic:'DB Review',
    q:'Review comment: "Don\'t use comma joins (FROM A, B WHERE A.Id = B.Id)." What should you write instead?',
    options:['INNER JOIN … ON …','A CURSOR','UNION ALL','One subquery per column'], answer:0,
    note:'Explicit joins are easier to read, and you can\'t forget the join condition by accident.' },
  { id:'r3q5', round:2, spot:'sitting-laptop2', level:'medium', topic:'DB Review',
    q:'Why do DB reviews ask us to replace SELECT * in stored procedures?',
    options:['It returns columns nobody needs and can break the app when the table changes','It only works on small tables','It\'s not allowed inside procedures','It locks the whole database'], answer:0,
    note:'Name the columns you need. Less data, fewer surprises.' },
  { id:'r4q1', round:2, spot:'vip3-art', level:'easy', topic:'Angular',
    q:'Which command creates a new Angular component?',
    options:['ng generate component','npm create component','ng new component','dotnet new component'], answer:0,
    note:'Or the lazy version: ng g c my-thing' },
  { id:'r4q2', round:2, spot:'vip5-art', level:'easy', topic:'Fun',
    q:'What is "rubber duck debugging"?',
    options:['Debugging in the bathtub','Explaining your code line by line to a rubber duck','Letting QA find it','Rolling back to yesterday'], answer:1,
    note:'Works on colleagues too, but ducks don\'t interrupt.' },
  { id:'r4q3', round:2, spot:'buffet-calendar', level:'easy', topic:'Azure',
    q:'Where should you keep secrets like connection strings and API keys in Azure?',
    options:['A public Blob container','appsettings.json in git','Azure Key Vault','The team wiki'], answer:2,
    note:'With Managed Identity your app reads them without any password in code.' },
  { id:'r4q4', round:2, spot:'buffet-art2', level:'hard', topic:'DB Review',
    q:'What does SET XACT_ABORT ON do in a procedure that uses a transaction?',
    options:['Rolls back the whole transaction automatically if a runtime error happens','Cancels any query that runs over 30 seconds','Disables triggers','Turns off logging'], answer:0,
    note:'Without it, some errors leave half the work committed and a transaction left open.' },
  { id:'r4q5', round:2, spot:'hall-art2', level:'medium', topic:'AI',
    q:'In AI apps, what does RAG stand for?',
    options:['Random Answer Generator','Recursive Attention Graph','Retrieval-Augmented Generation','Reinforced Agent Grounding'], answer:2,
    note:'Look up your own documents first, then let the model answer using them.' },
  { id:'r6q1', round:2, spot:'hall-calendar', level:'easy', topic:'Fun',
    q:'Party day! What is the dress code for men tonight?',
    options:['Black & red','Black & blue','All white','Full Santa suit'], answer:1,
    note:'Ladies: black & red. See you at 6:30!' },
  { id:'r6q2', round:2, spot:'bar-art', level:'easy', topic:'AI',
    q:'What does "GPU" stand for?',
    options:['General Processing Unit','Graphics Processing Unit','Global Power Unit','Gaming Performance Upgrade'], answer:1,
    note:'Built for games, now powering AI (and this 3D map).' },
  { id:'r6q3', round:2, spot:'resting-art3', level:'easy', topic:'MS SQL',
    q:'Which JOIN returns every row from the left table, plus matches from the right (NULL when there\'s no match)?',
    options:['INNER JOIN','LEFT JOIN','CROSS JOIN','FULL STOP JOIN'], answer:1,
    note:'Same as LEFT OUTER JOIN.' },
  { id:'r6q4', round:2, spot:'washM-mirror2', level:'easy', topic:'DB Review',
    q:'Why do DB reviews ask us to remove PRINT statements from stored procedures?',
    options:['They\'re leftover debug output sent back on every call','PRINT deletes data','PRINT doesn\'t work in SQL Server','PRINT makes the procedure read-only'], answer:0,
    note:'Debug it, then clean it. The reviewer will notice.' },
  { id:'r6q5', round:2, spot:'washF-mirror1', level:'medium', topic:'DevOps',
    q:'Before a change goes to Production, where should it be tested first?',
    options:['Lower environments like QA and UAT','Directly in Production, on a Friday','Only on the developer\'s laptop','Nowhere, SQL never fails'], answer:0,
    note:'QA → UAT → Prod. That\'s what all those pipelines are for.' }
];

// the API (Node) reads it with require(); the page (offline mode) loads it as a plain script
if(typeof module !== "undefined") module.exports = { config: globalThis.QUIZ_CONFIG, questions: globalThis.QUIZ_QUESTIONS };
