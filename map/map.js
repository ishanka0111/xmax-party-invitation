/* 3D party map (Three.js module, loaded by index.html after js/page.js). Needs a web server: a module file
   does not load from file://, then the page shows the map fallback card. Uses the page script globals. */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sfx, sfxReady, playVoice, stopVoice, voiceBusy } from './sfx.js';

const AFTERP = typeof AFTER_PARTY !== 'undefined' && AFTER_PARTY ? AFTER : null;
const MUS = typeof MUSEUM !== 'undefined' && MUSEUM, WR = typeof Wrapped !== 'undefined' ? Wrapped : null;   // the museum of the night (people/museum.js, 20 Dec): exhibits, statues, visitors (museum() below)   // the morning after (people/after-party.js): no quiz, sleepers everywhere

/* ---------------- 3D scene ---------------- */
const host = document.getElementById('scene');
const mapFrame = document.getElementById('map-frame');
// a phone / tablet: a coarse (finger) pointer, or a touch screen on a small screen (some Android phones wrongly report a mouse)
const isTouch = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(max-width:900px)').matches);
const phoneMQ = matchMedia('(max-width:700px), (pointer:coarse)');   // phones open the map as a fullscreen overlay
if(isTouch) mapFrame.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(host.clientWidth, host.clientHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
host.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(host.clientWidth, host.clientHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.inset = '0';
document.getElementById('labels').appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x160B14);   // golden-hour evening: a warm dusk tint behind the club
scene.fog = new THREE.Fog(0x160B14, 60, 120);

const camera = new THREE.PerspectiveCamera(45, host.clientWidth/host.clientHeight, 0.1, 200);
camera.position.set(0, 50, 34);

/* Map-style navigation: the floor stays flat and fixed.
   Left-drag = slide across the floor, right-drag = turn (tilt is limited so you never go
   vertical or under the floor), wheel = zoom, arrow keys = move, +/- = zoom, Q/E = turn. */
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .08;
controls.screenSpacePanning = false;            // panning stays on the floor plane
controls.minPolarAngle = 0.25;                  // not straight down
controls.maxPolarAngle = 1.1;                   // never below ~27° above the floor
controls.zoomToCursor = true;
controls.minDistance = 5; controls.maxDistance = 90;
controls.autoRotate = false;
controls.target.set(0, 0, 3);

const hemi = new THREE.HemisphereLight(0xFFB88A, 0x3A2038, 1.0); scene.add(hemi);   // warm evening sky, plum floor bounce
const decorLights = [];                         // room lights that are switched off on Low graphics
const key = new THREE.DirectionalLight(0xFFB15C, 1.5);   // low golden-hour sun from the street side (left windows)
key.position.set(-20, 9, 6); key.castShadow = true; key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera, { left:-22, right:22, top:22, bottom:-22 });
scene.add(key);

const mat = (color, extra={}) => new THREE.MeshStandardMaterial({ color, roughness:.7, ...extra });
const glow = (color, i=2) => new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:i });
function box(w,h,d,m,x,y,z,parent=scene){ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); o.castShadow=o.receiveShadow=true; parent.add(o); return o; }
function cyl(rt,rb,h,m,x,y,z,parent=scene,seg=24){ const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),m); o.position.set(x,y,z); o.castShadow=o.receiveShadow=true; parent.add(o); return o; }
// zone label: full text on wide screens, short text on narrow ones (see applyLabelText)
function mkLabel(text, short){ const d=document.createElement('div'); d.className='zlabel'; d.dataset.full=text; d.dataset.short=short||text; d.textContent=text; return d; }

/* ================= OFFICE LAYOUT — from the Figma "Office Plan" (A4 frame, 595 x 842) =================
   Plan rectangles are in plan pixels (x,y,w,h), same orientation as the drawing:
   plan top = back of the room, plan bottom (washrooms) = nearest the camera. Edit PLAN to move anything. */
const K = 0.055;                       // plan px -> world units
const PW = 470, PH = 605;              // packed layout: rooms sit flush against each other and the outer walls
const FLOOR_W = PW*K, FLOOR_D = PH*K;   // world x size (plan width), world z size (plan height)
const toW = (px,py) => new THREE.Vector3((px - PW/2)*K, 0, (py - PH/2)*K);
// VIP 1-4 are the same size (120 x 90 plan px = 6.6 x 5 m); VIP 5 on the right wall is a little narrower (100 x 90)
const PLAN = [
  { id:'vip1',    label:'VIP ROOM 1',    type:'vip',     x:0,   y:0,   w:120, h:90,  door:'z+' },
  { id:'vip2',    label:'VIP ROOM 2',    type:'vip',     x:120, y:0,   w:120, h:90,  door:'z+' },
  { id:'vip4',    label:'VIP ROOM 4',    type:'vip',     x:0,   y:160, w:120, h:90,  door:'x+' },
  { id:'vip3',    label:'VIP ROOM 3',    type:'vip',     x:0,   y:250, w:120, h:90,  door:'x+' },
  { id:'vip5',    label:'VIP ROOM 5',    type:'vip',     x:370, y:150, w:100, h:90,  door:'x-', doorAt:222 },   // right wall, under the dinner room; door on the tree side, at the dance floor end
  { id:'dining',  label:'DINNER / BUFFET',   type:'dining',  x:240, y:0,   w:230, h:150, door:'x-', doorAt:120 },   // door on the hall side, below VIP 2
  { id:'bar',     label:'BAR',           type:'bar',     x:0,   y:340, w:120, h:165, door:'x+' },
  { id:'sitting', label:'SITTING AREA',  type:'sitting', x:155, y:200, w:120, h:260 },
  { id:'dance',   label:'DANCE FLOOR',   type:'dance',   x:308, y:240, w:162, h:205 },
  { id:'dj',      label:'DJ',            type:'dj',      x:354, y:445, w:70,  h:60  },
  { id:'resting', label:'RESTING AREA',  type:'resting', x:70,  y:505, w:330, h:100 },
  { id:'washM',   label:'MALE WASHROOM', type:'wash',    x:0,   y:540, w:70,  h:65, tint:0x2E7BFF },
  { id:'washF',   label:'LADIES WASHROOM', type:'wash',  x:400, y:540, w:70,  h:65, tint:0xFF2E88 },
];
const ENTRANCE = { x:0, y:125 };        // doorway on the left wall, in the lobby between VIP 1 and VIP 4
const TREE_AT  = { x:322, y:195 };      // in the hall left of VIP 5, between the dinner / buffet room and the dance floor
// guest walking routes (plan px) — drawn as moving gold arrows on the floor
const ROUTES = [
  [[25,125],[228,120]],             // entrance -> dinner / buffet door (its left side, below VIP 2)
  [[291,235],[291,495]],            // right corridor, between the sitting area and the dance floor
  [[140,488],[340,488]],            // across the back of the hall, past the DJ
  [[137,175],[137,495]],            // left corridor, past the VIP room and bar doors
];
const PARTITION_Y = 505;               // wall between the main hall and resting / washrooms
const PARTITION_GAPS = [[125,190],[245,300]];   // door openings (plan x ranges)
// rooms with walls: a side on the outer wall or the partition, or one another room already walls, is not built twice
const WALLED = new Set(['vip','dining','wash','bar']);
function sideSeg(r, s){ return s==='z-' ? { ax:'y', at:r.y, a:r.x, b:r.x+r.w } : s==='z+' ? { ax:'y', at:r.y+r.h, a:r.x, b:r.x+r.w }
  : s==='x-' ? { ax:'x', at:r.x, a:r.y, b:r.y+r.h } : { ax:'x', at:r.x+r.w, a:r.y, b:r.y+r.h }; }
function skipSides(r){
  const out = new Set(), i = PLAN.indexOf(r), SIDES = ['z-','z+','x-','x+'];
  if(!WALLED.has(r.type)) return out;
  SIDES.forEach(s=>{ if(s===r.door) return; const m = sideSeg(r,s);
    if(m.at <= 0 || m.at >= (m.ax==='y' ? PH : PW)){ out.add(s); return; }              // the outer wall is already there
    if(m.ax==='y' && Math.abs(m.at-PARTITION_Y) < .5 && !PARTITION_GAPS.some(([a,b])=>a < m.b && b > m.a)){ out.add(s); return; }   // so is the partition
    for(const o of PLAN){ if(o===r || !WALLED.has(o.type)) continue;
      for(const t of SIDES){ const n = sideSeg(o,t);
        if(t===o.door){ const dc = doorCentre(o), half = 22; if(dc - half < m.b && dc + half > m.a) continue; }   // a door side covers only away from its door
        if(n.ax!==m.ax || Math.abs(n.at-m.at) > .5 || n.a > m.a+.5 || n.b < m.b-.5) continue;   // must cover this whole side
        if(n.b-n.a > m.b-m.a+.5 || PLAN.indexOf(o) < i){ out.add(s); return; } } } });
  return out;
}
let curSkip = new Set(), curDoorOff = 0;   // set while a room is built, read by lowWalls()
// where a room's door is along its door side (plan px): r.doorAt, or the middle of the side
const doorCentre = r => r.doorAt ?? (r.door[0]==='x' ? r.y + r.h/2 : r.x + r.w/2);
const doorOff = r => r.door ? (doorCentre(r) - (r.door[0]==='x' ? r.y + r.h/2 : r.x + r.w/2)) * K : 0;   // world units from the middle

// rect -> world centre + size (sx along world x, sz along world z)
function zoneBox(r){ const c = toW(r.x + r.w/2, r.y + r.h/2); return { c, sx:r.w*K, sz:r.h*K }; }

/* floor + outer walls with an entrance gap */
box(FLOOR_W+1, .3, FLOOR_D+1, mat(0x1B1424), 0, -.15, 0);
const grid = new THREE.GridHelper(Math.max(FLOOR_W,FLOOR_D), 46, 0x3A2A55, 0x241a33); grid.position.y = .01; scene.add(grid);
grid.visible = false;   // the square lines on the hall floor: taken out on 17 Dec (not wanted); remove this line to bring them back
{ const p = grid.geometry.attributes.position; for(let i=0;i<p.count;i++) p.setX(i, Math.max(-FLOOR_W/2, Math.min(FLOOR_W/2, p.getX(i)))); }   // only on the floor: nothing floats outside the windows
const wallM = mat(0x3A2A55,{emissive:0x1C1033, emissiveIntensity:1}), WALL_H = 2.6, CEIL = 6.4;
// street windows: floor-to-ceiling glass in place of the outer walls (plan px along the wall); built after the decor kit
// left: the whole side down to the partition, around the entrance door (DOOR_GAP) · right: the whole side down to the partition (dinner room, VIP 5, dance floor, DJ); the ladies
// washroom behind the partition keeps a solid wall · back (plan top): the whole wall (VIP 1, VIP 2, dinner room)
const DOOR_GAP = [91, 159];             // the entrance arch (plan y): no low glass there, the lift lobby is behind it
const WINDOWS = { left:[[0, 505]], right:[[0, 505]], back:[[0, PW]] };
const LOBBY = { w:3.9, d:4.2, h:3.1 };     // the lift lobby outside the entrance door (3rd floor), walk mode only
const LIFT_DOORS = [];                    // the two steel lift doors (lobby builder); liftDoors(open 0..1) slides them apart
const planZ = py => (py - PH/2)*K, planX = px => (px - PW/2)*K;
function solidSide(side, y0, h, m, parent=scene){   // one outer wall minus its windows
  const back = side==='back', x = (side==='left' ? -1 : 1) * FLOOR_W/2, out = [], end = back ? PW : PH; let a = 0;
  const seg = (p0, p1) => out.push(back ? box((p1-p0)*K, h, .3, m, planX((p0+p1)/2), y0 + h/2, -FLOOR_D/2, parent)
                                        : box(.3, h, (p1-p0)*K, m, x, y0 + h/2, planZ((p0+p1)/2), parent));
  for(const [s, e] of WINDOWS[side]){ if(s > a) seg(a, s); a = e; }
  if(a < end) seg(a, end);
  return out;
}
solidSide('left', 0, WALL_H, wallM); solidSide('right', 0, WALL_H, wallM); solidSide('back', 0, WALL_H, wallM);   // left = entrance side
box(FLOOR_W-.6, .08, .08, glow(0xFF2E88, 3), 0, WALL_H-.1, -FLOOR_D/2 + .2);
[[6, DOOR_GAP[0]], [DOOR_GAP[1], PH-6]].forEach(([a, b])=>box(.08, .08, (b-a)*K, glow(0x22D3EE, 3), -FLOOR_W/2 + .2, WALL_H-.1, planZ((a+b)/2)));   // not across the door
box(.08, .08, FLOOR_D-.6, glow(0xA855F7, 3),  FLOOR_W/2 - .2, WALL_H-.1, 0);

/* walk mode only: upper walls, front wall, ceiling + string lights.
   Hidden in bird's-eye so the camera can look in from above. */
const walkOnly = new THREE.Group(); scene.add(walkOnly);
const upperM = mat(0x2C1F44,{emissive:0x150B28, emissiveIntensity:1});
const UP_H = CEIL - WALL_H;
const upperWalls = [
  ...solidSide('back', WALL_H, UP_H, upperM, walkOnly),
  ...solidSide('left', WALL_H, UP_H, upperM, walkOnly), ...solidSide('right', WALL_H, UP_H, upperM, walkOnly),
  box(FLOOR_W, CEIL, .3, wallM, 0, CEIL/2, FLOOR_D/2, walkOnly),              // front wall (plan bottom)
];
{ const c = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), mat(0x1A1030,{emissive:0x110920, emissiveIntensity:1, side:THREE.DoubleSide}));
  c.rotation.x = Math.PI/2; c.position.y = CEIL; walkOnly.add(c);
  box(FLOOR_W-.6, .08, .08, glow(0xFF2E88, 3), 0, CEIL-.1, -FLOOR_D/2 + .2, walkOnly);
  box(FLOOR_W-.6, .08, .08, glow(0x22D3EE, 3), 0, CEIL-.1,  FLOOR_D/2 - .2, walkOnly);
  // string lights: 7 strands across the hall, one InstancedMesh (a single draw call)
  const STR = 7, PER = 36, im = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 6, 4), new THREE.MeshBasicMaterial({toneMapped:false}), STR*PER);
  const cols = [0xFFC857,0xFF3B4E,0x22D3EE,0xFF2E88,0x39FF88].map(c=>new THREE.Color(c));
  const m4 = new THREE.Matrix4(); let k = 0;
  for(let s=0;s<STR;s++){ const z = -FLOOR_D/2 + FLOOR_D*(s+.5)/STR;
    for(let i=0;i<PER;i++){ const f = i/(PER-1); m4.makeTranslation(-FLOOR_W/2+.4+f*(FLOOR_W-.8), CEIL-.15-Math.sin(f*Math.PI)*.7, z); im.setMatrixAt(k, m4); im.setColorAt(k, cols[(i+s)%cols.length]); k++; } }
  walkOnly.add(im);
}

/* entrance: gap is faked with a glowing arch + red carpet on the back wall */
let entSky = null;   // the doorway in bird's-eye: painted sky; in walk mode you see the lift lobby (LOBBY)
const ent = new THREE.Group(); ent.position.copy(toW(ENTRANCE.x, ENTRANCE.y)); ent.position.x += .2; ent.rotation.y = Math.PI/2; scene.add(ent);
{ // golden-hour sky seen through the open doorway (canvas gradient, low sun glow near the bottom)
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#3B2A6E'); gr.addColorStop(.45, '#C8576A'); gr.addColorStop(.78, '#FF9A4D'); gr.addColorStop(1, '#FFD27A');
  x.fillStyle = gr; x.fillRect(0, 0, 4, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  entSky = new THREE.Mesh(new THREE.PlaneGeometry(3.4, WALL_H+.2), new THREE.MeshBasicMaterial({ map:t, toneMapped:false, side:THREE.DoubleSide })); entSky.position.y = WALL_H/2+.1; ent.add(entSky);   // a plane, so it is no collider: guests can walk out to the lift
}   // the two door leaves (frosted glass) are built after frostedGlass() below
box(.25, WALL_H+.6, .5, glow(0xFFC857, 2.5), -1.8, (WALL_H+.6)/2, 0, ent);
box(.25, WALL_H+.6, .5, glow(0xFFC857, 2.5),  1.8, (WALL_H+.6)/2, 0, ent);
box(3.85, .25, .5, glow(0xFFC857, 2.5), 0, WALL_H+.6, 0, ent);
box(2.6, .03, 6, mat(0xB0122A), 0, .02, 3.2, ent);
const entLight = new THREE.PointLight(0xFFC857, 14, 10); entLight.position.set(0,2.5,2); ent.add(entLight);
{ const o=new CSS2DObject(mkLabel('🚪 ENTRANCE','🚪 IN')); o.position.set(0,3.8,0); ent.add(o); }

const groups = {};
const zoneFloor = (g, sx, sz, color, op=.18) => { const f=new THREE.Mesh(new THREE.BoxGeometry(sx,.04,sz), new THREE.MeshStandardMaterial({color, emissive:color, emissiveIntensity:.25, transparent:true, opacity:op})); f.position.y=.03; g.add(f); return f; };

// frosted glass for room walls: clear at the top and bottom, a frosted band at eye height (office-partition style).
// alphaMap only (canvas, no image file); lowWalls() adds an aluminium frame when the material is glass.
let frostTex = null;
const glassCache = new Map(), frameM = new THREE.MeshStandardMaterial({ color:0xB8BCC6, metalness:.85, roughness:.3 });
function frostedGlass(tint){
  if(!frostTex){ const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0,0,0,256);   // canvas top = top of the wall
    gr.addColorStop(0,'#3a3a3a'); gr.addColorStop(.2,'#454545'); gr.addColorStop(.25,'#d8d8d8'); gr.addColorStop(.62,'#d0d0d0'); gr.addColorStop(.67,'#5a5a5a'); gr.addColorStop(1,'#6a6a6a');
    x.fillStyle = gr; x.fillRect(0,0,8,256);
    x.fillStyle = '#f4f4f4'; [.3,.33,.36].forEach(f=>x.fillRect(0, f*256, 8, 2));       // fine etched lines
    frostTex = new THREE.CanvasTexture(c); }
  if(!glassCache.has(tint)) glassCache.set(tint, Object.assign(new THREE.MeshStandardMaterial({ color:tint, emissive:tint, emissiveIntensity:.14,
    roughness:.12, metalness:.1, transparent:true, alphaMap:frostTex, depthWrite:false }), { userData:{ glass:true } }));
  return glassCache.get(tint);
}
// entrance: two frosted-glass door leaves swung open into the hall, aluminium frame, gold pull handles
const entLeaves = [];
let doorLeaf;   // the one on the left when you come from the lift
[-1,1].forEach(s=>{
  const leaf = new THREE.Group(); doorLeaf = leaf; leaf.position.set(s*1.65, 0, .1); leaf.rotation.y = s*1.2; ent.add(leaf);
  box(1.5, WALL_H-.1, .04, frostedGlass(0xFFE4BF), -s*.8, WALL_H/2, 0, leaf).castShadow = false;
  [[1.6, .07, -s*.8, WALL_H-.02], [1.6, .1, -s*.8, .05]].forEach(([w, h, x, y])=>box(w, h, .07, frameM, x, y, 0, leaf));   // top + bottom rails
  [-s*.02, -s*1.58].forEach(x=>box(.06, WALL_H, .07, frameM, x, WALL_H/2, 0, leaf));                                 // stiles
  box(.04, .7, .04, glow(0xFFC857,3), -s*1.4, 1.1, .09, leaf); box(.04, .7, .04, glow(0xFFC857,3), -s*1.4, 1.1, -.09, leaf);   // pull handles
  entLeaves.push({ leaf, s });
});
// the "no entry" stickers on the door leaves (17 Dec): comic signs of old friends who left the office, made by the team
// (assets/banned/*.webp, pictures the team gave, not photos), on both faces, loaded when the map is seen.
const BANNED = ['banned-1','banned-2','banned-3','banned-4','banned-5'];
// All on one leaf (the left one seen from outside, s = +1), in ONE row right under the five "no smoking" signs
// (`banSigns`: 1.12 m strip centred .8 from the hinge at y 2.05, 5 signs of 256 px + 48 px gaps): same size, same
// columns, the same gap between the rows as between the signs, so the ten make a neat 2 x 5 grid. Room for five.
const BAN_PITCH = 1.12 * (256 + 48) / (256*5 + 48*4), BAN_SIZE = 1.12 * 256 / (256*5 + 48*4);
const BANNED_ROW = { cx:.8, y:2.05 - BAN_PITCH, size:BAN_SIZE };
function loadBanned(){
  const R = BANNED_ROW;   // five columns; fewer = centred
  const loader = new THREE.TextureLoader(), geo = new THREE.PlaneGeometry(R.size, R.size), { leaf, s } = entLeaves.find(l=>l.s === 1);
  BANNED.forEach((name, k)=>{
    const y = R.y, x = -s*(R.cx + BAN_PITCH*(k - (BANNED.length - 1)/2));
    loader.load(`assets/banned/${name}.webp`, t=>{
      t.colorSpace = THREE.SRGBColorSpace; shrinkTex(t);
      const m = new THREE.MeshBasicMaterial({ map:t, color:0xE8E0D6 });   // a little dimmer than white, so it sits in the evening light
      [1, -1].forEach(f=>{ const p = new THREE.Mesh(geo, m); p.position.set(x, y, f*.035); if(f < 0) p.rotation.y = Math.PI; p.castShadow = false; leaf.add(p); });
    });
  });
}

// four walls with a door gap on one side: 'z+' (front), 'z-' (back), 'x+' (right), 'x-' (left)
function lowWalls(g, sx, sz, m, h=1.4, door='z+', gap=1.6, trim){
  const side = (len, horiz, pos, hasDoor) => {
    const place = (w, off) => { const o = horiz ? box(w, h, .14, m, off, h/2, pos, g) : box(.14, h, w, m, pos, h/2, off, g);
      if(m.userData.glass){ o.castShadow = false;   // aluminium frame: top + bottom rail, posts at the ends and every ~1.6 m
        const bar = (a, ht, y, o2) => horiz ? putL(g, 'frame', o2, y, pos, 0, [a, ht, .18]) : putL(g, 'frame', pos, y, o2, 0, [.18, ht, a]);   // instanced (one draw call)
        bar(w, .07, h-.035, off); bar(w, .1, .05, off);
        const n = Math.max(1, Math.round(w/1.6)); for(let i=0;i<=n;i++) bar(.06, h, h/2, off - w/2 + w*i/n); }
      return o; };
    if(!hasDoor){ place(len, 0); }
    else { const off = curDoorOff, l1 = len/2 + off - gap/2, l2 = len/2 - off - gap/2;   // door gap centred at off (0 = middle of the side)
      if(l1 > .05) place(l1, -len/2 + l1/2); if(l2 > .05) place(l2, len/2 - l2/2);
      if(trim){ const t = horiz ? box(gap+.3,.12,.18,trim,off,h+.02,pos,g) : box(.18,.12,gap+.3,trim,pos,h+.02,off,g); } }
  };
  const skip = curSkip;
  if(!skip.has('z-')) side(sx, true, -sz/2, door==='z-'); if(!skip.has('z+')) side(sx, true, sz/2, door==='z+');
  if(!skip.has('x-')) side(sz, false, -sx/2, door==='x-'); if(!skip.has('x+')) side(sz, false, sx/2, door==='x+');
}

/* ---- decor kit ----
   Small repeated things (glasses, plates, vases + flowers, plants, balloons) are collected with put()
   and drawn as InstancedMeshes in flushInstances(): one draw call per kind, however many there are.
   Pictures and calendars are drawn on canvases (no image files, so file:// still works). */
const INST = {};
const _iq = new THREE.Quaternion(), _ie = new THREE.Euler(), _is = new THREE.Vector3(), _ip = new THREE.Vector3();
function put(kind, x, y, z, ry=0, s=1, color){ (INST[kind] ||= []).push({ m:new THREE.Matrix4().compose(_ip.set(x,y,z), _iq.setFromEuler(_ie.set(0,ry,0)), Array.isArray(s) ? _is.fromArray(s) : _is.set(s,s,s)), color }); }
const putL = (g, kind, x, y, z, ry, s, color) => put(kind, g.position.x + x, g.position.y + y, g.position.z + z, ry, s, color);

/* ---- street windows (WINDOWS): glass with aluminium mullions and a frosted band at desk height, and the real view
   from the office (assets/opt/office-view.jpg) on a big backdrop outside. The upper glass and the view are walk mode
   only (in bird's-eye the backdrop would stand over the floor plan). ---- */
{
  const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
  const band = (lo, hi) => [(WALL_H-hi)/WALL_H, (WALL_H-lo)/WALL_H];   // heights (m) → canvas rows (top = top of the glass)
  const [b0, b1] = band(.85, 1.35), gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#262626'); gr.addColorStop(b0 - .01, '#262626'); gr.addColorStop(b0, '#c4c4c4'); gr.addColorStop(b1, '#c4c4c4'); gr.addColorStop(b1 + .01, '#303030'); gr.addColorStop(1, '#303030');
  x.fillStyle = gr; x.fillRect(0, 0, 8, 256);
  x.fillStyle = '#eeeeee'; [b0 + .02, b1 - .03].forEach(f=>x.fillRect(0, f*256, 8, 2));   // etched lines
  const glassM = new THREE.MeshStandardMaterial({ color:0xCFE6F5, emissive:0x1A2A38, roughness:.05, metalness:.2, transparent:true,
    alphaMap:new THREE.CanvasTexture(c), depthWrite:false });
  const upGlassM = new THREE.MeshStandardMaterial({ color:0xCFE6F5, emissive:0x1A2A38, roughness:.05, metalness:.2, transparent:true, opacity:.14, depthWrite:false });
  // one photo per side (real views from the office): crop = the part of its width used, aspect = width / height of
  // that part, hz = the horizon's height in it (0 top, 1 bottom), set at eye height
  const OUT = { left:{ src:'assets/opt/office-view.jpg', crop:.8, aspect:1600*.8/1200, hz:.4 },   // the left 80%: without the mullion in the shot
                right:{ src:'assets/opt/office-view-right.jpg', crop:1, aspect:1600/901, hz:.42 },
                back:{ src:'assets/opt/office-view-back.jpg', crop:1, aspect:1600/901, hz:.4 } };
  // each photo is a cloudy afternoon: graded on a canvas into a golden-hour evening (warm multiply, darker street,
  // a low sun glow on the horizon) once it has loaded
  const viewMat = (src, big) => {
  const vc = document.createElement('canvas'); vc.width = big ? 1600 : 1024; vc.height = big ? 1200 : 768;
  const viewTex = new THREE.CanvasTexture(vc); viewTex.colorSpace = THREE.SRGBColorSpace; viewTex.anisotropy = 4;
  const img = new Image(); img.onload = () => {
    const x = vc.getContext('2d'), w = vc.width, h = vc.height;
    x.drawImage(img, 0, 0, w, h);
    x.globalCompositeOperation = 'multiply';
    let g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#B07AA8'); g.addColorStop(.3, '#FFB070'); g.addColorStop(.42, '#FFC27A'); g.addColorStop(.6, '#D08458'); g.addColorStop(1, '#7A4A48');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'screen';   // sun glow just above the rooftops
    g = x.createRadialGradient(w*.62, h*.42, 0, w*.62, h*.42, w*.45);
    g.addColorStop(0, 'rgba(255,190,110,.75)'); g.addColorStop(.35, 'rgba(255,140,70,.3)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over'; viewTex.needsUpdate = true;
  };
  img.src = src;
  return new THREE.MeshBasicMaterial({ map:viewTex, fog:false, toneMapped:false });
  };
  for(const side in OUT) OUT[side].mat = viewMat(OUT[side].src, side==='left' && !isTouch);   // left: the biggest backdrop
  const lowF = [], upF = [], bar = (arr, w, h, d, px, py, pz) => arr.push(new THREE.BoxGeometry(w, h, d).translate(px, py, pz));
  // the back wall: glass across x, its view 7 m behind, wide enough to meet the side views at the corners
  const D = 7, zb = -FLOOR_D/2;
  for(const [s, e] of WINDOWS.back){
    const len = (e - s)*K, xc = planX((s + e)/2);
    const g = box(len, WALL_H, .05, glassM, xc, WALL_H/2, zb); g.castShadow = false;   // also the collider
    box(len, UP_H, .05, upGlassM, xc, WALL_H + UP_H/2, zb, walkOnly).castShadow = false;
    bar(lowF, len, .1, .14, xc, .05, zb); bar(lowF, len, .08, .14, xc, WALL_H, zb); bar(upF, len, .08, .14, xc, CEIL - .06, zb);
    const n = Math.max(1, Math.round(len/1.6));
    for(let i=0;i<=n;i++){ const x = xc - len/2 + len*i/n; bar(lowF, .07, WALL_H, .1, x, WALL_H/2, zb); bar(upF, .07, UP_H, .1, x, WALL_H + UP_H/2, zb); }
    const o = OUT.back, W = len + 2*D + 6, H = W / o.aspect;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(W, H), o.mat); v.position.set(xc, 1.95 - (.5 - o.hz)*H, zb - D); walkOnly.add(v);
  }
  for(const side of ['left', 'right']) for(const [s, e] of WINDOWS[side]){
    const sg = side==='left' ? -1 : 1, wx = sg*FLOOR_W/2, len = (e - s)*K, zc = planZ((s + e)/2);
    const part = (p0, p1, y0, y1, m, arr, parent) => {   // one pane with its frame: sill / transom, head, a mullion every ~1.6 m
      const l = (p1 - p0)*K, z0 = planZ((p0 + p1)/2), h = y1 - y0, low = y0 === 0;
      box(.05, h, l, m, wx, y0 + h/2, z0, parent).castShadow = false;   // the low glass is also the collider
      bar(arr, .14, low ? .1 : .08, l, wx, low ? .05 : y0 + .04, z0); bar(arr, .14, .08, l, wx, low ? y1 : y1 - .06, z0);
      const n = Math.max(1, Math.round(l/1.6)); for(let i=0;i<=n;i++) bar(arr, .1, h, .07, wx, y0 + h/2, z0 - l/2 + l*i/n); };
    const [d0, d1] = DOOR_GAP, cut = side==='left' ? [[s, d0], [d1, e]] : [[s, e]];
    cut.forEach(([a, b])=>{ part(a, b, 0, WALL_H, glassM, lowF, scene); part(a, b, WALL_H, CEIL, upGlassM, upF, walkOnly); });
    if(side==='left') part(d0, d1, WALL_H + .7, CEIL, upGlassM, upF, walkOnly);   // above the entrance arch
    // the view: that side's photo on a backdrop 7 m out, horizon a little above eye height (1.95)
    const o = OUT[side], lf = side==='left', W = len + (lf ? 12 : 10), H = W / o.aspect, geo = new THREE.PlaneGeometry(W, H), uv = geo.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i, uv.getX(i)*o.crop);
    const v = new THREE.Mesh(geo, o.mat); v.position.set(wx + sg*D, 1.95 - (.5 - o.hz)*H, zc - (lf ? 1 : 0)); v.rotation.y = -sg*Math.PI/2;   // left: up to the corner with the back view
    walkOnly.add(v);
  }
  // the lift lobby outside the entrance door: the office is on the 3rd floor. Same local axes as `ent` (z = into the
  // hall, so the lobby runs to -z). Lift on the right of the far wall, glass with the street view on the left.
  {
    const g = new THREE.Group(); g.position.copy(ent.position); g.rotation.y = ent.rotation.y; walkOnly.add(g);
    const { w, d, h } = LOBBY, X = w/2, Z = -d, put1 = (...a) => { const o = box(...a, g); o.castShadow = false; return o; };
    const wall = mat(0xB9A78E, { emissive:0x4A3A2C, emissiveIntensity:.8 }), dark = mat(0x15131A), steel = mat(0xAEB5C0, { metalness:.45, roughness:.35, emissive:0x3A3F48, emissiveIntensity:.9 });
    const sign = (cw, ch, pw, ph, x, y, z, draw, ry=0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map:canvasTex(cw, ch, draw), toneMapped:false, transparent:true })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
    const F = "system-ui, 'Segoe UI', sans-serif";
    const tile = canvasTex(256, 256, (x, W, H)=>{ x.fillStyle = '#8A7C6C'; x.fillRect(0,0,W,H); x.fillStyle = '#A39482'; [[2,2],[130,130]].forEach(([a,b])=>x.fillRect(a,b,124,124)); x.fillStyle = '#978876'; [[130,2],[2,130]].forEach(([a,b])=>x.fillRect(a,b,124,124)); });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(3, 3);
    put1(w + .1, .1, d - .1, mat(0xffffff, { map:tile, roughness:.35, emissive:0xffffff, emissiveMap:tile, emissiveIntensity:.18 }), 0, -.025, Z/2 - .1);   // floor, just above the grid
    put1(w + .1, .1, d - .1, mat(0xD8D0C4, { emissive:0x5A5044, emissiveIntensity:.8 }), 0, h + .05, Z/2 - .1);   // ceiling + a light panel
    put1(w - 1.2, .03, .5, glow(0xFFE9C8, 1.6), 0, h - .01, Z/2);
    put1(.1, h, d - .3, wall, X, h/2, Z/2 - .1);                                     // right: solid wall with the floor number
    sign(256, 256, 1.5, 1.5, X - .06, 1.75, Z/2, (x, W, H)=>{ x.fillStyle = '#FF3B4E'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 190px ' + F; x.fillText('3', W/2, H/2 - 18); x.fillStyle = '#2A1F1A'; x.font = '800 34px ' + F; x.fillText('3rd FLOOR', W/2, H - 30); }, -Math.PI/2);
    const panes = [];   // glass: the left side and the left half of the far wall, with a hand rail
    put1(.05, h, d - .3, upGlassM, -X, h/2, Z/2 - .1); put1(X - .1, h, .05, upGlassM, -X/2 - .05, h/2, Z);
    for(const y of [.05, 1.05, h - .05]){ bar(panes, .08, .08, d - .3, -X, y, Z/2 - .1); bar(panes, X - .1, .08, .08, -X/2 - .05, y, Z); }
    for(const z of [Z, Z/2, -.3]) bar(panes, .08, h, .08, -X, h/2, z);
    bar(panes, .08, h, .08, -X/2 - .05, h/2, Z);
    const pm = new THREE.Mesh(mergeGeometries(panes), frameM); g.add(pm);
    // the lift: steel doors in a frame, the floor display over them, call buttons on the left
    const lx = X/2 + .08, fz = Z + .06;
    put1(X + .1, h, .12, wall, X/2, h/2, Z);
    put1(1.5, 2.3, .06, dark, lx, 1.15, fz + .01); [-.7, .7].forEach(o=>put1(.12, 2.3, .12, steel, lx + o, 1.15, fz + .04)); put1(1.52, .12, .12, steel, lx, 2.29, fz + .04);
    [-.32, .32].forEach(o=>{ const d = put1(.625, 2.2, .04, steel, lx + o, 1.12, fz + .05); d.userData.x0 = lx + o; d.userData.dir = Math.sign(o); LIFT_DOORS.push(d); });   // they slide open for your double (liftDoors)
    sign(256, 72, .72, .2, lx, 2.5, fz + .03, (x, W, H)=>{ x.fillStyle = '#0A0808'; x.fillRect(0,0,W,H); x.fillStyle = '#FFB020'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 54px ' + F; x.fillText('▲  3', W/2, H/2 + 3); });
    sign(512, 110, 1.5, .32, lx, 2.82, fz + .03, (x, W, H)=>{ x.fillStyle = '#1B1020'; x.fillRect(0,0,W,H); x.fillStyle = '#FFC857'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 54px ' + F; x.fillText('3rd FLOOR · IT', W/2, H/2 + 3, W - 30); });
    const bx = lx - .86; put1(.11, .3, .03, steel, bx, 1.2, fz + .02); [1.26, 1.14].forEach((y, i)=>put1(.05, .05, .02, glow(i ? 0xFF3B4E : 0xFFC857, 2), bx, y, fz + .04));
  }
  const fm = (arr, parent) => { const m = new THREE.Mesh(mergeGeometries(arr), frameM); m.castShadow = false; parent.add(m); };
  fm(lowF, scene); fm(upF, walkOnly);
}
const lathe = (pts, seg=16) => new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)), seg);
const glassMat = new THREE.MeshStandardMaterial({ color:0xE6F4FF, transparent:true, opacity:.38, roughness:.05, metalness:.3, depthWrite:false });
const KINDS = {
  wine:     { geo:lathe([[0,0],[.035,0],[.035,.006],[.006,.014],[.005,.09],[.03,.1],[.038,.13],[.034,.17],[.032,.175]], 14), mat:glassMat },
  wineFill: { geo:lathe([[0,.1],[.029,.1],[.036,.128],[0,.128]], 12), mat:new THREE.MeshStandardMaterial({ color:0x7A0F24, roughness:.2 }) },
  tumbler:  { geo:new THREE.CylinderGeometry(.038,.032,.11,14).translate(0,.055,0), mat:glassMat },
  beer:     { geo:new THREE.CylinderGeometry(.034,.03,.085,12).translate(0,.045,0), mat:new THREE.MeshStandardMaterial({ color:0xE8A317, emissive:0x5A3A00, emissiveIntensity:.4, roughness:.3 }) },
  plate:    { geo:new THREE.CylinderGeometry(.13,.1,.018,22).translate(0,.009,0), mat:mat(0xF8F6F0, { roughness:.3 }) },
  vase:     { geo:lathe([[0,0],[.05,0],[.07,.05],[.062,.12],[.035,.17],[.042,.2],[0,.2]], 16), mat:mat(0xffffff, { roughness:.25 }) },
  stem:     { geo:new THREE.CylinderGeometry(.005,.005,.16,4).translate(0,.08,0), mat:mat(0x2E7D32) },
  leaf:     { geo:new THREE.ConeGeometry(.03,.14,5).translate(0,.07,0), mat:mat(0x2E8B57) },
  bloom:    { geo:new THREE.SphereGeometry(.04,10,8), mat:mat(0xffffff, { roughness:.5 }) },
  pot:      { geo:lathe([[0,0],[.17,0],[.22,.4],[.25,.43],[.24,.45],[0,.45]], 16), mat:mat(0xB5562B) },
  bush:     { geo:new THREE.SphereGeometry(.3,12,10), mat:mat(0xffffff, { roughness:.8 }) },
  balloon:  { geo:new THREE.SphereGeometry(.22,16,12).scale(1,1.2,1), mat:new THREE.MeshStandardMaterial({ roughness:.25, metalness:.1 }) },
  string:   { geo:new THREE.CylinderGeometry(.003,.003,1,4).translate(0,.5,0), mat:mat(0xEEEEEE) },
  frame:    { geo:new THREE.BoxGeometry(1,1,1), mat:frameM }
};
function flushInstances(){
  for(const [k, list] of Object.entries(INST)){
    const d = KINDS[k], im = new THREE.InstancedMesh(d.geo, d.mat, list.length), white = new THREE.Color(1,1,1);
    const colored = list.some(it=>it.color != null);
    list.forEach((it,i)=>{ im.setMatrixAt(i, it.m); if(colored) im.setColorAt(i, it.color != null ? new THREE.Color(it.color) : white); });
    im.castShadow = !d.mat.transparent; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
  }
}
// a vase of Christmas flowers (red + white blooms, gold centre, a few leaves)
function vaseAt(x, y, z, s=1, vc=0xF4F1EA){
  put('vase', x, y, z, 0, s, vc);
  const cols = [0xD7263D, 0xFFFFFF, 0xD7263D, 0xFF8FB1, 0xD7263D];
  for(let i=0;i<5;i++){ const a = i/5*Math.PI*2 + .3, r = .045*s;
    put('stem', x+Math.cos(a)*r*.5, y+.16*s, z+Math.sin(a)*r*.5, 0, s);
    put('bloom', x+Math.cos(a)*r, y+(.31+(i%2)*.03)*s, z+Math.sin(a)*r, 0, s, cols[i]); }
  put('bloom', x, y+.35*s, z, 0, s*.8, 0xFFC857);
  for(let i=0;i<3;i++){ const a = i/3*Math.PI*2; put('leaf', x+Math.cos(a)*.04*s, y+.18*s, z+Math.sin(a)*.04*s, a, s); }
}
const decorColliders = [];    // plants are solid (added to the walk collisions)
function plantAt(px, py, s=1){
  const p = toW(px, py); put('pot', p.x, 0, p.z, 0, s);
  [[0,.78,0,1],[.15,.64,.08,.75],[-.13,.62,-.1,.75],[.05,.98,-.05,.7],[-.07,.9,.1,.65]].forEach(([dx,dy,dz,k],i)=>
    put('bush', p.x+dx*s, dy*s, p.z+dz*s, i, k*s, [0x1F7A4A,0x2E9E5B,0x237A45][i%3]));
  decorColliders.push({ x0:p.x-.25*s-.35, x1:p.x+.25*s+.35, z0:p.z-.25*s-.35, z1:p.z+.25*s+.35 });
}
function balloonsAt(px, py, cols=[0xD7263D,0xFFC857,0x2563EB,0xFFFFFF]){
  const p = toW(px, py);
  cols.forEach((c,i)=>{ const a = i/cols.length*Math.PI*2, bx = p.x+Math.cos(a)*.25, bz = p.z+Math.sin(a)*.25, by = 2.1 + (i%2)*.3;
    put('balloon', bx, by, bz, 0, 1, c); put('string', bx, 0, bz, 0, by-.26); });
}
// canvas art for pictures + the party calendar
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const ARTS = [
  (x,w,h)=>{ x.fillStyle='#120A1E'; x.fillRect(0,0,w,h); x.textAlign='center'; x.font='900 38px system-ui, sans-serif'; x.shadowBlur=18;   // neon sign
    [['CTRL +','#22D3EE',.34],['ALT +','#FF2E88',.6],['PARTY','#FFC857',.86]].forEach(([s,c,y])=>{ x.shadowColor=c; x.fillStyle=c; x.fillText(s, w/2, h*y); }); },
  (x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#2B1055'); g.addColorStop(.55,'#FF6B6B'); g.addColorStop(1,'#FFC857'); x.fillStyle=g; x.fillRect(0,0,w,h);   // sunset
    x.fillStyle='#FFE9A8'; x.beginPath(); x.arc(w*.62,h*.58,h*.16,0,7); x.fill();
    x.fillStyle='#3A1B4D'; x.beginPath(); x.moveTo(0,h); x.lineTo(0,h*.7); x.quadraticCurveTo(w*.3,h*.45,w*.55,h*.72); x.quadraticCurveTo(w*.8,h*.6,w,h*.75); x.lineTo(w,h); x.fill();
    x.fillStyle='#1E0F2B'; x.beginPath(); x.moveTo(0,h); x.lineTo(0,h*.86); x.quadraticCurveTo(w*.5,h*.7,w,h*.9); x.lineTo(w,h); x.fill(); },
  (x,w,h)=>{ x.fillStyle='#F5EFE3'; x.fillRect(0,0,w,h);   // christmas wreath
    for(let i=0;i<60;i++){ const a=i/60*Math.PI*2; x.fillStyle=i%2?'#1F6B45':'#2E8B57'; x.beginPath(); x.arc(w/2+Math.cos(a)*h*.28, h/2+Math.sin(a)*h*.28, h*.07, 0, 7); x.fill(); }
    for(let i=0;i<12;i++){ const a=i/12*Math.PI*2+.2; x.fillStyle='#D7263D'; x.beginPath(); x.arc(w/2+Math.cos(a)*h*.28, h/2+Math.sin(a)*h*.28, h*.028, 0, 7); x.fill(); }
    x.fillStyle='#D7263D'; [-1,1].forEach(s=>{ x.beginPath(); x.moveTo(w/2,h*.78); x.lineTo(w/2+s*h*.11,h*.7); x.lineTo(w/2+s*h*.11,h*.87); x.fill(); }); },
  (x,w,h)=>{ x.fillStyle='#0D1117'; x.fillRect(0,0,w,h); x.font='bold 19px Consolas, monospace'; x.textAlign='left';   // code poster
    [['while','#FF7B72',' (!tired) {'],['  dance();','#D2A8FF',''],['  eat();','#79C0FF',''],['  repeat();','#7EE787',''],['}','#C9D1D9','']].forEach(([a,c,b],i)=>{
      x.fillStyle=c; x.fillText(a, 24, 46+i*32); if(b){ x.fillStyle='#C9D1D9'; x.fillText(b, 24+x.measureText(a).width, 46+i*32); } }); },
  (x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0B1B3A'); g.addColorStop(1,'#3B1F5C'); x.fillStyle=g; x.fillRect(0,0,w,h);   // night skyline
    x.fillStyle='#FFF6D6'; x.beginPath(); x.arc(w*.8,h*.22,h*.09,0,7); x.fill();
    let px=0, seed=7; const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
    while(px<w){ const bw=18+r()*30, bh=h*(.25+r()*.45); x.fillStyle='#120A22'; x.fillRect(px,h-bh,bw,bh); x.fillStyle='#FFC857';
      for(let yy=h-bh+6; yy<h-6; yy+=10) for(let xx=px+4; xx<px+bw-4; xx+=8) if(r()<.35) x.fillRect(xx,yy,3,4); px+=bw+2; } },
  (x,w,h)=>{ x.fillStyle='#1A0F2E'; x.fillRect(0,0,w,h);   // IT Blast poster
    for(let i=0;i<40;i++){ x.fillStyle=['#FFC857','#22D3EE','#FF2E88'][i%3]; x.globalAlpha=.6; x.beginPath(); x.arc((i*53)%w,(i*97)%h,1.5+(i%3),0,7); x.fill(); } x.globalAlpha=1;
    x.textAlign='center'; x.fillStyle='#FF3B4E'; x.shadowColor='#FF3B4E'; x.shadowBlur=14; x.font='900 42px system-ui, sans-serif'; x.fillText('IT BLAST', w/2, h*.52);
    x.shadowBlur=0; x.fillStyle='#FFC857'; x.font='italic 26px Georgia, serif'; x.fillText('Year-End 2026', w/2, h*.78); }
];
const artTex = [];
const picMats = new Map();
// five prohibition signs in a row, drawn here: no smoking, no weed, no guns, no alcohol, no food or drinks
function banSigns(){
  const S = 256, GAP = 48, rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
  const icons = [
    x=>{ x.fillRect(-72,14,16,20); x.fillRect(-50,14,122,20); x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.moveTo(-66,-4); x.bezierCurveTo(-58,-46,18,-8,22,-56); x.stroke(); },   // cigarette + smoke
    x=>{ const leaf = (a, l, w) => { x.save(); x.translate(0,26); x.rotate(a); x.beginPath(); x.moveTo(0,0); const n = 7;   // seven saw-edged fingers
           for(const s of [1,-1]) for(let k=1;k<=n;k++){ const t = s>0 ? k/n : 1-k/n, q = Math.sin(Math.PI*Math.pow(t,.8))*w; x.lineTo(s*(q+3)*(t>0&&t<1), -l*t-5*(t<1&&t>0)); x.lineTo(s*q*.72*(t>0&&t<1), -l*t); }
           x.closePath(); x.fill(); x.restore(); };
         leaf(0,98,15); [[.55,88,13],[1.08,70,11],[1.6,44,8]].forEach(([a,l,w])=>{ leaf(a,l,w); leaf(-a,l,w); }); x.lineWidth = 5; x.beginPath(); x.moveTo(0,20); x.quadraticCurveTo(2,52,10,66); x.stroke(); },
    x=>{ rr(x,-76,-42,146,30,5); x.fillRect(-70,-50,8,10); x.fillRect(54,-50,12,10); x.fillRect(-58,-14,90,12);   // pistol: slide, sights, frame
         x.beginPath(); x.moveTo(24,-14); x.lineTo(68,-14); x.lineTo(78,56); x.lineTo(40,56); x.closePath(); x.fill(); x.lineWidth = 7; x.beginPath(); x.arc(8,4,17,0,Math.PI); x.stroke(); x.fillRect(8,-4,6,14); },
    x=>{ rr(x,-42,-18,42,86,8); x.beginPath(); x.moveTo(-42,-8); x.quadraticCurveTo(-42,-30,-29,-40); x.lineTo(-13,-40); x.quadraticCurveTo(0,-30,0,-8); x.fill(); x.fillRect(-29,-72,16,36); rr(x,-32,-78,22,12,3);   // bottle
         x.beginPath(); x.moveTo(12,-18); x.lineTo(50,-18); x.quadraticCurveTo(54,24,31,26); x.quadraticCurveTo(8,24,12,-18); x.fill(); x.fillRect(28,22,6,40); rr(x,14,60,34,8,3); },   // wine glass
    x=>{ x.beginPath(); x.moveTo(-66,-4); x.lineTo(-20,-4); x.lineTo(-27,60); x.lineTo(-59,60); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.fillRect(-59,3,32,9); x.fillStyle = '#111';   // cup, fork, knife
         [-10,-1,8].forEach(a=>rr(x,a,-66,5,36,2)); rr(x,-10,-36,23,18,8); rr(x,-3,-26,9,88,4); x.beginPath(); x.moveTo(32,-66); x.quadraticCurveTo(50,-50,46,0); x.lineTo(32,0); x.closePath(); x.fill(); rr(x,32,-4,10,66,4); },
  ];
  return canvasTex(S*5 + GAP*4, S, (x)=>icons.forEach((ic, i)=>{ x.save(); x.translate(i*(S+GAP) + S/2, S/2);
    x.fillStyle = '#111'; rr(x,-126,-126,252,252,26); x.fillStyle = '#fff'; rr(x,-118,-118,236,236,19);
    x.fillStyle = x.strokeStyle = '#111'; ic(x);
    x.strokeStyle = '#EE1C25'; x.lineCap = 'butt'; x.lineWidth = 19; x.beginPath(); x.arc(0,0,97,0,7); x.stroke(); x.lineWidth = 16; x.beginPath(); x.moveTo(-66,-66); x.lineTo(66,66); x.stroke(); x.restore(); }));
}
// stick-figure strokes for the washroom signs: line, curve, head, toilet (side view), red cross, someone standing
function stick(x){
  const L = (w, ...p) => { x.strokeStyle = '#111'; x.lineWidth = w; x.beginPath(); p.forEach(([a,b],i)=>i ? x.lineTo(a,b) : x.moveTo(a,b)); x.stroke(); };
  const Q = (w, a, c, b) => { x.strokeStyle = '#111'; x.lineWidth = w; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...c, ...b); x.stroke(); };
  const head = (a, b) => { x.fillStyle = '#111'; x.beginPath(); x.arc(a, b, 25, 0, 7); x.fill(); };
  const wc = (a, b) => { L(8, [a,b], [a+98,b]); Q(9, [a+96,b], [a+100,b+44], [a+68,b+48]); L(11, [a+68,b+48], [a+72,b+82]); };
  const no = (a, b) => { x.strokeStyle = '#EE2A2A'; x.lineWidth = 25; x.lineCap = 'butt'; x.beginPath(); for(const s of [1,-1]){ x.moveTo(a-124, b-124*s); x.lineTo(a+124, b+124*s); } x.stroke(); x.lineCap = 'round'; };
  const stand = (a, b) => { head(a-20, b-52); L(36, [a,b], [a+2,b+76]); L(30, [a+6,b+80], [a+6,b+182]); L(24, [a+10,b+72], [a+16,b+72]); };
  return { L, Q, head, wc, no, stand };
}
// the signs by the ladies' door (3 x 2): no peeing standing up, no gossip meetings, no mirror selfies with a queue, no reels on the toilet, and two danger signs for fun
function ladiesSigns(){
  const S = 256, GAP = 44;
  return canvasTex(S*3 + GAP*2, S*2 + GAP, x=>{
    const { L, Q, head, wc, no, stand } = stick(x);
    const cell = (i, draw) => { x.save(); x.translate((i%3)*(S+GAP), Math.floor(i/3)*(S+GAP));
      x.fillStyle = '#111'; x.beginPath(); x.roundRect(0,0,S,S,24); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(8,8,S-16,S-16,18); x.fill();
      x.translate(S/2, S/2); x.lineCap = x.lineJoin = 'round'; draw(); x.restore(); };
    const rule = (a, b, draw) => { x.scale(S/352, S/352); x.translate(-a, -b); draw(); };
    const danger = (txt, icon) => {   // yellow warning triangle, its name under it; icon: black, about 60 px, middle at 0,0
      x.beginPath(); x.moveTo(0,-104); x.lineTo(104,66); x.lineTo(-104,66); x.closePath(); x.lineWidth = 22; x.strokeStyle = '#111'; x.stroke(); x.lineWidth = 6; x.strokeStyle = x.fillStyle = '#FFCC00'; x.stroke(); x.fill();
      x.fillStyle = '#111'; x.font = "900 24px 'Arial Black', system-ui, sans-serif"; x.textAlign = 'center'; x.fillText(txt, 0, 107, 222);
      x.save(); x.translate(0, 12); x.fillStyle = x.strokeStyle = '#111'; icon(); x.restore(); };
    cell(0, ()=>rule(743, 206, ()=>{ no(743,203); stand(815,140); Q(10, [806,214], [736,226], [712,262]); wc(616,265); }));
    cell(1, ()=>danger('HIGHLY FLAMMABLE', ()=>{ x.beginPath(); x.moveTo(4,-56); x.bezierCurveTo(8,-28,40,-12,34,18); x.bezierCurveTo(30,38,12,42,0,42); x.bezierCurveTo(-22,42,-36,28,-32,4); x.bezierCurveTo(-30,-8,-22,-14,-20,-26); x.bezierCurveTo(-10,-20,-8,-12,-8,-6); x.bezierCurveTo(2,-18,6,-34,4,-56); x.fill();
      x.fillStyle = '#FFCC00'; x.beginPath(); x.moveTo(2,0); x.bezierCurveTo(6,12,18,16,14,28); x.bezierCurveTo(10,38,-10,38,-13,28); x.bezierCurveTo(-15,16,0,14,2,0); x.fill(); }));
    cell(2, ()=>danger('RADIOACTIVE', ()=>{ for(let k=0;k<3;k++){ const a = Math.PI/3 + k*Math.PI*2/3 - Math.PI/3*2; x.beginPath(); x.arc(0,4,46,a-Math.PI/6+Math.PI/3,a+Math.PI/6+Math.PI/3); x.arc(0,4,15,a+Math.PI/6+Math.PI/3,a-Math.PI/6+Math.PI/3,true); x.closePath(); x.fill(); } x.beginPath(); x.arc(0,4,9,0,7); x.fill(); }));
    const girl = (a, b) => { head(a, b); x.beginPath(); x.arc(a+17, b-19, 11, 0, 7); x.fill(); x.beginPath(); x.moveTo(a-11,b+31); x.lineTo(a+11,b+31); x.lineTo(a+36,b+118); x.lineTo(a-36,b+118); x.closePath(); x.fill(); L(13, [a-12,b+118], [a-12,b+168]); L(13, [a+12,b+118], [a+12,b+168]); };   // hair bun + dress
    const says = (a, b, t) => { x.lineWidth = 7; x.strokeStyle = '#111'; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(a, b, 44, 25, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#111'; x.font = '900 34px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(t, a, b+11); };
    cell(3, ()=>rule(0, 0, ()=>{ no(0,0); girl(-112,-30); girl(112,-30);   // a gossip meeting round one toilet
      head(0,-40); L(36, [0,14], [3,86]); L(26, [3,96], [-46,96], [-48,146]); L(9, [-24,116], [52,116]); Q(9, [52,116], [52,140], [26,144]); L(10, [26,144], [29,156]);
      says(-62,-112,'bla'); says(62,-112,'bla'); }));
    cell(4, ()=>rule(0, 0, ()=>{ no(0,0); L(12, [-142,-110], [-142,40]); L(5, [-128,-84], [-128,14]);   // a selfie at the mirror while the others wait
      girl(-58,-34); L(14, [-62,10], [-98,-34]); x.fillStyle = '#111'; x.fillRect(-112,-70,17,36); girl(44,-18); girl(120,-18); says(84,-92,'...'); }));
    cell(5, ()=>rule(290, 520, ()=>{ no(290,515); head(318,420); L(36, [318,478], [322,556]); L(28, [322,566], [248,566], [244,646]); L(17, [314,488], [268,518], [238,490]); L(5, [232,470], [226,502]); x.fillStyle = '#111'; x.save(); x.translate(230,478); x.rotate(.25); x.fillRect(-9,-24,18,40); x.restore();   // on the toilet with the phone
      L(10, [282,590], [372,590]); Q(9, [372,590], [372,634], [338,638]); L(11, [338,638], [342,672]); L(10, [372,586], [372,530]); }));
  });
}
// the toilet rules by the gents door, drawn here with stick figures: six separate signs (3 x 2), one right way, five wrong ones crossed out
function toiletRules(){
  const S = 256, GAP = 44, MID = [[270,206],[743,206],[280,520],[743,528],[277,832],[735,850]];   // the middle of each drawing
  return canvasTex(S*3 + GAP*2, S*2 + GAP, x=>{
    const cell = (i, draw) => { x.save(); x.translate((i%3)*(S+GAP), Math.floor(i/3)*(S+GAP));
      x.fillStyle = '#111'; x.beginPath(); x.roundRect(0,0,S,S,24); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(8,8,S-16,S-16,18); x.fill();
      x.translate(S/2, S/2); x.scale(S/352, S/352); x.translate(-MID[i][0], -MID[i][1]); x.lineCap = x.lineJoin = 'round'; draw(); x.restore(); };
    const { L, Q, head, wc, no, stand } = stick(x);
    cell(0, ()=>{ stand(326,140); Q(10, [318,214], [270,218], [254,262]); wc(198,265); });                                                          // the right way
    cell(1, ()=>{ no(743,203); stand(815,140); Q(10, [806,214], [736,226], [738,346]); wc(616,265); });                                              // too far away
    cell(2, ()=>{ no(276,503); head(213,533); L(36, [258,540], [318,592]); L(24, [318,592], [348,642], [406,647]); wc(151,571); });                   // sleeping on it
    cell(3, ()=>{ no(743,503); head(783,408); L(36, [760,450], [712,508]); L(26, [712,512], [790,505], [743,570]); L(17, [764,452], [797,500]); wc(688,594); });   // standing on it
    cell(4, ()=>{ no(277,837); stand(320,772); L(17, [312,815], [274,795]); Q(7, [274,795], [250,730], [203,690]); L(5, [201,692], [201,884]); wc(161,888); });     // fishing
    cell(5, ()=>{ no(743,837); head(848,855); L(36, [715,864], [800,864]); L(18, [694,812], [757,822], [722,852]); L(21, [725,878], [737,925], [697,960]); L(21, [797,878], [797,925], [825,960]); wc(590,887); });   // backwards
  });
}
function picture(tex, w, h, x, y, z, ry, frame=0xC9A227){
  const g = new THREE.Group(); g.position.set(x,y,z); g.rotation.y = ry; scene.add(g);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w+.1, h+.1, .04), mat(frame, { metalness:.4, roughness:.4 })));
  if(!picMats.has(tex)) picMats.set(tex, new THREE.MeshStandardMaterial({ map:tex, roughness:.8, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:.3 }));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w,h), picMats.get(tex)); p.position.z = .022; g.add(p);
  return g;
}
// the river painting in the resting area: click / tap it and an old monk's voice reads the line (people/voice-lines.md: painting-1)
const RIVER = { text:'යථා නින්නං පවත්තති - සියලු ගංගාවෝ පහත් තැන් වලින් පමණක් ගලා බසී', tex:new THREE.Texture(), mesh:null };
RIVER.tex.colorSpace = THREE.SRGBColorSpace;
function loadRiver(){ new THREE.ImageLoader().load('assets/opt/river.webp', img=>{ RIVER.tex.image = img; RIVER.tex.needsUpdate = true; }); }
function riverHit(){   // under the mouse / finger (setRay first), near enough and not behind a wall
  const h = mode === 'walk' && RIVER.mesh && ray.intersectObject(RIVER.mesh, false)[0]; if(!h || h.distance > 9) return false;
  const w = ray.intersectObjects(occluders, false)[0]; return !(w && w.distance < h.distance - .3);
}
const art = i => artTex[i] ||= canvasTex(256, 192, ARTS[i]);
let calTex = null;
function calendarTex(){ return calTex ||= canvasTex(256, 368, (x,w,h)=>{   // December 2026, the 18th circled
  x.fillStyle='#FFFFFF'; x.fillRect(0,0,w,h);
  const g=x.createLinearGradient(0,0,0,140); g.addColorStop(0,'#1E3A8A'); g.addColorStop(1,'#93C5FD'); x.fillStyle=g; x.fillRect(0,0,w,140);
  x.fillStyle='#14532D'; for(let i=0;i<3;i++){ x.beginPath(); x.moveTo(w/2, 24+i*28); x.lineTo(w/2-30-i*14, 72+i*28); x.lineTo(w/2+30+i*14, 72+i*28); x.fill(); }
  x.fillStyle='#FFC857'; x.beginPath(); x.arc(w/2,22,6,0,7); x.fill();
  x.fillStyle='#fff'; for(let i=0;i<30;i++){ x.beginPath(); x.arc((i*47)%w,(i*31)%130,2,0,7); x.fill(); }
  x.fillStyle='#D7263D'; x.fillRect(0,140,w,38); x.fillStyle='#fff'; x.font='bold 22px system-ui, sans-serif'; x.textAlign='center'; x.fillText('DECEMBER 2026', w/2, 167);
  const cw = w/7; x.font='bold 13px system-ui, sans-serif';
  ['M','T','W','T','F','S','S'].forEach((d,i)=>{ x.fillStyle = i>4 ? '#D7263D' : '#555'; x.fillText(d, cw*i+cw/2, 198); });
  x.font='15px system-ui, sans-serif';
  for(let d=1; d<=31; d++){ const col = d % 7, row = Math.floor(d/7), cx = cw*col+cw/2, cy = 226 + row*28;   // 1 Dec 2026 = Tuesday
    x.fillStyle = col>4 ? '#D7263D' : '#222'; x.fillText(String(d), cx, cy);
    if(d===18){ x.strokeStyle='#D7263D'; x.lineWidth=3; x.beginPath(); x.arc(cx, cy-5, 14, 0, 7); x.stroke(); x.fillStyle='#D7263D'; x.font='bold 9px system-ui, sans-serif'; x.fillText('PARTY!', cx, cy+13); x.font='15px system-ui, sans-serif'; }
  } }); }
const calendarAt = (x, y, z, ry) => { const c = picture(calendarTex(), .42, .6, x, y, z, ry, 0xffffff); const n = new THREE.Mesh(new THREE.SphereGeometry(.02,6,4), mat(0x888888)); n.position.set(0, .36, .03); c.add(n); return c; };
let tvT = null;
function tvTex(){ return tvT ||= canvasTex(512, 288, (x,w,h)=>{   // VIP room 1 TV: BOSS is on a video meeting (generic call screen)
  x.fillStyle = '#16161C'; x.fillRect(0,0,w,h);
  x.fillStyle = '#24242E'; x.fillRect(0,0,w,30); x.fillStyle = '#fff'; x.font = 'bold 14px system-ui, sans-serif'; x.textAlign = 'left'; x.fillText('📞  Year-end sync · 4 people', 12, 20);
  x.textAlign = 'right'; x.fillStyle = '#FF5C5C'; x.fillText('● REC  12:48', w-12, 20);
  const tiles = [['IT','#7C3AED','Team IT'],['DB','#0EA5E9','DB team'],['QA','#22C55E','QA team'],['🎄','#F59E0B','Party crew']];
  tiles.forEach(([ini,c,name],i)=>{
    const tw = 240, th = 108, bx = 12 + (i%2)*(tw+8), by = 38 + Math.floor(i/2)*(th+8);
    x.fillStyle = '#2C2C38'; x.fillRect(bx, by, tw, th);
    if(i===0){ x.strokeStyle = '#39FF88'; x.lineWidth = 3; x.strokeRect(bx+1.5, by+1.5, tw-3, th-3); }   // speaking
    x.fillStyle = c; x.beginPath(); x.arc(bx+tw/2, by+th/2-6, 30, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 24px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(ini, bx+tw/2, by+th/2+2);
    x.font = '13px system-ui, sans-serif'; x.textAlign = 'left'; x.fillText(name, bx+8, by+th-8);
  });
  // call controls
  [['🎤','#3A3A48'],['📷','#3A3A48'],['💬','#3A3A48'],['✋','#3A3A48'],['📞','#E53935']].forEach(([ic,c],i)=>{
    const cx = w/2 - 112 + i*56, cy = 271; x.fillStyle = c; x.beginPath(); x.arc(cx, cy, 13, 0, 7); x.fill();
    x.font = '13px system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(ic, cx, cy+5); });
}); }
let rugTex = null;
let rugM = null;
const rugMat = () => rugM ||= new THREE.MeshStandardMaterial({ roughness:.95, map: rugTex ||= canvasTex(256, 160, (x,w,h)=>{
  x.fillStyle='#7A1426'; x.fillRect(0,0,w,h); x.strokeStyle='#E8B04B'; x.lineWidth=8; x.strokeRect(10,10,w-20,h-20); x.lineWidth=3; x.strokeRect(24,24,w-48,h-48);
  x.fillStyle='#1E3A8A'; for(let i=0;i<5;i++){ const cx = 50 + i*39; x.beginPath(); x.moveTo(cx, h/2-26); x.lineTo(cx+16, h/2); x.lineTo(cx, h/2+26); x.lineTo(cx-16, h/2); x.fill(); }
  x.fillStyle='#E8B04B'; for(let i=0;i<5;i++){ x.beginPath(); x.arc(50+i*39, h/2, 5, 0, 7); x.fill(); } }) });
const rug = (g, w, d, x, z) => box(w, .012, d, rugMat(), x, .062, z, g);

/* IT Quiz Hunt hiding places (spot names used in api/_quiz.js). hideAt(id, parent, x, y, z) = a card lying flat on a
   table, chair… ; with { note:size, ry } = a yellow sticky note stuck upright on a laptop screen or lid, a TV, a picture,
   a calendar or a mirror (the note faces the anchor's local +z, turned by ry). */
const HIDE = {};
function hideAt(id, parent, x, y, z, o = {}){ const a = new THREE.Object3D(); a.position.set(x, y, z); a.rotation.y = o.ry || 0; a.userData.note = o.note || 0; parent.add(a); HIDE[id] = a; return a; }
// a laptop standing on a table / counter: its screen faces local +z (turn it with ry). Returns the lid group:
// in it, +z = the screen side, -z = the back of the lid (put a note there with { ry:Math.PI })
function laptopAt(parent, x, y, z, ry = 0){
  const l = new THREE.Group(); l.position.set(x, y, z); l.rotation.y = ry; parent.add(l);
  const dark = mat(0x22242A, { roughness:.4 });
  box(.42, .02, .3, dark, 0, .01, 0, l);                                          // base + keyboard
  box(.36, .004, .14, mat(0x111114), 0, .022, .02, l);
  const lid = new THREE.Group(); lid.position.set(0, .02, -.15); lid.rotation.x = -.25; l.add(lid);   // hinge at the back, tilted back
  box(.42, .28, .015, dark, 0, .14, 0, lid);
  box(.39, .25, .004, glow(0x60A5FA, 1.2), 0, .14, .009, lid);                   // screen
  box(.07, .07, .003, glow(0xFFFFFF, .6), 0, .15, -.009, lid);                   // logo on the back
  return lid;
}

// 🚩 the tablet on BOSS's desk (VIP 1, 18 Dec): who was caught playing through an AI browser agent (api/flag.js); tap = the list
const TAB = { m:null, tex:null, next:0, list:[] };
function tabPaint(){
  const x = TAB.tex.image.getContext('2d'), F = "system-ui, 'Segoe UI', 'Nirmala UI', sans-serif", L = TAB.list;
  x.fillStyle = '#16040A'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#B5122A'; x.fillRect(0, 0, 512, 78);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 40px ' + F; x.fillText('🚫 PROHIBITED ACCESS', 256, 54, 490);
  x.font = '700 24px ' + F; x.fillStyle = '#FFC857'; x.fillText(L.length ? 'AI tool එකකින් ගහන්න හදපු අය 🤖' : 'තාම කවුරුත් අහුවුණේ නෑ 👀', 256, 116, 490);
  x.textAlign = 'left'; x.font = '800 30px ' + F; x.fillStyle = '#fff';
  L.slice(0, 6).forEach((r, i)=>x.fillText('🤖 ' + r.name, 40 + (i % 2)*230, 168 + Math.floor(i/2)*52, 220));
  if(L.length > 6){ x.textAlign = 'center'; x.font = '600 22px ' + F; x.fillText(`+ තව ${L.length - 6}ක්`, 256, 330); }
  if(!L.length){ x.textAlign = 'center'; x.font = '600 24px ' + F; x.fillStyle = '#E8D9DE'; x.fillText('AI tools එකෙන් ගැහුවොත් නම මෙතන 😤', 256, 220, 470); }
  TAB.tex.needsUpdate = true;
}
const tabRefresh = () => Quiz.wallList().then(l=>{ TAB.list = l; tabPaint(); });
const builders = {
  vip(g, sx, sz, r){
    zoneFloor(g, sx, sz, 0xA855F7, .25);
    lowWalls(g, sx, sz, frostedGlass(0xD9C8FF), WALL_H, r.door, 1.6, glow(0xFFC857,3));
    box(sx-.3, .06, .06, glow(0xA855F7,3), 0, WALL_H+.02, -sz/2, g);
    box(.06, .06, sz-.3, glow(0xA855F7,3), -sx/2, WALL_H+.02, 0, g); box(.06, .06, sz-.3, glow(0xA855F7,3), sx/2, WALL_H+.02, 0, g);
    const vl=new THREE.PointLight(0xA855F7, 8, 6); vl.position.set(0,2,0); g.add(vl); decorLights.push(vl);
    const tvRoom = r.id === 'vip1';
    // lounge: sofa + coffee table (VIP 1: the sofa faces the TV on the back wall)
    const lounge = new THREE.Group(); lounge.position.set(.4, 0, tvRoom ? .75 : -sz/2+.7); if(tvRoom) lounge.rotation.y = Math.PI; g.add(lounge);
    box(3.2, .5, .8, mat(0x4C1D95), 0, .25, 0, lounge);          // sofa seat
    box(3.2, .7, .2, mat(0x5B21B6), 0, .6, -.35, lounge);        // sofa back
    [-1,1].forEach(s=>box(.2, .62, .8, mat(0x5B21B6), s*1.6, .31, 0, lounge));   // arm rests
    hideAt(r.id+'-sofa', lounge, -1.05, .505, .05);
    const tz = tvRoom ? -.35 : -sz/2+1.85;
    cyl(.45,.45,.35, mat(0x111111,{metalness:.6}), .4, .18, tz, g);               // coffee table
    cyl(.07,.07,.3, glow(0xFFC857,3), .4, .5, tz, g, 8);                           // candle
    rug(g, 3.4, 2.2, .4, tz + (tvRoom ? .4 : -.2));
    hideAt(r.id+'-table', g, .22, .36, tz-.24);
    putL(g,'wine', .18,.355,tz+.08, 0); putL(g,'wineFill', .18,.355,tz+.08, 0); putL(g,'wine', .6,.355,tz-.15, 0);
    vaseAt(g.position.x+.64, .355, g.position.z+tz+.16, .8, 0xFFC857);
    // office corner on the left wall: desk, laptop, desk lamp, office chair
    const desk = new THREE.Group(); desk.position.set(-sx/2+.55, 0, tvRoom ? -.2 : r.door==='x-' ? -1 : .55); g.add(desk);   // clear of a door on the left wall
    const wood = mat(0x8B6B4A, { roughness:.5 }), dark = mat(0x22242A, { roughness:.4 });
    box(.7, .05, 1.5, wood, 0, .75, 0, desk);                                       // desk top
    [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([a,b])=>box(.05, .72, .05, dark, a*.3, .36, b*.68, desk));
    box(.04, .4, 1.3, wood, -.3, .5, 0, desk);                                       // modesty panel
    box(.32, .02, .45, dark, .02, .785, -.15, desk);                                 // laptop base
    const lid = box(.02, .3, .45, dark, -.13, .93, -.15, desk); lid.rotation.z = -.2;
    const scrn = box(.005, .26, .41, glow(0x60A5FA, 1.2), -.115, .93, -.15, desk); scrn.rotation.z = -.2;   // laptop screen
    hideAt(r.id+'-laptop', scrn, .006, -.03, .1, { note:.1, ry:Math.PI/2 });         // sticky note on the screen
    cyl(.08,.1,.02, dark, -.15, .785, .5, desk, 12); box(.03, .35, .03, dark, -.15, .96, .5, desk);
    const shade = cyl(.06,.11,.12, glow(0xFFE2A8, 1.5), -.08, 1.14, .5, desk, 12); shade.rotation.z = .6;
    hideAt(r.id+'-desk', desk, .12, .78, .2);
    // office chair, facing the desk
    const ch = new THREE.Group(); ch.position.set(.75, 0, 0); ch.rotation.y = Math.PI/2; desk.add(ch);
    for(let i=0;i<5;i++){ const leg = box(.04, .04, .3, dark, 0, .06, 0, ch); leg.rotation.y = i/5*Math.PI*2; leg.translateZ(.15); }
    cyl(.035,.035,.4, mat(0x999999,{metalness:.8}), 0, .28, 0, ch, 8);
    box(.5, .08, .48, mat(0x1E1E26), 0, .5, 0, ch);                                  // seat
    box(.48, .58, .07, mat(0x1E1E26), 0, .86, .24, ch);                              // back rest
    [-1,1].forEach(s=>box(.05, .05, .3, dark, s*.26, .68, .02, ch));                 // arm rests
    hideAt(r.id+'-chair', ch, 0, .545, -.04);
    if(tvRoom){
      // the tablet on a little stand on BOSS's desk, screen to the room (TAB, above)
      const tg = new THREE.Group(); tg.position.set(.2, .775, -.55); tg.rotation.y = Math.PI/2; desk.add(tg); tg.visible = !!Quiz;
      box(.08, .1, .05, dark, 0, .05, -.03, tg);
      TAB.tex = canvasTex(512, 360, ()=>{});
      const tb = box(.4, .29, .014, mat(0x0A0A0C, { metalness:.5, roughness:.3 }), 0, .15, 0, tg); tb.rotation.x = -.3; tb.position.y = .17;
      TAB.m = new THREE.Mesh(new THREE.PlaneGeometry(.38, .27), new THREE.MeshBasicMaterial({ map:TAB.tex, toneMapped:false })); TAB.m.position.z = .008; tb.add(TAB.m);
      tabPaint();
      // big smart TV (about 85 inch) on a stand in front of the back window, with a sound bar under it
      const tz0 = -sz/2+.5;
      box(2.3, .45, .45, mat(0x2A1E16, { roughness:.5 }), .4, .225, tz0, g);              // low TV cabinet
      box(.12, .8, .06, mat(0x18181C, { metalness:.6, roughness:.3 }), .4, .85, tz0 - .06, g);   // stand post behind the screen
      const tv = new THREE.Group(); tv.position.set(.4, 1.55, tz0); g.add(tv);
      box(1.92, 1.1, .05, mat(0x0A0A0C, { metalness:.6, roughness:.3 }), 0, 0, 0, tv);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 1.03), new THREE.MeshBasicMaterial({ map: tvTex(), toneMapped:false })); scr.position.z = .027; tv.add(scr);
      box(1.2, .08, .1, mat(0x111114), 0, -.68, .02, tv);
      box(.08, .02, .02, glow(0x39FF88, 2), .55, -.55, .03, tv);                     // power light
      hideAt(r.id+'-tv', tv, .72, .36, .032, { note:.16 });
    } else {
      const vipArt = { vip2:1, vip3:3, vip4:4, vip5:0 }[r.id];
      const pic = r.y <= 0   // the back wall is a window: hang it on the right wall instead
        ? picture(art(vipArt), 1.3, .8, g.position.x + sx/2 - .2, 1.85, g.position.z, -Math.PI/2)
        : picture(art(vipArt), 1.3, .8, g.position.x + .4, 1.85, g.position.z - sz/2 + .2, 0);
      hideAt(r.id+'-art', pic, .45, -.2, .03, { note:.16 });
    }
  },
  dining(g, sx, sz, r){
    zoneFloor(g, sx, sz, 0xFFC857, .15);
    lowWalls(g, sx, sz, frostedGlass(0xFFE4BF), WALL_H, r.door, 2.2, glow(0xFFC857,3));
    box(.06,.06,sz-.3, glow(0xFFC857,3), sx/2, WALL_H+.02, 0, g); box(sx-.3,.06,.06, glow(0xFFC857,3), 0, WALL_H+.02, sz/2, g);
    // buffet counter along the back wall
    box(sx*.75, .9, .8, mat(0xF4EBD9), 0, .45, -sz/2+.7, g);
    for(let i=0;i<5;i++){ const d=new THREE.Mesh(new THREE.SphereGeometry(.28,12,8,0,Math.PI*2,0,Math.PI/2), mat(0xC9C2B0,{metalness:.8,roughness:.25})); d.position.set(-sx*.3+i*sx*.15,.9,-sz/2+.7); g.add(d); }
    const padL = r.door==='x-' ? 2 : 0;   // keep the way in from a left-side door clear of tables
    const nx = Math.max(1, Math.floor((sx-padL)/3.4)), nz = Math.max(1, Math.floor(sz/3.4));
    for(let a=0;a<nx;a++) for(let b=0;b<nz;b++){
      const t=new THREE.Group(); t.position.set(-sx/2 + padL + (sx-padL)/nx*(a+.5), 0, -sz/2 + 1.3 + (sz-1.3)/nz*(b+.5)); g.add(t);
      cyl(1,1,.08,mat(0xF4EBD9),0,.95,0,t); cyl(.08,.08,.9,mat(0x444444,{metalness:.7}),0,.45,0,t,8);
      const tx = g.position.x + t.position.x, tz = g.position.z + t.position.z;
      const tn = a*nz + b + 1; hideAt('buffet-table'+tn, t, -.3, .995, .32); hideAt('buffet-chair'+tn, t, tn%2 ? -1.4 : 1.4, .595, 0);
      for(let k=0;k<6;k++){ const an=k/6*Math.PI*2; box(.42,.08,.42,mat(0xFF3B4E),Math.cos(an)*1.4,.55,Math.sin(an)*1.4,t);
        put('plate', tx+Math.cos(an)*.7, .99, tz+Math.sin(an)*.7);                                            // dinner plate
        put('plate', tx+Math.cos(an)*.7, 1.008, tz+Math.sin(an)*.7, 0, .6);                                    // side plate on top
        put('wine', tx+Math.cos(an+.33)*.66, .99, tz+Math.sin(an+.33)*.66);                                    // a glass for every seat
        if(k%2===0) put('wineFill', tx+Math.cos(an+.33)*.66, .99, tz+Math.sin(an+.33)*.66); }
      cyl(.05,.05,.35,glow(0xFFC857,3),0,1.17,0,t,8);
      vaseAt(tx+.28, .99, tz-.1, .9);
    }
    // buffet: plate stacks at one end, glasses at the other
    hideAt('buffet-counter', g, -sx*.225, .905, -sz/2+.95);
    for(let k=0;k<8;k++) put('plate', g.position.x - sx*.36, .9 + k*.018, g.position.z - sz/2 + .7);
    for(let a=0;a<5;a++) put('wine', g.position.x + sx*.18 + a*.11, .9, g.position.z - sz/2 + 1.02);
    const wreath = picture(art(2), 1, 1, g.position.x, 1.85, g.position.z - sz/2 + .2, 0, 0x5A3A22);           // wreath on the window above the buffet
    hideAt('buffet-wreath', wreath, .36, -.34, .03, { note:.15 });
    const cal = calendarAt(g.position.x + sx*.3, 1.6, g.position.z + sz/2 - .2, Math.PI);   // front wall (the outer wall is a window)
    hideAt('buffet-calendar', cal, .1, -.17, .03, { note:.12 });
    const dArt1 = picture(art(1), 1.2, .8, g.position.x - sx*.3, 1.75, g.position.z + sz/2 - .2, Math.PI, 0x5A3A22);   // front wall (the back wall is a window)
    hideAt('buffet-art1', dArt1, -.4, -.18, .03, { note:.15 });
    const dArt2 = picture(art(5), 1.2, .9, g.position.x + sx*.05, 1.75, g.position.z + sz/2 - .2, Math.PI, 0x5A3A22);   // front wall too
    hideAt('buffet-art2', dArt2, .4, -.22, .03, { note:.15 });
    const l=new THREE.PointLight(0xFFD9A0, 18, 14); l.position.set(0,3,0); g.add(l); decorLights.push(l);
  },
  bar(g, sx, sz, r){
    lowWalls(g, sx, sz, frostedGlass(0xFFE9A8), WALL_H, r.door || 'z+', 1.8, glow(0xFFC857,3));
    const cz = Math.min(.3, -sz/2 + 1.7);     // counter near the back wall, so the room in front stays open
    zoneFloor(g, sx, sz, 0xFFC857, .12);
    // counter runs along the long side, facing into the room (+z)
    box(sx*.85, 1.1, 1.1, mat(0x5A3A22), 0, .55, cz, g);
    box(sx*.85+.2, .1, 1.3, mat(0x1a1a1a,{metalness:.6,roughness:.3}), 0, 1.15, cz, g);
    box(sx*.85, .06, .06, glow(0xFFC857, 4), 0, .9, cz+.58, g);
    box(sx*.85, 2, .35, mat(0x3A2616), 0, 1.3, -sz/2+.3, g);
    const cols=[0x2E9E5B,0xB7432F,0xE8B04B,0x4A7BD8,0xC9C2B0]; const n=Math.floor(sx*.85/.42);
    const bw = 2.45, bh = .71;   // the neon board in the middle of the bottles: none behind it
    for(let i=0;i<n;i++){ if(Math.abs(-sx*.85/2+.25+i*.42) < bw/2 + .16) continue; const c=rand(cols); cyl(.11,.13,.5,new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:.6,transparent:true,opacity:.85}), -sx*.85/2+.25+i*.42, 1.9, -sz/2+.5, g, 10); }
    // the bar's neon name board, mounted on the shelf between the bottles: glowing tubes on a dark board (redrawn once the web font is in)
    { const by = 1.9, bz = -sz/2 + .5;
      box(bw, bh, .06, mat(0x0B0710, { roughness:.4 }), 0, by, bz, g);
      const tube = (x, txt, px, y, col, font) => { x.font = font(px); while(px > 20 && x.measureText(txt).width > 1120) x.font = font(px -= 4);
        x.lineJoin = 'round'; x.fillStyle = col; x.shadowColor = col; for(const b of [60, 34, 14]){ x.shadowBlur = b; x.fillText(txt, 640, y); }   // glow
        x.shadowBlur = 0; x.lineWidth = 7; x.strokeStyle = col; x.strokeText(txt, 640, y); x.fillStyle = '#FFF6E6'; x.fillText(txt, 640, y); };   // bright core, coloured edge
      const draw = (x, W, H) => { x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
        for(const [c, w, b] of [['#FF2E88', 9, 36], ['#FFD3E6', 3, 0]]){ x.strokeStyle = x.shadowColor = c; x.shadowBlur = b; x.lineWidth = w; x.beginPath(); x.roundRect(30, 30, W-60, H-60, 46); x.stroke(); }
        tube(x, 'වෙල් ෆැන්ටා', 170, 150, '#FF8A1E', p => `700 ${p}px 'Noto Sans Sinhala', 'Nirmala UI', 'Iskoola Pota', 'Sinhala Sangam MN', sans-serif`);
        tube(x, 'by Sihina Villa', 84, 288, '#22D3EE', p => `italic 400 ${p}px 'Instrument Serif', Georgia, serif`); };
      const t = canvasTex(1280, 372, draw), s = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map:t, transparent:true, toneMapped:false }));
      s.position.set(0, by, bz + .045); g.add(s);
      document.fonts?.load("italic 84px 'Instrument Serif'").then(()=>{ draw(t.image.getContext('2d'), 1280, 372); t.needsUpdate = true; }).catch(()=>{}); }
    const ns=Math.floor(sx*.85/1.2); for(let i=0;i<ns;i++){ const s=new THREE.Group(); s.position.set(-sx*.85/2+.6+i*1.2,0,cz+1.2); g.add(s); hideAt('bar-stool'+(i+1), s, 0, .855, 0); cyl(.3,.3,.1,mat(0xFF3B4E),0,.8,0,s); cyl(.05,.05,.8,mat(0x888888,{metalness:.8}),0,.4,0,s,8); }
    // drinks on the counter: beers + cocktails along the front edge, a vase in the middle
    for(let i=0;i<10;i++){ const x = -sx*.85/2 + .35 + i*(sx*.85-.7)/9;
      if(i%3===2){ putL(g,'wine', x, 1.2, cz+.42); putL(g,'wineFill', x, 1.2, cz+.42); }
      else { putL(g,'tumbler', x, 1.2, cz+.42); if(i%2===0) putL(g,'beer', x, 1.2, cz+.42); } }
    vaseAt(g.position.x, 1.2, g.position.z + cz - .1, .9);
    // the bar's laptop (playlist + tab), screen to the barman: a note on the back of the lid, facing the room
    hideAt('bar-laptop', laptopAt(g, 1.0, 1.2, cz-.05, Math.PI), .11, .12, -.014, { note:.1, ry:Math.PI });
    const bArt = picture(art(0), 1.3, .9, g.position.x + sx*.2, 1.75, g.position.z + sz/2 - .2, Math.PI, 0x111111);   // front wall (the outer wall is a window)
    hideAt('bar-art', bArt, .42, -.2, .03, { note:.15 });
    hideAt('bar-counter', g, -.95, 1.205, cz-.05);
    // high tables in front of the counter
    if(sz > 6) [[-1.3,.4],[-1.3,2.6],[.9,1.5]].forEach(([x,z],ti)=>{ hideAt('bar-table'+(ti+1), g, x+.05, 1.08, z-.2);cyl(.42,.42,.05, mat(0x1a1a1a,{metalness:.6,roughness:.3}), x, 1.05, z, g, 20); cyl(.05,.05,1.05, mat(0x888888,{metalness:.8}), x, .52, z, g, 8); cyl(.25,.25,.03, mat(0x333333), x, .015, z, g, 16);
      putL(g,'tumbler', x-.12, 1.075, z); putL(g,'beer', x-.12, 1.075, z); putL(g,'wine', x+.15, 1.075, z+.1); putL(g,'wineFill', x+.15, 1.075, z+.1); });
    const l=new THREE.PointLight(0xFFC857, 20, 12); l.position.set(0,2.6,cz+.7); g.add(l); decorLights.push(l);
  },
  sitting(g, sx, sz){
    zoneFloor(g, sx, sz, 0x22D3EE, .1);
    const n = Math.max(2, Math.floor(sx/4.2));
    for(let i=0;i<n;i++){
      const px = -sx/2 + sx/n*(i+.5);
      [-1,1].forEach(side=>{
        const zz = side*sz*.27;
        box(2.6,.45,.9, mat(i%2?0x0E7490:0x155E75), px, .23, zz+side*.55, g);
        box(2.6,.6,.2, mat(0x0B4F63), px, .55, zz+side*.95, g);
        cyl(.5,.5,.32, mat(0x111111,{metalness:.5}), px, .16, zz-side*.35, g);
        if((i === 0) === (side < 0)) cyl(.05,.05,.25, glow(0x22D3EE,3), px, .45, zz-side*.35, g, 8);   // not on the puzzle and newspaper tables
        rug(g, 3.2, 2.3, px, zz);
        const sn = i*2 + (side>0 ? 2 : 1); if(sn === 1 || sn === 4)   // two of the coffee tables have a laptop (screen to the sofa, a note on the back of the lid)
          hideAt('sitting-laptop'+(sn === 1 ? 1 : 2), laptopAt(g, px+.05, .32, zz-side*.15, side > 0 ? 0 : Math.PI), -.11, .12, -.014, { note:.1, ry:Math.PI });
        hideAt('sitting-sofa'+sn, g, px+.8, .465, zz+side*.5);
        if(sn === 2 || sn === 3){ hideAt(sn === 2 ? 'table-puzzle' : 'table-paper', g, px, .325, zz-side*.35, { ry:side > 0 ? Math.PI : 0 }); return; }   // nothing else on these two tables (buildPuzzles)
        putL(g,'tumbler', px-.28, .32, zz-side*.25); putL(g,'beer', px-.28, .32, zz-side*.25);
        putL(g,'wine', px+.26, .32, zz-side*.45); putL(g,'wineFill', px+.26, .32, zz-side*.45);
        putL(g,'plate', px+.05, .32, zz-side*.62, 0, .8);
        if((i+side)%2===0) vaseAt(g.position.x+px-.2, .32, g.position.z+zz-side*.55, .75, 0x22D3EE);
      });
    }
    const l=new THREE.PointLight(0xFFB46B, 16, 16); l.position.set(0,3,0); g.add(l); decorLights.push(l);   // warm, cosy
  },
  dance(g, sx, sz){
    const nx=Math.floor(sx/1.2), nz=Math.floor(sz/1.2);
    for(let x=0;x<nx;x++) for(let z=0;z<nz;z++){
      const t=new THREE.Mesh(tileGeo, rand(tileMats));   // shared materials: 10 instead of ~200
      t.position.set(-sx/2+(x+.5)*sx/nx,.03,-sz/2+(z+.5)*sz/nz); t.receiveShadow=true; g.add(t); tiles.push(t);
    }
    // mirror ball
    const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(.6,1), new THREE.MeshStandardMaterial({color:0xdddddd, metalness:.6, roughness:.2, flatShading:true, emissive:0x8877aa, emissiveIntensity:.6}));
    ball.position.y=3.4; g.add(ball); spinners.push(ball);
    box(.03,1,.03, mat(0x999999), 0, 4.2, 0, g);
    // club rig: 4 ceiling lamps sweep coloured beams + light pools over the floor (cheap fakes;
    // on High two of them also get a real spotlight)
    const poolGeo = new THREE.CircleGeometry(1.2, 32); poolGeo.rotateX(-Math.PI/2);
    const coneGeo = new THREE.ConeGeometry(1.2, 1, 24, 1, true); coneGeo.translate(0, -.5, 0);   // apex at the lamp, length 1 (scaled)
    [[0xFF2E88,-1,-1],[0x22D3EE,1,-1],[0x39FF88,-1,1],[0xFFC857,1,1]].forEach(([c,hx,hz],i)=>{
      const add = op => new THREE.MeshBasicMaterial({ color:c, transparent:true, opacity:op, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false, side:THREE.DoubleSide });
      const pool = new THREE.Mesh(poolGeo, add(.4)); pool.position.y = .08; g.add(pool);
      const cone = new THREE.Mesh(coneGeo, add(.07)); cone.position.set(hx*sx*.38, 5.4, hz*sz*.4); g.add(cone);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.18,.24,.35,12), glow(c,3)); lamp.position.copy(cone.position); g.add(lamp);
      if(i < 2){ const sp = new THREE.SpotLight(c, 90, 16, .36, .5, 1.6); sp.position.copy(cone.position); sp.target = pool; g.add(sp); decorLights.push(sp); }
      clubLights.push({ pool, cone, i, sx, sz });
    });
    // mirror-ball sparkles: little white dots sliding round the floor
    { const n = 160, r = Math.min(sx, sz)*.48, p = new Float32Array(n*3);
      for(let i=0;i<n;i++){ const a = Math.random()*Math.PI*2, d = Math.sqrt(Math.random())*r; p[i*3] = Math.cos(a)*d; p[i*3+1] = .1; p[i*3+2] = Math.sin(a)*d; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      sparkles = new THREE.Points(geo, new THREE.PointsMaterial({ color:0xffffff, size:.1, transparent:true, opacity:.8, blending:THREE.AdditiveBlending, depthWrite:false }));
      g.add(sparkles); }
  },
  dj(g, sx, sz){
    box(sx, .5, sz, mat(0x141018), 0, .25, 0, g);
    box(sx*.7, 1.1, .9, mat(0x0d0d10), 0, 1.05, 0, g);
    djFront = box(sx*.7, .9, .05, glow(0x22D3EE,.7), 0, 1.0, -.46, g);       // faces the dance floor (-z side)
    hideAt('dj-laptop', laptopAt(g, 1.13, 1.6, .12), .11, .12, -.014, { note:.1, ry:Math.PI });   // DJ's laptop, beside the decks so it doesn't hide his face: the note is on the lid, facing the dance floor
    [-.6,.6].forEach(x=>decks.push(cyl(.33,.33,.06,mat(0x222222,{metalness:.5}),x,1.64,0,g)));
    [-sx/2-.5, sx/2+.5].forEach(x=>{ box(1,2.2,.9,mat(0x111111),x,1.1,0,g); const c=cyl(.34,.34,.05,glow(0xFF2E88,1),x,1.0,-.47,g); c.rotation.x=Math.PI/2; speakers.push(c); const t=cyl(.18,.18,.05,glow(0xFF2E88,1),x,1.7,-.47,g); t.rotation.x=Math.PI/2; speakers.push(t); });
    [0xFF2E88,0x22D3EE,0xA855F7,0x39FF88].forEach((c,i)=>{
      const cone=new THREE.Mesh(new THREE.ConeGeometry(1.6,10,24,1,true), new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.12,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
      cone.geometry.translate(0,-5,0); const p=new THREE.Group(); p.position.set(-1.5+i,5.5,-.5); p.rotation.x=-.5; p.add(cone); g.add(p); beams.push(p);
    });
    // the LED board on the wall behind him: DJ CHANA in dots, the colour runs with the lights (animate)
    const led = new THREE.Group(); led.position.set(0, 3.2, sz/2 - .3); led.rotation.y = Math.PI; g.add(led);
    box(3.7, 1.15, .08, mat(0x08080A), 0, 0, 0, led);
    djLed = new THREE.Mesh(new THREE.PlaneGeometry(3.56, 1.0), new THREE.MeshBasicMaterial({ toneMapped:false, map:canvasTex(1068, 300, djLedDraw = (x,w,h,dg)=>{
      x.fillStyle = '#000'; x.fillRect(0,0,w,h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "900 190px 'Arial Black', system-ui, sans-serif"; x.fillText(dg == null ? 'DJ CHANA' : 'CHANA ' + dg, w/2, h/2 + 6, w - 70);
      const px = x.getImageData(0,0,w,h).data, S = 10; x.fillStyle = '#000'; x.fillRect(0,0,w,h);
      for(let b=S/2;b<h;b+=S) for(let a=S/2;a<w;a+=S){ x.fillStyle = px[(Math.floor(b)*w + Math.floor(a))*4] > 110 ? '#fff' : '#1c1c1c'; x.beginPath(); x.arc(a, b, S*.42, 0, 7); x.fill(); }
    }) }));
    djLed.position.z = .045; led.add(djLed);
    djLight = new THREE.PointLight(0xFF2E88, 30, 18); djLight.position.set(0,3,-3); g.add(djLight);
  },
  resting(g, sx, sz){
    zoneFloor(g, sx, sz, 0x39FF88, .1);
    const cols=[0xFFC857,0xFF3B4E,0x22D3EE,0xA855F7,0x39FF88];
    for(let i=0;i<8;i++){ const b=new THREE.Mesh(new THREE.SphereGeometry(.55,16,12), mat(cols[i%5])); b.scale.y=.6; b.position.set(-sx/2+1+(i%4)*(sx-2)/3, .33, i<4?-sz*.2:sz*.2); b.castShadow=true; g.add(b); hideAt('resting-beanbag'+(i+1), g, b.position.x, .665, b.position.z); }
    [[-sx/2+.6,sz/2-.6],[sx/2-.6,sz/2-.6]].forEach(   // back corners: the front ones would block the way to the washrooms
      ([x,z])=>{ cyl(.3,.25,.6,mat(0x6B4226),x,.3,z,g,10); const pl=new THREE.Mesh(new THREE.SphereGeometry(.6,10,8),mat(0x2E9E5B)); pl.position.set(x,1.1,z); g.add(pl); });
    const zz=document.createElement('div'); zz.className='zlabel'; zz.textContent='💤 shhh'; const o=new CSS2DObject(zz); o.position.set(0,1.6,0); g.add(o);
    rug(g, sx*.72, sz*.28, 0, 0);
  },
  wash(g, sx, sz, r){
    lowWalls(g, sx, sz, wallM, 2.2, 'z-');
    box(sx-.3, .06, .06, glow(r.tint,3), 0, 2.22, sz/2, g);
    // tiled floor, two toilets in stalls at the back, two sinks with mirrors by the door (door = -z side)
    const tiles = canvasTex(128, 128, (x,w,h)=>{ x.fillStyle='#E8EEF3'; x.fillRect(0,0,w,h); x.strokeStyle='#B8C4CE'; x.lineWidth=3; for(let i=0;i<=4;i++){ x.beginPath(); x.moveTo(i*w/4,0); x.lineTo(i*w/4,h); x.moveTo(0,i*h/4); x.lineTo(w,i*h/4); x.stroke(); } });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(sx/1.2, sz/1.2);
    box(sx-.15, .012, sz-.15, new THREE.MeshStandardMaterial({ map:tiles, roughness:.35 }), 0, .02, 0, g);
    const white = mat(0xF4F6F8, { roughness:.2 }), chrome = mat(0xDDE3EA, { metalness:.9, roughness:.15 });
    const stallM = mat(r.tint, { emissive:r.tint, emissiveIntensity:.12, roughness:.5 });
    [-1,1].forEach(s=>{
      const tx = s*(sx/2-.55), tz = sz/2-.55;
      cyl(.15,.19,.38, white, tx, .19, tz, g, 16);                                                  // toilet base
      const bowl = cyl(.23,.18,.1, white, tx, .42, tz-.06, g, 20); bowl.scale.z = 1.3;              // bowl
      const seat = new THREE.Mesh(new THREE.TorusGeometry(.18,.035,8,22), white); seat.rotation.x = Math.PI/2; seat.scale.y = 1.3; seat.position.set(tx,.48,tz-.06); g.add(seat);
      box(.46,.42,.18, white, tx, .72, tz+.27, g); box(.5,.04,.21, white, tx, .95, tz+.27, g);     // cistern + lid
      cyl(.02,.02,.03, chrome, tx+.15, .97, tz+.27, g, 8);                                         // flush button
      hideAt(r.id+'-toilet'+(s<0?1:2), g, tx-.08, .975, tz+.27);
      const roll = cyl(.055,.055,.1, white, s*(sx/2-.22), .75, tz-.3, g, 12); roll.rotation.z = Math.PI/2;   // toilet roll
      box(.05, 1.7, 1.25, stallM, s*(sx/2-1.1), 1.0, sz/2-.65, g);                                  // stall wall
      // sink: vanity, basin, tap, soap, mirror, little light
      const wx = s*(sx/2-.42), wz = -sz/2+.95;
      box(.5,.82,.62, mat(0x3A3A44, { roughness:.5 }), wx, .41, wz, g);
      cyl(.17,.12,.08, white, wx, .86, wz, g, 18);
      cyl(.015,.015,.16, chrome, wx+s*.2, .96, wz, g, 8); box(.13,.025,.025, chrome, wx+s*.14, 1.03, wz, g);
      cyl(.03,.035,.1, mat(0xFF8FB1), wx+s*.18, .87, wz+.2, g, 10);
      hideAt(r.id+'-sink'+(s<0?1:2), g, wx-s*.05, .825, wz-.22);
      box(.03,.7,.55, mat(0xBFD9E8, { metalness:1, roughness:.05, emissive:0x223344, emissiveIntensity:.5 }), s*(sx/2-.18), 1.55, wz, g);
      hideAt(r.id+'-mirror'+(s<0?1:2), g, s*(sx/2-.2), 1.72, wz+.13, { note:.12, ry:-s*Math.PI/2 });   // note stuck on the mirror
      box(.04,.05,.5, glow(0xFFF3D6,2.5), s*(sx/2-.19), 1.98, wz, g);
    });
    {   // double door, folded open flat on the outside wall; six funny signs on the outer wall beside it, and this room's two
        // quiz notes (one per round) under them instead of on the mirrors inside
      const men = r.id === 'washM', sd = men ? -1 : 1, doorM = men ? mat(0x2B4C86, { emissive:0x14264A, emissiveIntensity:.8, roughness:.5 }) : mat(0xC2417F, { emissive:0x5A1638, emissiveIntensity:.8, roughness:.5 });
      [-1,1].forEach(s=>{ const x = s*1.22, z = -sz/2 - .11; box(.78, 2.05, .05, doorM, x, 1.03, z, g); box(.03, .34, .05, chrome, s*1.55, 1.02, z-.05, g); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .65), new THREE.MeshBasicMaterial({ map:men ? toiletRules() : ladiesSigns(), transparent:true, color:0xE4E4E4 })), wx = sd*FLOOR_W/2, ry = -sd*Math.PI/2;
      m.position.set(wx - sd*.165, 1.75, planZ(522)); m.rotation.y = ry; scene.add(m);
      [1, 2].forEach(i=>hideAt(r.id+'-mirror'+i, scene, wx - sd*.17, 1.25, planZ(522) + (i === 1 ? .13 : -.13), { note:.14, ry })); }
    const d=document.createElement('div'); d.className='zlabel'; d.style.borderColor='#'+r.tint.toString(16).padStart(6,'0'); d.textContent = r.tint===0x2E7BFF ? '🚹' : '🚺';
    const o=new CSS2DObject(d); o.position.set(0,2.8,sz/2); g.add(o);
  }
};

const tiles = [], speakers = [], beams = [], decks = [], spinners = [], clubLights = [];
let sparkles = null;
const tileColors = [0xFF2E88,0x22D3EE,0xA855F7,0x39FF88,0xFFC857];
const tileGeo = new THREE.BoxGeometry(1.12,.05,1.12), tileMats = [];
tileColors.forEach(c=>{ for(let k=0;k<2;k++) tileMats.push(new THREE.MeshStandardMaterial({color:0x111111, emissive:c, emissiveIntensity:.3})); });
let djLed, djLedDraw, djShown = null;
// golden note 2: the board shows the second digit of your code ("CHANA 7")
function djDigit(){ const g = Quiz && Quiz.golden().find(g=>g.digits && Quiz.goldLeft(g)), d = g ? g.digits[1] : null; if(!djLed || d === djShown) return; djShown = d;
  const c = djLed.material.map.image; djLedDraw(c.getContext('2d'), c.width, c.height, d); djLed.material.map.needsUpdate = true; }
let djFront, djLight;
decorLights.push(entLight);
// the "no ..." signs: a small sticker on the glass of the left door leaf (seen from the lift), readable from both sides
{ const m = new THREE.MeshBasicMaterial({ map:banSigns(), transparent:true, color:0xE4E4E4 });
  [0, 1].forEach(i=>{ const p = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .195), m); p.position.set(-.8, 2.05, i ? -.026 : .026); p.rotation.y = i*Math.PI; doorLeaf.add(p); }); }
// a small "IT BLAST" name board on the other door leaf (the right one seen from the lift), at the same height as the
// signs: dark plate, gold rim, the name in the neon red of the page
{ const { leaf, s } = entLeaves.find(l=>l.s === -1);
  const tex = canvasTex(768, 256, (x, w, h)=>{
    x.fillStyle = '#0B0710'; x.beginPath(); x.roundRect(6, 6, w-12, h-12, 26); x.fill();
    x.strokeStyle = '#FFC857'; x.lineWidth = 8; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 104px Unbounded, "Arial Black", system-ui, sans-serif'; x.shadowColor = '#FF3B4E'; x.shadowBlur = 22; x.fillStyle = '#FF3B4E';
    x.fillText('IT BLAST', w/2, h*.43); x.shadowBlur = 0; x.fillStyle = '#FFE3E6'; x.fillText('IT BLAST', w/2, h*.43 - 1);
    x.font = '600 30px Geist, system-ui, sans-serif'; x.fillStyle = '#FFC857'; x.fillText('YEAR-END PARTY 2026', w/2, h*.78);
  });
  const m = new THREE.MeshBasicMaterial({ map:tex, transparent:true, color:0xE8E0D6 });
  [1, -1].forEach(f=>{ const p = new THREE.Mesh(new THREE.PlaneGeometry(.66, .22), m); p.position.set(-s*.8, 2.0, f*.03); if(f < 0) p.rotation.y = Math.PI; leaf.add(p); }); }

const SHORT = { vip1:'VIP 1', vip2:'VIP 2', vip3:'VIP 3', vip4:'VIP 4', vip5:'VIP 5', dining:'BUFFET', sitting:'SITTING', dance:'DANCE', resting:'RESTING', washM:'WC', washF:'WC' };
PLAN.forEach(r=>{
  const { c, sx, sz } = zoneBox(r);
  const g = new THREE.Group(); g.position.copy(c); scene.add(g); groups[r.id] = g;
  curSkip = skipSides(r); curDoorOff = doorOff(r); builders[r.type](g, sx, sz, r); curSkip = new Set(); curDoorOff = 0;
  g.traverse(m=>{ m.userData.room = r.id; });          // labels ignore their own room's walls when checking occlusion
  // closed rooms: label floats just above the walls like a sign, so it can be seen from outside
  const o=new CSS2DObject(mkLabel(r.label, SHORT[r.id])); o.position.set(0, r.door ? WALL_H+.55 : r.type==='wash'?3.4:(r.type==='dj'?4.6:2.6), 0); g.add(o);
});
const bar = groups.bar, dj = groups.dj, dance = groups.dance, dining = groups.dining;

/* ---- CHRISTMAS TREE ---- */
const tree = new THREE.Group(); tree.position.copy(toW(TREE_AT.x, TREE_AT.y)); scene.add(tree);
cyl(.25,.3,.8,mat(0x5A3A22),0,.4,0,tree,10);
const treeM = mat(0x1F6B45);
[[2,2.2,1.6],[1.6,1.9,2.9],[1.1,1.5,4.0]].forEach(([r,h,y])=>{ const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,20),treeM); c.position.y=y; c.castShadow=true; tree.add(c); });
const star = new THREE.Mesh(new THREE.OctahedronGeometry(.32), glow(0xFFC857,4)); star.position.y=5.15; tree.add(star);
const bulbs = [];
for(let i=0;i<46;i++){ const y=1+Math.random()*3.6; const r=(1-(y-1)/4.2)*1.9+.05; const a=Math.random()*Math.PI*2; const c=rand([0xFF3B4E,0xFFC857,0x22D3EE,0xFF2E88]); const b=new THREE.Mesh(new THREE.SphereGeometry(.08,8,8),glow(c,3)); b.position.set(Math.cos(a)*r,y,Math.sin(a)*r); tree.add(b); bulbs.push(b); }
const treeLight = new THREE.PointLight(0xFFC857, 14, 10); treeLight.position.set(0,3,1.5); tree.add(treeLight);
for(let i=0;i<5;i++){ const c=rand([0xFF3B4E,0x2E7BFF,0x39FF88,0xFFC857]); const gb=box(.6+Math.random()*.3,.5,.6,mat(c),Math.cos(i)*2.3,.25,Math.sin(i)*2.3,tree); gb.rotation.y=Math.random(); }
/* ---- partition wall between main hall and resting / washrooms ---- */
{ const z = toW(0, PARTITION_Y).z; let x0 = 0;
  [...PARTITION_GAPS, [PW,PW]].forEach(([a,b])=>{ const w=(a-x0)*K; if(w>0) box(w, WALL_H, .25, wallM, toW(x0+(a-x0)/2,0).x, WALL_H/2, z); x0=b; });
  box(FLOOR_W-.4, .06, .06, glow(0x39FF88,3), 0, WALL_H+.02, z);
}
/* ---- guest routes: moving gold chevrons on the floor (TAKEN OUT on 17 Dec, not wanted: ROUTES_ON = false; true brings them back) ---- */
const ROUTES_ON = false;
const chevrons = [];
{ const shape = new THREE.Shape(); shape.moveTo(0,.35); shape.lineTo(.32,-.05); shape.lineTo(.16,-.05); shape.lineTo(0,.15); shape.lineTo(-.16,-.05); shape.lineTo(-.32,-.05); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI/2);
  const m = new THREE.MeshBasicMaterial({color:0xFFC857, transparent:true, opacity:.9, side:THREE.DoubleSide});
  if(ROUTES_ON) ROUTES.forEach(([[ax,ay],[bx,by]])=>{
    const a=toW(ax,ay), b=toW(bx,by), len=a.distanceTo(b), n=Math.max(3, Math.round(len/1.2));
    const ang = Math.atan2(b.x-a.x, b.z-a.z);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(.06, len), new THREE.MeshBasicMaterial({color:0xFFC857, transparent:true, opacity:.35}));
    line.rotation.order='YXZ'; line.rotation.y=ang; line.rotation.x=-Math.PI/2; line.position.set((a.x+b.x)/2,.05,(a.z+b.z)/2); scene.add(line);
    for(let i=0;i<n;i++){ const c=new THREE.Mesh(geo,m.clone()); c.rotation.y = ang + Math.PI; c.position.y=.06; scene.add(c); chevrons.push({c,a,b,off:i/n}); }
  });
}
{ const o=new CSS2DObject(mkLabel('XMAS TREE','🎄 TREE')); o.position.set(0,5.75,0); tree.add(o); }

/* ---- hall decor: pictures + calendars on the walls, potted plants, balloon bunches ---- */
{
  const IN = .17, right = FLOOR_W/2 - IN;
  const wx = px => toW(px, 0).x, wz = py => toW(0, py).z, partZ = toW(0, PARTITION_Y).z;
  // the back and left walls are all rooms and the right wall is a window now: the hall pictures hang on the partition
  // (the hall side faces -z, the resting side faces +z, between the door gaps), two of them either side of the DJ
  hideAt('hall-art1', picture(art(4), 1.3, .95, wx(452), 1.7, partZ - .14, Math.PI, 0x111111), .45, -.28, .03, { note:.15 });
  hideAt('hall-art2', picture(art(0), 1.2, .9, wx(338), 1.7, partZ - .14, Math.PI, 0x111111), -.4, -.26, .03, { note:.15 });
  hideAt('hall-art3', picture(art(5), 1.2, .9, wx(217), 1.7, partZ - .14, Math.PI, 0xC9A227), .42, -.26, .03, { note:.15 });
  hideAt('hall-calendar', calendarAt(wx(312), 1.6, partZ - .14, Math.PI), .1, -.17, .03, { note:.12 });
  hideAt('resting-art1', picture(art(3), 1.3, .95, wx(217), 1.7, partZ + .14, 0, 0xFFFFFF), -.45, -.28, .03, { note:.15 });
  hideAt('resting-calendar', calendarAt(wx(340), 1.6, partZ + .14, 0), .1, -.17, .03, { note:.12 });
  // resting area: two more on the front (outer) wall
  const front = FLOOR_D/2 - IN;
  hideAt('resting-art2', picture(art(1), 1.2, .85, wx(150), 1.7, front, Math.PI, 0xFFFFFF), .4, -.24, .03, { note:.15 });
  hideAt('resting-art3', picture(art(2), .9, .9, wx(320), 1.7, front, Math.PI, 0x5A3A22), -.3, -.3, .03, { note:.15 });
  RIVER.mesh = picture(RIVER.tex, .9, 1.041, wx(196), 1.65, front, Math.PI).children[1];   // the river painting, between them
  // plants (solid: you walk round them)
  [[105,102],[461,490]].forEach(([x,y])=>plantAt(x, y, .9));
  // balloon bunches
  balloonsAt(150, 175); balloonsAt(300, 160, [0xFF2E88,0xFFC857,0x22D3EE,0xFFFFFF]); balloonsAt(235, 590, [0xA855F7,0xFFC857,0x39FF88]); balloonsAt(25, 488);
}
flushInstances();

/* ---- SNOW (falls on the GPU: no per-frame JavaScript loop) ---- */
const SNOW = 900, snowPos = new Float32Array(SNOW*3), snowSpd = new Float32Array(SNOW);
for(let i=0;i<SNOW;i++){ snowPos[i*3]=(Math.random()-.5)*FLOOR_W; snowPos[i*3+1]=Math.random()*14; snowPos[i*3+2]=(Math.random()-.5)*FLOOR_D; snowSpd[i]=.6+(i%5)*.15; }
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos,3));
snowGeo.setAttribute('speed', new THREE.BufferAttribute(snowSpd,1));
const snowMat = new THREE.ShaderMaterial({
  uniforms:{ t:{value:0}, scale:{value:400} },
  vertexShader:`attribute float speed; uniform float t; uniform float scale;
    void main(){ vec3 p = position; p.y = mod(p.y - t*speed, 14.0); p.x += sin(t + position.z*3.0)*.15;
      vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = .08*scale/-mv.z; }`,
  fragmentShader:`void main(){ vec2 c = gl_PointCoord-.5; if(dot(c,c)>.25) discard; gl_FragColor = vec4(1.0,1.0,1.0,.8); }`,
  transparent:true, depthWrite:false
});
const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false;
scene.add(snow);


/* ---- camera fly-to ---- */
const VIEWS = { overview:{ pos:[0,50,34], target:[0,0,3] } };
function viewFor(g, dist=9, h=6){ const p=g.position; return { pos:[p.x, h, p.z+dist], target:[p.x, 1, p.z] }; }
const LABELS = {};
PLAN.forEach(r=>{ LABELS[r.id]=r.label; const { c, sx, sz } = zoneBox(r); const big=Math.max(sx,sz);
  VIEWS[r.id] = { pos:[c.x, big*0.9+4, c.z+big*0.75+4], target:[c.x, .5, c.z] }; });
VIEWS.bar = viewFor(groups.bar, 8, 5);
VIEWS.dj = viewFor(groups.dj, -8, 5);            // look from the dance floor side
VIEWS.dance = viewFor(groups.dance, 12, 9);
VIEWS.dining = { pos:[groups.dining.position.x-2, 15, groups.dining.position.z+9], target:[groups.dining.position.x, 0, groups.dining.position.z] };
VIEWS.sitting = { pos:[groups.sitting.position.x, 16, groups.sitting.position.z+16], target:[groups.sitting.position.x,0,groups.sitting.position.z] };
VIEWS.vip = { pos:[groups.vip4.position.x+9, 13, groups.vip4.position.z+6], target:[groups.vip4.position.x, 0, groups.vip4.position.z-1] };
VIEWS.resting = viewFor(groups.resting, 10, 7);
VIEWS.entrance = { pos:[ent.position.x+9.5, 6, ent.position.z+3.5], target:[ent.position.x, 1.5, ent.position.z] };
VIEWS.tree = { pos:[tree.position.x-9, 5, tree.position.z+4], target:[tree.position.x, 2.5, tree.position.z] };
Object.assign(LABELS, { overview:'Whole floor', entrance:'Entrance', tree:'Christmas tree', vip:'VIP rooms', dance:'Dance floor', dining:'Dinner / Buffet', sitting:'Sitting area', resting:'Resting area', bar:'Bar', dj:'DJ' });
const nice = t => t.split(/(\s+|\/)/).map(w=>/^(VIP|DJ)$/i.test(w)?w.toUpperCase():w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join('');
Object.keys(VIEWS).forEach(k=>{ VIEWS[k].label = nice(LABELS[k]||k); });

/* overview camera that fits the whole floor into the frame (portrait phones look more top-down) */
const _tmpCam = new THREE.PerspectiveCamera(45, 1, .1, 600), _corner = new THREE.Vector3();
function overviewView(){
  const W = host.clientWidth || 800, H = host.clientHeight || 600, aspect = W/H;
  const portrait = aspect < .9, polar = portrait ? .3 : .55;
  const target = new THREE.Vector3(0, 0, portrait ? 1 : 2.5);
  const dir = new THREE.Vector3(0, Math.cos(polar), Math.sin(polar));
  _tmpCam.aspect = aspect; _tmpCam.updateProjectionMatrix();
  // keep the floor clear of the status bar (top) and the zone buttons (bottom)
  const xm = 1 - 2*16/W, yTop = 1 - 2*64/H, yBot = -1 + 2*(W<700 ? 70 : 84)/H;
  const fits = dist => {
    _tmpCam.position.copy(target).addScaledVector(dir, dist); _tmpCam.lookAt(target); _tmpCam.updateMatrixWorld();
    for(const sx of [-1,1]) for(const sz of [-1,1]) for(const y of [0, WALL_H]){
      _corner.set(sx*FLOOR_W/2, y, sz*FLOOR_D/2).project(_tmpCam);
      if(Math.abs(_corner.x) > xm || _corner.y > yTop || _corner.y < yBot) return false;
    }
    return true;
  };
  let lo = 8, hi = 400; for(let i=0;i<24;i++){ const mid = (lo+hi)/2; if(fits(mid)) hi = mid; else lo = mid; }
  controls.maxDistance = Math.max(90, hi*1.25);
  return { pos: target.clone().addScaledVector(dir, hi).toArray(), target: target.toArray(), label:'Whole Floor' };
}
/* =====================================================================
   MODES
   intro = short automatic fly-through that ends at the entrance (once per visit)
   walk  = first-person, like a game. ↑/W ↓/S walk · ←/→ turn · A/D strafe · Shift run · mouse near an edge or drag to look
           click floor = walk there · click a room = go there. Walls block you. Phones: joystick + swipe.
   map   = bird's-eye view (MapControls) for the whole floor.
   ===================================================================== */
let mode = 'map';
let fly = null;                                  // camera tween (map mode)
let lastView = 'overview';
const EYE = 1.65, RADIUS = .35, WALK = 4.2, RUN = 8.5, TURN = 2.1;
const player = { pos:new THREE.Vector3(), yaw:-Math.PI/2, pitch:-.06 };
let walkTo = null;                               // {pos:Vector3, look:Vector3|null, t, from, yaw0, yaw1, teleport}
const ease = t => t<.5 ? 4*t**3 : 1-(-2*t+2)**3/2;

/* --- collisions: every solid box that touches the floor and is at least 0.8 tall --- */
let colliders = [];
const occluders = [];                            // meshes that hide labels behind them (walk mode)
function buildColliders(){
  scene.updateMatrixWorld(true);
  const b = new THREE.Box3(); colliders = [];
  scene.traverse(o=>{
    if(!o.isMesh || o.isInstancedMesh || o.geometry.type!=='BoxGeometry' || o.material.visible===false) return;   // instanced decor (glass frames) is not a wall
    b.setFromObject(o);
    if(b.min.y < .35 && (b.max.y-b.min.y) >= .8){ colliders.push({x0:b.min.x-RADIUS, x1:b.max.x+RADIUS, z0:b.min.z-RADIUS, z1:b.max.z+RADIUS}); occluders.push(o); }
  });
  occluders.push(...upperWalls);
  const tp = tree.position; colliders.push({x0:tp.x-1.9, x1:tp.x+1.9, z0:tp.z-1.9, z1:tp.z+1.9});
  colliders.push(...decorColliders);
}
const inLobby = (x,z) => x < -FLOOR_W/2 + 1 && x > ent.position.x - LOBBY.d + .15 + RADIUS && Math.abs(z - ent.position.z) < LOBBY.w/2 - RADIUS;   // out of the door, up to the lift
const blocked = (x,z) => (Math.abs(x) > FLOOR_W/2-RADIUS && !inLobby(x,z)) || Math.abs(z) > FLOOR_D/2-RADIUS || colliders.some(c=>x>c.x0 && x<c.x1 && z>c.z0 && z<c.z1);
function step(dx,dz){
  let moved = false;
  const no = (x, z) => blocked(x, z) || noGo(x, z) || doorBand(x, z);   // + the other gender's washroom (picked name)
  const stuck = no(player.pos.x, player.pos.z);   // already inside something (a glide landed there): let them walk out
  let hitNoGo = false;
  if(!stuck && doorBand(player.pos.x + dx, player.pos.z) && performance.now() > FP.next){ FP.next = performance.now() + 6000; toast('🔒 දොර lock. වම් පැත්තෙන් PIN එක දෙන්න'); }
  if(stuck || !no(player.pos.x+dx, player.pos.z)){ player.pos.x += dx; moved = moved || Math.abs(dx)>1e-5; } else hitNoGo = noGo(player.pos.x+dx, player.pos.z);
  if(stuck || !no(player.pos.x, player.pos.z+dz)){ player.pos.z += dz; moved = moved || Math.abs(dz)>1e-5; } else hitNoGo = hitNoGo || noGo(player.pos.x, player.pos.z+dz);
  if(hitNoGo && performance.now() > noGoToast){ noGoToast = performance.now() + 4000; toast(me.gender === 'f' ? '🚹 කෙල්ලන්ට මේ පැත්ත තහනම්, හරි තැනට යන්න plz' : '🚺 කොල්ලන්ට මේ පැත්ත තහනම්, හරි තැනට යන්න plz'); }
  return moved;
}
/* --- the fingerprint machine by the entrance door (17 Dec), like at the office: out in the lift lobby, a small one on the
   door post left of the door (kept plain on purpose: no stand, no big glow, no "fingerprint machine" label). Online, until this browser has the PIN of the picked name (Quiz.needPin), the glass door is shut: go
   to the machine (T / tap) and give the PIN (Quiz.pinAtDoor, js/page.js; no real fingerprint is read), then it opens.
   The door is open for everyone else: PIN already known here, offline, the quiz over, or the server not answering (`pass`). --- */
const FP = { g:new THREE.Group(), x:1.655, z:-.11, k:1, pass:false, state:'', next:0 };   // x, z = lobby place (ent local); k = how open the door is
const GATE = Quiz || WR;   // who asks the PIN at the door: the quiz (party night) or the Wrapped (after the party: Wrapped.pinAtDoor)
const doorShut = () => !!(GATE && me && !FP.pass && GATE.needPin() && !(meet && !meet.on));   // open while your double leaves
const doorBand = (x, z) => doorShut() && Math.abs(x - ent.position.x) < .5 && Math.abs(z - ent.position.z) < 2;
{ const g = FP.g, dark = mat(0x14121A, { roughness:.4 });
  g.position.set(FP.x, 0, FP.z); g.rotation.y = -Math.PI/2; const at = new THREE.Group(); at.position.copy(ent.position); at.rotation.y = ent.rotation.y; at.add(g); walkOnly.add(at);
  const head = new THREE.Group(); head.position.set(0, 1.5, 0); head.scale.setScalar(.52); g.add(head);
  box(.4, .52, .08, dark, 0, 0, 0, head); FP.led = box(.05, .012, .01, glow(0xFF3B4E, 1.5), 0, -.248, .042, head);
  FP.tex = canvasTex(256, 336, ()=>{}); const s = new THREE.Mesh(new THREE.PlaneGeometry(.36, .4725), new THREE.MeshBasicMaterial({ map:FP.tex, toneMapped:false })); s.position.z = .043; head.add(s);
  const tap = new THREE.Mesh(new THREE.PlaneGeometry(.75, .85), new THREE.MeshBasicMaterial({ visible:false })); tap.position.set(0, 1.5, .06); g.add(tap); }   // easier to hit with a finger
function fpPaint(state){   // 'lock' = waiting for a finger, 'ok' = come in
  if(FP.state === state) return; FP.state = state;
  const ok = state !== 'lock', x = FP.tex.image.getContext('2d'), c = ok ? '#39FF88' : '#22D3EE', F = 'system-ui, sans-serif';
  x.fillStyle = '#07101A'; x.fillRect(0, 0, 256, 336); x.textAlign = 'center'; x.fillStyle = ok ? '#39FF88' : '#FF3B4E'; x.fillRect(0, 0, 256, 50);
  x.fillStyle = '#07101A'; x.font = '900 28px ' + F; x.fillText(ok ? 'OPEN' : 'LOCKED', 128, 35);
  x.strokeStyle = c; x.lineWidth = 8; x.lineCap = 'round'; x.shadowColor = c; x.shadowBlur = 0;
  for(const [r, a, b, leg] of [[20, Math.PI, 0, 64], [42, Math.PI, 0, 50], [64, Math.PI, 0, 30], [86, Math.PI*1.12, -Math.PI*.12, 0]]){ x.beginPath();
    if(leg) x.moveTo(128 - r, 168 + leg); x.arc(128, 168, r, a, b); if(leg) x.lineTo(128 + r, 168 + leg); x.stroke(); }
  x.beginPath(); x.moveTo(128, 170); x.lineTo(128, 240); x.stroke(); x.shadowBlur = 0;
  x.fillStyle = '#fff'; x.font = '700 25px ' + F; x.fillText(ok ? (me ? `Hi ${me.label}!` : 'Welcome!') : 'ඇඟිල්ල තියන්න', 128, 300, 236);
  FP.tex.needsUpdate = true; const l = ok ? 0x39FF88 : 0xFF3B4E; FP.led.material.color.set(l); FP.led.material.emissive.set(l);
}
const fpDist = () => Math.hypot(player.pos.x - (ent.position.x + FP.z), player.pos.z - (ent.position.z - FP.x));   // ent is turned 90 degrees
const fpNear = () => fpDist() < 2.5 && player.pos.x < ent.position.x + .3 && doorShut();
const fpHit = () => { const h = mode === 'walk' && doorShut() && ray.intersectObject(FP.g, true)[0]; return !!h && h.distance < 7; };   // under the finger / mouse (setRay first)
function fpOpen(then){
  walkTo = null; keys.clear(); joy.reset();
  GATE.pinAtDoor().then(r=>{ if(r === 'fail'){ FP.pass = true; toast('Machine එක අද නිවාඩු 😅 ඇතුලට යන්න!'); } if(r !== 'closed' && then) then(); mapFrame.focus({ preventScroll:true }); });
}
function doorUpdate(dt){
  const shut = entered && mode !== 'intro' && doorShut(), k = FP.k + Math.sign((shut ? 0 : 1) - FP.k)*Math.min(dt/.9, Math.abs((shut ? 0 : 1) - FP.k));
  if(Quiz && POSTER.m && performance.now() > POSTER.next){ POSTER.next = performance.now() + 20000; posterPaint(); }
  if(Quiz && TAB.m && entered && performance.now() > TAB.next){ TAB.next = performance.now() + 60000; tabRefresh(); }
  fpPaint(entered && mode !== 'intro' && !shut ? 'ok' + me?.name : 'lock');
  if(k !== FP.k){ FP.k = k; const e = k*k*(3 - 2*k); entLeaves.forEach(({ leaf, s })=>{ leaf.rotation.y = s*1.2*e; }); }
}
/* --- the "tomorrow / today" poster on the left wall of the lift lobby (17 Dec): the specials of the party day with a countdown
   (Quiz.specials in js/page.js); tap / click it = the same list to read in a card (Quiz.news) --- */
const POSTER = { m:null, tex:canvasTex(512, 736, ()=>{}), next:0 };
if(Quiz || MUS){ const at = new THREE.Group(); at.position.copy(ent.position); at.rotation.y = ent.rotation.y; walkOnly.add(at);
  const fr = box(.04, 1.21, .86, mat(0xC79A3B, { metalness:.5, roughness:.4 }), LOBBY.w/2 - .07, 1.62, -.8, at); fr.castShadow = false;
  POSTER.m = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.15), new THREE.MeshBasicMaterial({ map:POSTER.tex, toneMapped:false })); POSTER.m.position.set(LOBBY.w/2 - .092, 1.62, -.8); POSTER.m.rotation.y = -Math.PI/2; at.add(POSTER.m); }
function posterPaint(){
  const x = POSTER.tex.image.getContext('2d'), F = "system-ui, 'Segoe UI', 'Nirmala UI', sans-serif", g = x.createLinearGradient(0, 0, 0, 736); g.addColorStop(0, '#5A0E1E'); g.addColorStop(1, '#1B0A18');
  x.fillStyle = g; x.fillRect(0, 0, 512, 736); x.strokeStyle = '#FFC857'; x.lineWidth = 5; x.strokeRect(14, 14, 484, 708);
  x.textAlign = 'center'; x.fillStyle = '#FFC857'; x.font = '900 70px ' + F; x.fillText(Quiz.partyDay() ? 'අද විශේෂ!' : 'හෙට විශේෂ!', 256, 108, 460);
  Quiz.specials.filter(s=>!(s.at && Date.parse(s.end || s.at) < Quiz.now())).slice(0, 4).forEach((s, i)=>{ const y = 158 + i*112, past = false; x.globalAlpha = past ? .4 : 1;
    x.fillStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.roundRect(34, y, 444, 98, 16); x.fill(); x.textAlign = 'left';
    x.font = '54px ' + F; x.fillStyle = '#fff'; x.fillText(s.icon, 48, y + 69); x.font = '800 34px ' + F; x.fillText(s.name, 124, y + 43, 340); x.font = '800 33px ' + F; x.fillStyle = '#39FF88'; x.fillText(s.short || s.time, 124, y + 83, 340); x.globalAlpha = 1; });
  const n = Quiz.nextSpecial(), m = n ? Math.ceil((Date.parse(n.at) - Quiz.now())/6e4) : 0; x.textAlign = 'center'; x.font = '700 31px ' + F; x.fillStyle = '#FFE9C8';
  x.fillText(n ? `ඊළඟ එකට තව ${m >= 60 ? `පැය ${Math.floor(m/60)}යි ` : ''}විනාඩි ${m%60}යි` : 'අද රෑ 10:00 ට scores වැහෙනවා', 256, 656, 450); x.font = '600 24px ' + F; x.fillStyle = '#C9B7C4'; x.fillText('කියවන්න tap කරන්න', 256, 696, 450);
  POSTER.tex.needsUpdate = true;
}
const tabHit = () => { const h = Quiz && mode === 'walk' && TAB.m && ray.intersectObject(TAB.m, false)[0]; return !!h && h.distance < 4; };
const posterHit = () => { const h = !MUS && mode === 'walk' && POSTER.m && ray.intersectObject(POSTER.m, false)[0]; return !!h && h.distance < 7 && player.pos.x < ent.position.x + .8; };
const lobbySpot = () => new THREE.Vector3(ent.position.x - LOBBY.d*.43, 0, ent.position.z);   // where the fly-through ends
const fpHint = () => setTimeout(()=>{ if(mode === 'walk' && doorShut() && !GATE.isOpen()) toast('🔒 දොරේ වම් පැත්තෙන් PIN එක දීලා ඇතුලට එන්න', 4000); }, 900);
const yawTo = (from, to) => Math.atan2(-(to.x-from.x), -(to.z-from.z));
const angDiff = (a,b) => { let d=b-a; while(d>Math.PI) d-=Math.PI*2; while(d<-Math.PI) d+=Math.PI*2; return d; };

/* --- where to stand for each zone --- */
const START = ent.position.clone().add(new THREE.Vector3(2.6,0,0));
function standFor(name){
  if(name==='entrance' || name==='overview') return { pos:START.clone(), look:START.clone().add(new THREE.Vector3(5,0,0)) };
  if(name==='vip') name='vip4';
  if(name==='tree') return { pos:tree.position.clone().add(new THREE.Vector3(-4.2,0,1)), look:tree.position.clone() };
  const r = PLAN.find(p=>p.id===name); if(!r) return null;
  const { c, sx, sz } = zoneBox(r);
  if(r.id==='resting') return { pos:c.clone().add(new THREE.Vector3(-sx/2+1.2,0,-sz/2+1)), look:c.clone() };
  // dance floor: step back into the corridor so the whole floor + mirror ball are in view
  if(r.id==='dance') return { pos:c.clone().add(new THREE.Vector3(-(sx/2+1.4),0,1.5)), look:c.clone().add(new THREE.Vector3(0,0,1.5)) };
  if(r.door){ // closed room: stand just inside the door, look in
    const o = doorOff(r), d = { 'x+':[sx/2-1.1,o], 'x-':[-(sx/2-1.1),o], 'z+':[o,sz/2-1.1], 'z-':[o,-(sz/2-1.1)] }[r.door];
    return { pos:c.clone().add(new THREE.Vector3(d[0],0,d[1])), look:c.clone() };
  }
  // open area: stand on the side facing the middle of the hall
  const toMid = new THREE.Vector3(-c.x, 0, -c.z);
  const useX = r.id==='sitting' ? true : Math.abs(toMid.x) > Math.abs(toMid.z);
  const sgn = useX ? Math.sign(toMid.x||1) : Math.sign(toMid.z||1);
  const off = useX ? new THREE.Vector3(sgn*(sx/2+1.6),0,0) : new THREE.Vector3(0,0,sgn*(sz/2+1.6));
  return { pos:c.clone().add(off), look:c.clone() };
}
function zoneAt(x,z){
  const px = x/K + PW/2, py = z/K + PH/2;
  const r = PLAN.find(p=>px>=p.x && px<=p.x+p.w && py>=p.y && py<=p.y+p.h);
  if(r) return nice(r.label);
  if(Math.hypot(x-tree.position.x, z-tree.position.z) < 4.5) return 'By the Christmas Tree';
  let near=null, best=45;
  PLAN.forEach(p=>{ if(p.door || p.type==='wash') return; const dx=Math.max(p.x-px,0,px-(p.x+p.w)), dy=Math.max(p.y-py,0,py-(p.y+p.h)), d=Math.hypot(dx,dy); if(d<best){best=d; near=p;} });
  if(near) return 'By the ' + nice(near.label);
  if(Math.hypot(x-START.x, z-START.z) < 3) return 'Entrance';
  return 'Main hall';
}
const whereEl = document.getElementById('map-where');

/* --- go to a zone (walk mode: glide there; map mode: fly the camera) --- */
function goTo(name){
  if(mode==='intro') return;
  if(mode==='map') return flyTo(name);
  const st = standFor(name); if(!st) return;
  walkTo = { teleport:true, t:0, from:player.pos.clone(), pos:st.pos, yaw0:player.yaw, yaw1:yawTo(st.pos, st.look), pitch0:player.pitch };
}
function flyTo(name){
  const v = name==='overview' ? (VIEWS.overview = overviewView()) : VIEWS[name]; if(!v) return;
  lastView = name;
  whereEl.textContent = v.label || 'Whole Floor';
  document.getElementById('map-back').hidden = (name==='overview');
  fly = { t:0, fromP:camera.position.clone(), fromT:controls.target.clone(), toP:new THREE.Vector3(...v.pos), toT:new THREE.Vector3(...v.target) };
}
function snapOverview(){
  const v = VIEWS.overview = overviewView();
  camera.position.fromArray(v.pos); controls.target.fromArray(v.target); controls.update();
  lastView = 'overview'; fly = null; whereEl.textContent = v.label;
  document.getElementById('map-back').hidden = true;
}
document.getElementById('map-back').addEventListener('click',()=>goTo('overview'));

/* --- switch between walk and bird's-eye --- */
const modeBtn = document.getElementById('mode-btn');
function setMode(m){
  mode = m;
  const walking = m==='walk';
  controls.enabled = m==='map';
  camera.fov = walking ? walkFov() : 45; camera.updateProjectionMatrix();
  scene.fog.near = walking ? 18 : 100; scene.fog.far = walking ? 70 : 260;
  modeBtn.innerHTML = walking ? "🗺 <span class=\"t\">Bird's-eye view</span>" : '🚶 <span class="t">Walk around</span>';
  mapFrame.classList.toggle('walking', walking);
  viewBtn.hidden = !walking; podBtn.hidden = !walking || !Board.host || podium.step >= 3;
  document.getElementById('map-back').hidden = true;
  walkOnly.visible = walking; snow.visible = !walking; entSky.visible = !walking;
  if(walking){ fly = null; applyWalkCamera(); }
  else {
    // start the bird's-eye camera looking at where the player stands, then fly up to the whole floor
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    controls.target.set(player.pos.x + fx*6, 0, player.pos.z + fz*6);
    flyTo('overview');
  }
  updateLabels();
}
modeBtn.addEventListener('click', ()=>mode !== 'intro' && setMode(mode==='walk' ? 'map' : 'walk'));
// 👁 first / third person (walk mode only; the choice is kept on this device). The button says what it switches to.
const viewBtn = document.createElement('button'); viewBtn.type = 'button'; viewBtn.className = 'zone-btn'; viewBtn.id = 'view-btn'; viewBtn.title = 'First / third person (V)';
modeBtn.after(viewBtn);
// 🏆 the winners podium (the party, ~8 PM): only for the host's screen, opened as ?podium=<host key> (tools/quiz-secret.json "host";
// after 10 PM the leaderboard hides the names from everyone else). Each press of the button shows the next place: 3rd, 2nd, 1st:
// a drum roll, then the winner's own model stands on the block on the dance floor and dances, with a name board.
const podBtn = document.createElement('button'); podBtn.type = 'button'; podBtn.className = 'zone-btn'; podBtn.id = 'podium-btn'; podBtn.hidden = true;
podBtn.innerHTML = '🏆 <span class="t">3rd place</span>'; modeBtn.before(podBtn);
const podium = { step:0, g:null, at:null, people:[], busy:false };
function podiumBuild(){
  const c = zoneBox(PLAN.find(p=>p.id==='dance')).c, g = new THREE.Group(); g.position.set(c.x + .6, 0, c.z); scene.add(g); podium.g = g;
  // the blocks in a row across the floor, seen from the hall (-x): 2nd left, 1st middle, 3rd right
  [[2, -1.6, .6, 0xC9CED6], [1, 0, .95, 0xFFC857], [3, 1.6, .4, 0xCD7F32]].forEach(([n, z, h, col])=>{
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.55), mat(col, { metalness:.8, roughness:.3, emissive:col, emissiveIntensity:.15 })); m.position.set(0, h/2, z); g.add(m);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.9, Math.min(.36, h*.8)), new THREE.MeshBasicMaterial({ transparent:true, toneMapped:false, map:canvasTex(256, 128, (x,w,hh)=>{
      x.fillStyle = '#0B0710'; x.font = "900 100px 'Arial Black', system-ui"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, w/2, hh/2 + 6); }) }));
    f.position.set(-.601, h/2, z); f.rotation.y = -Math.PI/2; g.add(f);
  });
  // clear the dancers off it
  chars.forEach(ch=>{ if(!ch.hidden && ch.b.g.position.distanceTo(g.position) < 6) goneFor(ch); });
}
async function podiumShow(k){
  const d = await Board.refresh(), r = d && d.top && d.top[k - 1];
  if(!d || d.hidden){ toast('Host key එක වැරදියි 🔒'); return false; }
  if(!r) return true;
  const z = [0, 0, -1.6, 1.6][k], h = [0, .95, .6, .4][k], c = chars.find(c=>c.name === r.name);
  sfx('drum'); await new Promise(res=>setTimeout(res, 2300));
  screenCrowd(false);   // the big screen's crowd leaves the floor
  const p = c ? await copyOf(c, k === 1 ? 'dance' : 'idle') : { g:new THREE.Group(), real:null };
  p.g.position.set(0, h, z); p.g.rotation.y = Math.PI/2; p.g.visible = true; podium.g.add(p.g);
  const tag = document.createElement('div'); tag.className = 'podium-tag p' + k; tag.innerHTML = `<b>${['','🥇','🥈','🥉'][k]} ${r.name.replace(/[<>&]/g, '')}</b><span>${r.pts} pts</span>`;
  const o = new CSS2DObject(tag); o.position.set(0, k === 1 ? 2.55 : 2, 0); p.g.add(o); podium.people.push(p);
  sfx(k === 1 ? 'fanfare' : 'right'); window.confetti && confetti(k === 1 ? 260 : 90);
  return true;
}
podBtn.addEventListener('click', async e=>{
  e.stopPropagation(); if(podium.busy || mode !== 'walk') return; podium.busy = true; podBtn.disabled = true;
  if(!podium.g) podiumBuild();
  if(screen.ui) screen.ui.querySelectorAll('.sb, .sq, .sqr').forEach(e=>e.hidden = true);   // the big screen: the podium gets the whole picture
  const c = podium.g.position; player.pos.set(c.x - 2.6, 0, c.z); player.yaw = -Math.PI/2; player.pitch = .1; applyWalkCamera();
  const k = 3 - podium.step, ok = await podiumShow(k);
  if(ok) podium.step++;
  podBtn.innerHTML = ['🏆 <span class="t">3rd place</span>', '🥈 <span class="t">2nd place</span>', '🥇 <span class="t">1st place!</span>'][podium.step] || '';
  podBtn.hidden = podium.step >= 3; podium.busy = false; podBtn.disabled = false;
});
// a copy of a party person that stands where we put it (the podium, the big screen's crowd): the person themself leaves the party
async function copyOf(c, clip){
  goneFor(c); const b = makeBuddy(c.i, { ch:c.def }); buddies.splice(buddies.indexOf(b), 1); scene.remove(b.g);
  const p = { g:b.g, real:null, name:c.name };
  if(realKit && REAL_MODELS.has(c.name)){ const gl = await realKit.load(c.name); if(gl){ const m = gl.scene; prepReal(m); for(const ch of p.g.children) ch.visible = false; p.g.scale.set(1, 1, 1); p.g.add(m);
    p.real = realMixer(m, realKit.clips, restHip(m) / realKit.bossHip); realPlay(p, clip, 0); p.real.mix.update(Math.random()*3); } }
  return p;
}
/* 📺 the big screen at the party: ?podium=<host key>&screen (laptop on the TV). After "Enter the party" the map shows the
   dance floor with a crowd of party people looking at you (= at the screen), the leaderboard on the left (top 10, rows slide
   when places change, ▲▼, who just scored), and the host's buttons: ⚡ flash questions (api/flash.js) and 🏆 the podium. */
const SCREEN = !!Board.host && new URLSearchParams(location.search).has('screen');
const SCREEN_CAM = { back:-3.9, y:1.7, lookY:2.5 };   // where the big screen's camera stands: from the TV along x (- = the tree side, looking at the VIP rooms), eye height, look height
const screen = { on:false, cam:null, look:null, crowd:[], g:null, rows:new Map(), prev:null, ui:null, next:0, flash:null };
function screenStart(){
  screen.on = true; mapFrame.classList.add('screen');
  for(const el of mapFrame.children) if(!['scene', 'labels', 'toast'].includes(el.id)) el.classList.add('screen-hide');
  // the view (asked 18 Dec): the sitting area with the leaderboard TV hanging over it and the party going on round it
  const sc = zoneBox(PLAN.find(p=>p.id==='sitting')).c;
  screen.cam = new THREE.Vector3(sc.x - SCREEN_CAM.back, SCREEN_CAM.y, sc.z); screen.look = new THREE.Vector3(sc.x, SCREEN_CAM.lookY, sc.z);
  const ui = screen.ui = document.createElement('div'); ui.className = 'screen-ui tv';
  ui.innerHTML = `<section class="sb"><h2>🏆 LEADERBOARD</h2><div class="sb-list"></div><p class="sb-tick"></p><p class="sb-next"></p><p class="sb-time"></p></section>
    <section class="sf" hidden></section>
    <section class="sq" hidden><p class="sq-top">⚡ FLASH ප්‍රශ්න පටන් ගන්නවා</p><p class="sq-time"></p><div class="sq-qr"></div><p class="sq-hint">📱 Scan කරලා party එකට එන්න · නම තෝරලා PIN එක හදාගන්න</p></section>
    <div class="sqr" hidden><div></div><span>📱 Scan කරලා join වෙන්න</span></div><div class="sb-host"></div>`;
  mapFrame.append(ui); ui.querySelector('.sb-host').append(podBtn); podBtn.classList.remove('screen-hide');
  screen.seen = new Set(); screenQR();
  ceilingSlides(); screenBoard(); setInterval(screenBoard, 8000); setInterval(screenClock, 1000);
}
// memories of last year (asked 18 Dec): two photos projected on the ceiling like old slides, left and right of the TV, with a faint beam
// from the floor. Each lies flat on the ceiling, its length along the line of sight (az = angle from the middle, d = metres from the camera).
const SLIDES = [
  { img:'assets/opt/memory/sleepy.webp', crop:[30, 125, 994, 899], text:'ගිය අවුරුද්දේ මතක', az:.53 },
  { img:'assets/opt/memory/tinsel.webp', crop:[30, 420, 994, 604], text:'Christmas 2025', az:-.53 },
];
const SLIDE = { w:3, len:5, d:8.9, turn:.25, op:.85 };   // turn: how much of az the slide itself is turned by (1 = all, 0 = square to the room)
function ceilingSlides(){
  screen.slides = SLIDES.map(s=>{
    const dir = a=>new THREE.Vector3(-Math.cos(a), 0, Math.sin(a)), f = dir(s.az*SLIDE.turn), right = new THREE.Vector3(-f.z, 0, f.x), at = screen.cam.clone().addScaledVector(dir(s.az), SLIDE.d).setY(CEIL - .06);
    const tex = canvasTex(1024, 1024, ()=>{}); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(SLIDE.w, SLIDE.len), new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:0, toneMapped:false, fog:false, depthWrite:false }));
    m.matrixAutoUpdate = false; m.matrix.makeBasis(right, f.clone().negate(), new THREE.Vector3(0, -1, 0)).setPosition(at); walkOnly.add(m);   // the top of the photo is the end near you
    const a = at.clone().addScaledVector(f, -1.5).setY(.6), c = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v])=>at.clone().addScaledVector(right, u*SLIDE.w*.47).addScaledVector(f, v*SLIDE.len*.47)), pos = [], col = [];
    c.forEach((p, i)=>{ const q = c[(i + 1) % 4]; pos.push(...a.toArray(), ...p.toArray(), ...q.toArray()); col.push(1, .85, .55, 0, 0, 0, 0, 0, 0); });
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, fog:false })); walkOnly.add(beam);
    const o = { m, beam, on:false, k:0 };
    new THREE.ImageLoader().load(s.img, img=>{ const x = tex.image.getContext('2d'); x.clearRect(0, 0, 1024, 1024);
      // only the person: no frame, no background (asked 18 Dec). The edges where the photo itself is cut fade out into the ceiling
      const [cx, cy, cw, ch] = s.crop, k = Math.min(1000/cw, 820/ch), w = cw*k, h = ch*k, r = s.az < 0, left = r ? 1024 - w : 512 - w/2;
      x.drawImage(img, cx, cy, cw, ch, left, 1024 - h, w, h);
      x.globalCompositeOperation = 'destination-in';
      const fade = (x0, y0, x1, y1)=>{ const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024); };
      fade(0, 860, 0, 1020); if(r) fade(860, 0, 1020, 0);
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#FFE3A8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "800 92px system-ui, 'Nirmala UI', 'Noto Sans Sinhala', sans-serif"; x.fillText(s.text, 512, r ? 300 : 110, 940);
      tex.needsUpdate = true; o.on = true; });
    return o; });
}
async function screenCrowd(on){
  if(!on){ if(screen.g){ scene.remove(screen.g); screen.g = null; screen.crowd = []; } screen.cam = null; return; }
  const dc = zoneBox(PLAN.find(p=>p.id==='dance')).c, g = screen.g = new THREE.Group(); scene.add(g);
  const d = await Board.refresh(), top = (d && d.top || []).map(r=>r.name);
  // the top of the leaderboard first, then the gang asked for on 18 Dec, then anyone
  const GANG = ['Thilina','BOSS','Sanjula','Chamod','Anurudda','Varuna','Thusitha','Eranga','Duka','Dineth','Deshika','Prasan','Suraj','Lawan','Manjula','Thilanka'];
  const rest = chars.filter(c=>!top.includes(c.name) && c.name !== 'Aunty' && c.name !== me?.name).sort((a, b)=>(GANG.includes(b.name) - GANG.includes(a.name)) || Math.random() - .5);
  const pick = [...top.slice(0, 6).map(n=>chars.find(c=>c.name === n)).filter(Boolean), ...rest].slice(0, 16);
  pick.forEach(async (c, i)=>{
    const row = i % 2, k = Math.floor(i / 2), x = dc.x - .3 + row*1.1, z = dc.z - 2.6 + k*.95 + row*.45;
    const p = await copyOf(c, 'idle'); if(screen.g !== g) return;
    p.g.position.set(x, 0, z); p.g.rotation.y = Math.atan2(-(screen.cam.x - x), -(screen.cam.z - z)); p.g.visible = true; g.add(p.g); p.until = 0; screen.crowd.push(p);
  });
}
const esc = s => String(s).replace(/[<>&"]/g, c=>({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;' })[c]);
async function screenBoard(){
  const d = await Board.refresh(), list = screen.ui.querySelector('.sb-list'), tick = screen.ui.querySelector('.sb-tick'); if(!d) return;
  if(Quiz.isClosed()){ list.innerHTML = '<p class="sb-hide">🤫 ලකුණු හංගලා!<br><small>Winners ලා podium එකේදී 🏆</small></p>'; screen.rows.clear(); return; }
  const top = (d.top || []).slice(0, 10), prev = screen.prev || {}, seen = new Set();
  top.forEach((r, i)=>{
    let row = screen.rows.get(r.name);
    if(!row){ row = document.createElement('div'); row.className = 'sb-row new'; row.innerHTML = '<b></b><span></span><em></em><i></i>'; list.append(row); screen.rows.set(r.name, row); setTimeout(()=>row.classList.remove('new'), 50); }
    seen.add(r.name); row.style.top = (i*5.9) + 'vh'; row.className = 'sb-row' + (i < 3 ? ' t' + (i+1) : '');
    row.children[0].textContent = ['🥇','🥈','🥉'][i] || '#' + r.rank; row.children[1].textContent = r.name; row.children[2].textContent = r.pts + ' pts';
    const was = prev[r.name];
    if(was && was.pts !== r.pts){ const up = r.pts - was.pts, mv = was.rank - r.rank;
      row.children[3].textContent = mv > 0 ? '▲' + mv : mv < 0 ? '▼' + (-mv) : ''; row.children[3].className = mv > 0 ? 'up' : 'down';
      row.classList.add('hit'); setTimeout(()=>{ row.classList.remove('hit'); row.children[3].textContent = ''; }, 5000);
      tick.textContent = `🎉 ${r.name} +${up}${mv > 0 ? ` · #${r.rank} ට ආවා!` : ''}`; cheer(r.name, up); }
  });
  for(const [n, row] of screen.rows) if(!seen.has(n)){ row.classList.add('gone'); setTimeout(()=>row.remove(), 800); screen.rows.delete(n); }
  screen.prev = Object.fromEntries((d.top || []).map(r=>[r.name, { pts:r.pts, rank:r.rank }]));
}
function cheer(name, up){   // someone scored: they dance (if they are in the crowd), the others clap along
  const t = clock.elapsedTime;
  for(const p of screen.crowd){ if(!p.real) continue;
    if(p.name === name){ realPlay(p, 'dance', .3); p.until = t + 6;
      const tag = document.createElement('div'); tag.className = 'screen-pop'; tag.textContent = '+' + up; const o = new CSS2DObject(tag); o.position.set(0, 2.1, 0); p.g.add(o); setTimeout(()=>p.g.remove(o), 3500); }
    else if(Math.random() < .5){ realPlay(p, 'talk', .3); p.until = t + 3 + Math.random()*2; } }
  sfx('right');
}
function screenClock(){
  const ms = Date.parse(Quiz.config()?.closes || '2026-12-18T22:00:00+05:30') - Quiz.now(), s = Math.max(0, Math.floor(ms/1000));
  screen.ui.querySelector('.sb-time').textContent = s ? `⏳ Game එක ඉවර වෙන්න තව ${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}` : '🏁 Game එක ඉවරයි';
  // ⚡ the flash questions come by themselves (CFG.flash: 8 PM, then every gap s): an hour before, a big countdown + the QR code
  const fp = flashPlan(), now = Quiz.now(), last = fp.at + (fp.n - 1)*fp.gap, pod = podium.step > 0 || podium.busy;
  const big = !pod && !screen.flash && now >= fp.at - 3600e3 && now < fp.at, sq = screen.ui.querySelector('.sq');
  sq.hidden = !big; screen.ui.querySelector('.sqr').hidden = big || pod || !!screen.flash || Quiz.isClosed();
  if(big){ const r = Math.ceil((fp.at - now)/1000); sq.querySelector('.sq-time').textContent = `${Math.floor(r/60)}:${String(r%60).padStart(2,'0')}`; }
  const nx = now < fp.at ? 0 : fp.at + Math.ceil((now - fp.at)/fp.gap)*fp.gap;
  screen.ui.querySelector('.sb-next').textContent = nx && nx <= last && !screen.flash && !Quiz.isClosed() ? `⚡ ඊළඟ flash එක තව ${Math.floor((nx - now)/60000)}:${String(Math.ceil((nx - now)/1000)%60).padStart(2,'0')}` : '';
  if(!screen.flash && !screen.polling && now >= fp.at - 1500 && now <= last + fp.gap && !Quiz.isClosed()){ screen.polling = true;
    fetch('api/flash?host=' + encodeURIComponent(Board.host)).then(r=>r.json()).then(f=>{ if(f.id && !screen.seen.has(f.id) && f.now < f.ends) flashShow(f); }).catch(()=>{}).finally(()=>screen.polling = false); }
}
function flashPlan(){ const c = Quiz.config()?.flash || {}; return { at:Date.parse(c.at || '2026-12-18T20:00:00+05:30'), gap:(c.gap || 120)*1000, n:5 }; }
// the QR code on the big screen: the site's address (map section), so people scan it and come in (qrcode-generator, MIT, from jsDelivr)
async function screenQR(){
  try {
    const { default:qrcode } = await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');
    const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname.replace(/[^/]*$/, '') + '#map'); q.make();
    const svg = q.createSvgTag({ cellSize:8, margin:2, scalable:true });
    screen.ui.querySelectorAll('.sq-qr, .sqr > div').forEach(d=>d.innerHTML = svg);
  } catch(e){ screen.ui.querySelectorAll('.sq-qr, .sqr > div').forEach(d=>d.textContent = location.host); }
}
// ⚡ a flash question is on (it started by itself): 10 s on the screen and on every phone, then the answer and the first five
async function flashShow(f){
  screen.seen.add(f.id); screen.flash = f; sfx('ding'); const sf = screen.ui.querySelector('.sf'), H = encodeURIComponent(Board.host);
  screen.ui.querySelector('.sq').hidden = true; screen.ui.querySelector('.sqr').hidden = true;
  sf.hidden = false; sf.innerHTML = `<p class="sf-top">⚡ FLASH ${f.n}/${f.of} · Phone එකේ උත්තර දෙන්න!</p><h2>${esc(f.q)}</h2><ol>${f.options.map(o=>`<li>${esc(o)}</li>`).join('')}</ol><p class="sf-count"></p>`;
  const count = sf.querySelector('.sf-count'), end = Date.now() + (f.ends - f.now);
  await new Promise(res=>{ const iv = setInterval(()=>{ const s = Math.ceil((end - Date.now())/1000); count.textContent = s > 0 ? s : '⏰'; if(s <= 0){ clearInterval(iv); res(); } }, 200); });
  await new Promise(res=>setTimeout(res, 3500));
  const r = await (await fetch('api/flash?host=' + H)).json();
  sf.querySelectorAll('li')[r.answer]?.classList.add('right'); sfx('fanfare');
  count.innerHTML = r.winners.length ? r.winners.map((w, i)=>`<span>${['🥇','🥈','🥉','4','5'][i]} ${esc(w.name)} +${w.pts}</span>`).join('') : 'කවුරුත් හරියට කළේ නෑ 😅';
  screenBoard();
  setTimeout(()=>{ sf.hidden = true; screen.flash = null; }, 12000);
}
function screenFrame(dt){
  if(SCREEN && !screen.on && entered && !intro && mode === 'walk') screenStart();
  if(!screen.on) return;
  const t = clock.elapsedTime;
  for(const p of screen.crowd){ if(!p.real) continue; if(p.until && t > p.until){ p.until = 0; realPlay(p, 'idle', .4); }
    else if(!p.until && Math.random() < dt*.04){ realPlay(p, 'talk', .4); p.until = t + 2 + Math.random()*2; } p.real.mix.update(dt); }
  const dc = screen.g && zoneBox(PLAN.find(p=>p.id==='dance')).c;
  if(dc) for(const ch of chars) if(!ch.hidden && Math.hypot(ch.b.g.position.x - dc.x, ch.b.g.position.z - dc.z) < 6) goneFor(ch);
  for(const s of screen.slides || []) if(s.on){ s.k = Math.min(1, s.k + dt/2); const f = s.k*(.95 + Math.sin(t*9)*.015 + Math.sin(t*23)*.01); s.m.material.opacity = f*SLIDE.op; s.beam.material.opacity = f*.07; }   // fade in, then flicker like an old projector
  if(screen.cam){ camera.position.copy(screen.cam); camera.lookAt(screen.look); }
}
function podiumUpdate(dt){ if(podium.g) for(const ch of chars) if(!ch.hidden && ch.b.g.position.distanceTo(podium.g.position) < 6) goneFor(ch);   // the dance floor stays clear
  for(const p of podium.people) if(p.real){ p.real.mix.update(dt); } }
function setView(v3, save){
  view3 = v3; cam3D = CAM3.dist;
  viewBtn.innerHTML = v3 ? '👁 <span class="t">First person</span>' : '👁 <span class="t">Third person</span>';
  if(save){ try { localStorage.setItem(VIEW_KEY, v3 ? '3rd' : '1st'); } catch(e){} }
  if(mode === 'walk') applyWalkCamera();
}
viewBtn.addEventListener('click', e=>{ e.stopPropagation(); setView(!view3, true); mapFrame.focus({ preventScroll:true }); });
// portrait phones get a taller field of view, otherwise walk mode feels like looking through a slot
function walkFov(){ const a = camera.aspect; return a >= 1 ? 70 : Math.min(90, 70 + (1-a)*40); }
/* Third-person view (since 17 Dec, the default): the camera sits behind you and a little over your right shoulder,
   looking where you look; it pulls in when a wall is behind you (eased back out). 👁 button / V = first person.
   While you meet your double (`meet`) it swings to the side for a two-shot of the two of you. */
const CAM3 = { dist:2.7, pivot:1.5, side:.3, tilt:-.14, top:2.9 };
const VIEW_KEY = 'map-view-v1';
let view3 = true; try { view3 = localStorage.getItem(VIEW_KEY) !== '1st'; } catch(e){}
let cam3D = CAM3.dist;
let youLift = 0;
const DJ_BOX = zoneBox(PLAN.find(p=>p.id==='dj'));
const djFloor = (x, z) => Math.abs(x - DJ_BOX.c.x) < DJ_BOX.sx/2 && Math.abs(z - DJ_BOX.c.z) < DJ_BOX.sz/2 ? .5 : 0;
const isDJ = c => c.home.act === 'dj' && c.state === 'home';
const behindDJWall = () => player.pos.z > DJ_BOX.c.z + DJ_BOX.sz/2;   // in the resting area: the wall is between you
const djExit = () => [new THREE.Vector3(DJ_BOX.c.x - DJ_BOX.sx/2 - 1.3, 0, DJ_BOX.c.z + 1)];   // out behind the left speaker, not through the decks
let meet = null;   // meeting your double: { c, on, k (0..1 two-shot), side, dist }
setView(view3);   // the 👁 button text (the button is made above)
const _cf = new THREE.Vector3(), _cr = new THREE.Vector3(), _cp = new THREE.Vector3(), _cb = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cm = new THREE.Vector3();
const camRay = new THREE.Raycaster();
function freeDist(from, dir, max){ camRay.set(from, dir); camRay.far = max + .3; const h = camRay.intersectObjects(occluders, false)[0]; return h ? Math.max(.35, h.distance - .3) : max; }
function applyWalkCamera(dt = 0){
  if(meet && meet.cine && !meet.on){ camera.position.copy(meet.cine.pos); camera.lookAt(meet.cine.look); return; }   // your double's little film
  const fl = djFloor(player.pos.x, player.pos.z); youLift += (fl - youLift)*(dt ? Math.min(1, dt*10) : 1);   // up on the DJ booth's platform
  if(!view3){ camera.position.set(player.pos.x, EYE + youLift, player.pos.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ'); }
  else {
    const pitch = player.pitch + CAM3.tilt, cy = Math.cos(pitch);
    _cf.set(-Math.sin(player.yaw)*cy, Math.sin(pitch), -Math.cos(player.yaw)*cy);      // where you look
    _cr.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));                            // your right
    _cp.set(player.pos.x, CAM3.pivot + youLift, player.pos.z).addScaledVector(_cr, CAM3.side);
    _cb.copy(_cf).negate();
    const want = freeDist(_cp, _cb, CAM3.dist);
    cam3D = !dt || want < cam3D ? want : cam3D + (want - cam3D)*Math.min(1, dt*2.5);   // in at once, out slowly
    camera.position.copy(_cp).addScaledVector(_cb, cam3D);
    camera.position.y = Math.min(camera.position.y, CAM3.top);
    camera.rotation.set(pitch, player.yaw, 0, 'YXZ');
  }
  if(meet && meet.k > 0){   // the two-shot: from the side, both of you in the picture
    const a = player.pos, b = meet.c.b.g.position, e = meet.k*meet.k*(3 - 2*meet.k);
    _cm.set((a.x + b.x)/2, 1.45, (a.z + b.z)/2);
    if(meet.side === undefined){   // the side with more room, worked out once
      _cr.set(b.x - a.x, 0, b.z - a.z).normalize(); _cr.set(-_cr.z, 0, _cr.x);
      const l = freeDist(_cm, _cr, 2.6), r = freeDist(_cm, _cb.copy(_cr).negate(), 2.6);
      meet.side = l >= r ? 1 : -1; meet.dist = Math.max(l, r);
    }
    _cr.set(b.x - a.x, 0, b.z - a.z).normalize(); _cr.set(-_cr.z*meet.side, 0, _cr.x*meet.side);
    _cp.copy(_cm).addScaledVector(_cr, meet.dist).setY(1.6);
    if(isDJ(meet.c)){ _cp.set(DJ_BOX.c.x - 3.2, 2.4, DJ_BOX.c.z - 2); _cm.y = 1.7; }   // the DJ: from the corner of the dance floor, over the decks (the speakers hide him from the side)
    _cq.copy(camera.quaternion);
    camera.position.lerp(_cp, e);
    const p0 = camera.position.clone(); camera.position.copy(_cp); camera.lookAt(_cm); camera.position.copy(p0);
    camera.quaternion.copy(_cq.slerp(camera.quaternion, e));
  }
}

/* --- intro title: 'SIHINA VILLA / PROUDLY PRESENTS' in real 3D letters (extruded + bevelled), gold metal (warm sunset reflection +
   a top-to-bottom gold gradient), standing square in the entrance corridor. The intro camera backs through the gap between
   the two words while the letters fly in and settles at START looking at them.
   Font = three.js's own Helvetiker Bold from the same CDN; if it can't load, the intro
   runs without it. Only visible during the intro. --- */
const TITLE = { g:new THREE.Group(), letters:[], ready:false, w:0, gap:0, row0:.42 };
TITLE.g.visible = false; scene.add(TITLE.g);
(async()=>{
  try{
    const [{ FontLoader }, { TextGeometry }] = await Promise.all([import('three/addons/loaders/FontLoader.js'), import('three/addons/geometries/TextGeometry.js')]);
    const font = await new FontLoader().loadAsync('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json');
    // gold metal that matches the golden-hour light: the letters reflect a small warm sunset made on a canvas
    // (dusk purple above, an orange-gold glow low down, a bright sun on the street side), not the plain room
    const envC = document.createElement('canvas'); envC.width = 256; envC.height = 128; const ex = envC.getContext('2d');
    const sky = ex.createLinearGradient(0, 0, 0, 128);
    [[0, '#2A1838'], [.38, '#8A4A5C'], [.5, '#FFB15C'], [.56, '#FFD9A0'], [.64, '#7A3E2E'], [1, '#140A10']].forEach(([o, c])=>sky.addColorStop(o, c));
    ex.fillStyle = sky; ex.fillRect(0, 0, 256, 128);
    const sun = ex.createRadialGradient(64, 60, 0, 64, 60, 46);
    sun.addColorStop(0, 'rgba(255,244,214,1)'); sun.addColorStop(.25, 'rgba(255,200,110,.85)'); sun.addColorStop(1, 'rgba(255,150,60,0)');
    ex.fillStyle = sun; ex.fillRect(0, 0, 256, 128);
    ex.fillStyle = 'rgba(255,215,140,.55)'; [150, 196, 232].forEach(x=>ex.fillRect(x, 50, 10, 24));   // warm lamps for sparkle
    const envT = new THREE.CanvasTexture(envC); envT.mapping = THREE.EquirectangularReflectionMapping; envT.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(envT).texture; pm.dispose(); envT.dispose();
    const M = (c, e, ei, metal, rough) => new THREE.MeshStandardMaterial({ color:c, emissive:e, emissiveIntensity:ei, metalness:metal,
      roughness:rough, envMap:env, envMapIntensity:1.6, vertexColors:true, transparent:true });
    const goldF = M(0xFFC75A, 0x5A3200, .35, 1, .22), goldS = M(0xC88A2E, 0x3A1E00, .25, 1, .38);   // polished face, brushed sides
    const cyanF = M(0xFFE2A8, 0x4A2E08, .3, 1, .25),  cyanS = M(0xB07A34, 0x2A1600, .2, 1, .4);      // the small line: pale champagne gold
    const { glyphs, resolution } = font.data;
    // wordGap widens the space so the camera fits through it
    const line = (txt, size, depth, y, track, wordGap, mats, row) => {
      const adv = ch => (glyphs[ch] || glyphs['?']).ha * size / resolution + track + (ch === ' ' ? wordGap : 0);
      let x = -[...txt].reduce((w, ch)=>w + adv(ch), -track) / 2;
      for(const ch of txt){
        if(ch === ' '){ if(row === 0) TITLE.gap = x + adv(ch)/2; }
        else {
          const geo = new TextGeometry(ch, { font, size, depth, curveSegments:5, bevelEnabled:true, bevelThickness:depth*.3, bevelSize:size*.04, bevelSegments:3 });
          geo.computeBoundingBox(); const bb = geo.boundingBox;
          geo.translate(-(bb.min.x + bb.max.x)/2, -size/2, -depth/2);   // each letter spins around its own centre
          // title-gold shading: bright at the top of each letter, deep amber at the foot, a light band just above the middle
          const pos = geo.attributes.position, col = new Float32Array(pos.count*3);
          for(let v=0; v<pos.count; v++){ const ny = (pos.getY(v) + size/2) / size, band = Math.exp(-(((ny - .62)/.1)**2))*.25;
            const k = .5 + .5*ny + band; col[v*3] = k; col[v*3+1] = k*(.86 + .14*ny); col[v*3+2] = k*(.7 + .3*ny); }
          geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
          const m = new THREE.Mesh(geo, mats), home = new THREE.Vector3(x + (adv(ch)-track)/2, y, 0);
          m.position.copy(home); TITLE.g.add(m); TITLE.letters.push({ m, home, row, k:TITLE.letters.filter(l=>l.row===row).length });
          TITLE.w = Math.max(TITLE.w, Math.abs(home.x)*2 + size);
        }
        x += adv(ch);
      }
    };
    line('SIHINA VILLA', .52, .2, TITLE.row0, .05, .5, [goldF, goldS], 0);
    line('PROUDLY PRESENTS', .17, .06, -.2, .07, 0, [cyanF, cyanS], 1);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1, .025, .025), Object.assign(M(0xFFC75A, 0x6A3C00, .5, 1, .2), { vertexColors:false }));
    bar.position.y = .08; TITLE.g.add(bar); TITLE.line = bar;   // gold rule between the lines, drawn out from the middle
    TITLE.ready = true;
  }catch(e){ /* no font: the intro runs without the title */ }
})();
const backOut = t => { const c = 1.9; return 1 + (c+1)*(t-1)**3 + c*(t-1)**2; };
// t = seconds since the title shot began: the big letters fly in one by one, spinning, then the small line rises in
function titleUpdate(t, fade = 1){   // fade: 1 → 0 fades the whole title out
  TITLE.g.visible = true;
  for(const L of TITLE.letters){
    const p = Math.min(1, Math.max(0, (t - .2 - L.row*.9 - L.k*(L.row ? .035 : .08)) / (L.row ? .45 : .7)));
    const q = 1 - p;
    L.m.position.set(L.home.x, L.home.y + (L.row ? -.25*q : .9*q), L.home.z + 2.2*q*(1-L.row));
    L.m.rotation.set(L.row ? 0 : -q*1.2, L.row ? 0 : q*Math.PI*1.5, 0);
    L.m.scale.setScalar(Math.max(.001, L.row ? p : backOut(p)));
    L.m.visible = p > 0;
  }
  const show = Math.min(1, Math.max(0, (t - .15) / .5)) * fade;
  TITLE.letters.forEach(L=>L.m.material.forEach(m=>{ m.opacity = show; }));
  if(TITLE.line){ const p = Math.min(1, Math.max(0, (t - 1.1) / .6)); TITLE.line.scale.x = Math.max(.001, ease(p) * TITLE.w * .8); TITLE.line.material.opacity = fade; }
}

/* --- intro fly-through: one continuous camera move (no stops until the end), like a game's opening shot:
   bird's-eye down to the Christmas tree, a quick turn round it, then backwards across the hall and into the
   entrance corridor, through the gap between 'SIHINA' and 'VILLA', settling at START looking at the title --- */
let intro = null;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// time → curve position: a monotone cubic through the key times, so the speed changes smoothly and never drops to
// zero between the first and the last key (Fritsch-Carlson; slope 0 at both ends = a soft start and a soft landing)
function timeMap(times, u = times.map((_, k) => k / (times.length - 1))){
  const n = times.length, h = [], dl = [], m = new Array(n).fill(0);
  for(let k = 0; k < n - 1; k++){ h[k] = times[k+1] - times[k]; dl[k] = (u[k+1] - u[k]) / h[k]; }
  for(let k = 1; k < n - 1; k++){ const w1 = 2*h[k] + h[k-1], w2 = h[k] + 2*h[k-1]; m[k] = (w1 + w2) / (w1/dl[k-1] + w2/dl[k]); }
  return t => {
    if(t <= 0) return u[0]; if(t >= times[n-1]) return u[n-1];
    let k = 0; while(t > times[k+1]) k++;
    const s = (t - times[k]) / h[k], s2 = s*s, s3 = s2*s;
    return (2*s3 - 3*s2 + 1)*u[k] + (s3 - 2*s2 + s)*h[k]*m[k] + (-2*s3 + 3*s2)*u[k+1] + (s3 - s2)*h[k]*m[k+1];
  };
}
// the path depends on the screen shape (the phone map goes fullscreen right after the click), so it is rebuilt if it changes
function introShots(aspect){
  const ov = overviewView();
  const S = V3(START.x, EYE, START.z), X = V3(1, 0, 0), T = tree.position;
  const at = (k, y) => S.clone().addScaledVector(X, k).setY(y);          // on the corridor line, k m in from START
  // the title stands square in the entrance corridor, 3 m in from START, facing START; the gap between the two
  // words sits on the corridor's middle line. It fits the corridor and the screen.
  const D = 3, span = 2 * Math.tan(THREE.MathUtils.degToRad(walkFov()/2)) * aspect, W = (TITLE.w || 4.9);
  const s = Math.min(.7, 3.2 / W, D * span * .62 / W);
  const P = at(D, 1.78 - TITLE.row0*s);
  TITLE.g.position.copy(P); TITLE.g.rotation.set(0, -Math.PI/2, 0); TITLE.g.scale.setScalar(s); TITLE.g.updateMatrixWorld(true);
  const off = TITLE.g.localToWorld(V3(TITLE.gap, TITLE.row0, 0)).sub(P); off.y = 0;
  TITLE.g.position.sub(off); TITLE.g.updateMatrixWorld(true);
  const gap = TITLE.g.localToWorld(V3(TITLE.gap, TITLE.row0, 0));
  // the backward move goes on past START, out of the door and lands in the lift lobby (BACK m behind START); the walk starts there
  const BACK = START.x - ent.position.x + LOBBY.d*.43, E = at(-BACK, EYE);   // out through the door, into the middle of the lift lobby
  const mid = TITLE.g.localToWorld(V3(0, .1, 0)), endYaw = Math.atan2(-(mid.x - E.x), -(mid.z - E.z));
  // round the tree: d points from START toward the tree, side 90° from it toward the sitting area
  const d = V3(T.x - S.x, 0, T.z - S.z).normalize(), side = V3(-d.z, 0, d.x);
  const near = (a, b, y) => V3(T.x, 0, T.z).addScaledVector(side, a).addScaledVector(d, b).setY(y);
  const T0 = near(3.6, -1.4, 2.3), treeLook = T.clone().setY(2.1);
  // keys: [time, camera, look], 10 s in all: fast down and round the tree, calmer on the way back. While going backwards the camera looks the other way from where it moves.
  const K = [
    [ 0,    V3(...ov.pos),                                      V3(...ov.target) ],
    [ 1.2,   T0.clone().add(V3(0, 6, 0)).addScaledVector(side, 2), treeLook.clone().setY(1) ],
    [ 1.9,   T0,                                                 treeLook ],
    [ 2.4,  near(1.2, -3.1, 2.05),                              treeLook ],            // the quick turn round the tree
    [ 2.95, S.clone().addScaledVector(d, 11.6).setY(1.9),       null ],               // backing away from here on
    [ 4.2,  V3(-1.3, 1.85, -8.95),                              null ],
    [ 5.5,  at(6.9, 1.8),                                       null ],
    [ 6.6,  at(4.8, (1.8 + gap.y)/2),                           null ],
    [ 7.4,  gap.clone(),                                        null ],               // through the gap
    [ 8.2,  at(1.3 - BACK*.55, (gap.y + EYE)/2),                mid ],
    [ 9,    at(.35 - BACK*.85, EYE),                            mid ],
    [ 10,   E.clone(),                                          mid ],
  ];
  K.forEach((k, i) => {   // looking back along the path: from the next key toward the previous one, 6 m out
    if(k[2]) return;
    const dir = K[i-1][1].clone().sub(K[i+1][1]).setY(0).normalize();
    k[2] = k[1].clone().addScaledVector(dir, 6).setY(1.7);
  });
  const curve = i => { const c = new THREE.CatmullRomCurve3(K.map(k => k[i])); c.curveType = 'centripetal'; return c; };
  // the camera moves by distance along its path (so its speed only changes as the key times say, smoothly), the
  // look point follows the same keys
  const pc = curve(1), tc = curve(2), seg = 60; pc.arcLengthDivisions = (K.length - 1) * seg;
  const lens = pc.getLengths(), L = lens[lens.length - 1];
  return { endYaw, end:E.clone().setY(START.y), pc, tc, L, at:timeMap(K.map(k => k[0]), K.map((_, i) => lens[i * seg] / L)),
           dur:K[K.length-1][0], treeT:K[2][0], passT:K[8][0] };
}
// The first time the camera comes down inside (near the tree) the indoor walls, the window views and the title would be
// drawn for the first time: their shaders compile and their pictures go to the GPU right then, and the fly-through
// stuck for a moment. Do that work once beforehand (when the map comes on screen, or at the latest on "Enter").
let warmed = false;
function prewarm(){
  if(warmed) return; warmed = true;
  const wv = walkOnly.visible, sv = snow.visible, tv = TITLE.g.visible;
  walkOnly.visible = snow.visible = true; if(TITLE.ready) TITLE.g.visible = true;
  scene.traverse(o=>{ const ms = !o.material ? [] : Array.isArray(o.material) ? o.material : [o.material];
    for(const m of ms) for(const k of ['map', 'alphaMap', 'emissiveMap', 'envMap']) if(m[k] && m[k].isTexture) renderer.initTexture(m[k]); });
  try { renderer.compile(scene, camera); } catch(e){}
  walkOnly.visible = wv; snow.visible = sv; TITLE.g.visible = tv;
}
const HOLD = 2.5;   // seconds the camera rests at START on the "SIHINA VILLA / PROUDLY PRESENTS" title before it fades
function startIntro(){
  const aspect = camera.aspect || 1.5;
  prewarm();
  intro = { t:0, heard:new Set(), titled:TITLE.ready, aspect, roll:0, yaw:null, look:null, ...introShots(aspect) };
  mode = 'intro'; controls.enabled = false; fly = null;
  mapFrame.classList.remove('walking'); mapFrame.classList.add('intro');   // no skip on purpose: it is short; the buttons hide meanwhile
}
const _look = new THREE.Vector3();
function introUpdate(dt){
  if(needTurn()) dt = 0;   // phone still upright: the fly-through waits until it is turned sideways
  intro.t += dt;
  if(Math.abs(camera.aspect - intro.aspect) > .02){ intro.aspect = camera.aspect; Object.assign(intro, introShots(camera.aspect)); }
  const t = Math.min(intro.t, intro.dur), a = intro.at(t), end = intro.dur, fin = intro.dur + HOLD;   // the camera stops at end, the title stays until fin
  camera.position.copy(intro.pc.getPointAt(a)); intro.tc.getPoint(intro.pc.getUtoTmapping(a), _look);
  // the look point glides after its goal (a camera operator, not a robot); it catches up by the end
  if(!intro.look) intro.look = _look.clone(); else intro.look.lerp(_look, Math.min(1, dt * (t > end - 1.2 ? 10 : 7)));
  camera.lookAt(intro.look); _look.copy(intro.look);
  // a little bank into the turns, like a camera on a crane (eases back to level)
  const yaw = Math.atan2(_look.x - camera.position.x, _look.z - camera.position.z);
  if(intro.yaw !== null && dt > 0){
    let dy = yaw - intro.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const want = Math.max(-.09, Math.min(.09, dy / dt * .035)) * (camera.position.y < 6 ? 1 : 0);
    intro.roll += (want - intro.roll) * Math.min(1, dt * 4);
  }
  intro.yaw = yaw; camera.rotateZ(intro.roll * Math.max(0, Math.min(1, (end - t) / 1)));
  // fov: 45 from above, 55 at the tree and on the way back, then into the walking fov at START
  const smooth = (a, b, x) => { const p = Math.min(1, Math.max(0, (x - a) / (b - a))); return p*p*(3 - 2*p); };
  camera.fov = 45 + 10*smooth(0, intro.treeT, t) + (walkFov() - 55)*smooth(intro.passT + .2, end, t); camera.updateProjectionMatrix();
  const h = Math.min(1, Math.max(0, (camera.position.y - EYE) / 30));   // fog follows the height: far when high, close inside
  scene.fog.near = 18 + 82*h; scene.fog.far = 70 + 190*h;
  walkOnly.visible = camera.position.y < CEIL - .4; snow.visible = !walkOnly.visible; entSky.visible = !walkOnly.visible;
  // the letters fly in as the camera backs through the gap and fade at the end; room labels step aside meanwhile
  const tt = t - intro.passT;
  for(const [at, name] of [[0, 'wind'], [intro.treeT - .2, 'bells'], [intro.passT - .5, 'title']]) if(t >= at && !intro.heard.has(name)){ intro.heard.add(name); sfx(name); }
  if(intro.titled && tt > -.05) titleUpdate((intro.t - intro.passT) * 1.5, Math.min(1, Math.max(0, (fin - intro.t) / .6)));
  else TITLE.g.visible = false;
  labelRenderer.domElement.style.opacity = String(Math.max(1 - smooth(0, intro.treeT*.7, t), smooth(fin - .3, fin, intro.t)));
  if(intro.t >= fin) endIntro();
}
function endIntro(){
  if(!intro) return; const { end, endYaw } = intro; intro = null; mapFrame.classList.remove('intro');
  TITLE.g.visible = false; labelRenderer.domElement.style.opacity = '';
  player.pos.copy(end || START); player.yaw = endYaw ?? -Math.PI/2; player.pitch = -.06;
  setMode('walk'); fpHint();
  if(huntPending){ huntPending = false; Quiz && Quiz.panel(); }
}

/* --- picking: zones + floor --- */
const pickers = [];
function addPicker(name, centre, sx, sz, h=2.6){
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), new THREE.MeshBasicMaterial({visible:false}));
  m.position.set(centre.x, h/2, centre.z); m.userData.zone = name; scene.add(m); pickers.push(m);
}
PLAN.forEach(r=>{ const { c, sx, sz } = zoneBox(r); addPicker(r.id, c, sx, sz); });
addPicker('tree', tree.position, 4.2, 4.2, 5.5);
addPicker('entrance', ent.position.clone().add(new THREE.Vector3(1.6,0,0)), 3.4, 3.8);
const floorPlane = new THREE.Plane(new THREE.Vector3(0,1,0), 0);
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), _hit = new THREE.Vector3();
function setRay(e){ const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1); ray.setFromCamera(ndc, camera); }
function pick(e){ setRay(e); const hit = ray.intersectObjects(pickers, false)[0]; return hit ? hit.object.userData.zone : null; }

let down = null;
// Laptop: no click needed to turn. Rest the mouse near the left / right edge of the map and the view turns that way
// (faster nearer the edge), like looking around in a game. The middle of the screen is a dead zone.
const edge = { x:0 };   // -1..1 turn speed from the mouse position (0 = no turn)
const EDGE_DEAD = .5;
function edgeFrom(e){
  if(e.pointerType !== 'mouse' || mode !== 'walk' || !entered){ edge.x = 0; return 0; }
  const r = renderer.domElement.getBoundingClientRect(), nx = ((e.clientX-r.left)/r.width)*2-1, ny = (e.clientY-r.top)/r.height;
  const a = Math.abs(nx);
  edge.x = a > EDGE_DEAD && ny > .12 && ny < .82 ? Math.sign(nx) * Math.min(1, (a-EDGE_DEAD)/(1-EDGE_DEAD-.04)) : 0;   // skip the button rows top + bottom
  return edge.x;
}
renderer.domElement.addEventListener('pointerleave', ()=>{ edge.x = 0; });
let turnTo = null;      // tap / click: turn smoothly toward that spot
renderer.domElement.addEventListener('pointerdown', e=>{
  if(mode==='intro' || down) return;                                 // one finger looks; a second finger is ignored
  if(meet && !meet.on){ meetEnd(); return; }                         // a tap skips your double's little film
  down = { id:e.pointerId, x:e.clientX, y:e.clientY, lx:e.clientX, ly:e.clientY, moved:0 }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch(_){}
});
renderer.domElement.addEventListener('pointermove', e=>{
  if(down){
    if(e.pointerId !== down.id) return;
    down.moved = Math.max(down.moved, Math.hypot(e.clientX-down.x, e.clientY-down.y));
    if(mode==='walk' && down.moved>4){ // mouse / swipe look
      const k = e.pointerType==='touch' ? 1.5 : 1;
      player.yaw   -= (e.clientX-down.lx)*.0042*k;
      player.pitch  = Math.max(-.65, Math.min(.5, player.pitch - (e.clientY-down.ly)*.0035*k));
      walkTo = walkTo && walkTo.teleport ? walkTo : null;
    }
    down.lx = e.clientX; down.ly = e.clientY; return;
  }
  const ex = edgeFrom(e);
  if(e.pointerType==='mouse') renderer.domElement.style.cursor = mode==='walk' ? (ex ? (ex < 0 ? 'w-resize' : 'e-resize') : pick(e) || riverHit() || fpHit() || posterHit() || tabHit() || exhibitHit() ? 'pointer' : 'crosshair') : (pick(e) ? 'pointer' : 'grab');
});
const endDown = e=>{ if(down && e.pointerId===down.id) down = null; };
renderer.domElement.addEventListener('pointercancel', endDown);
renderer.domElement.addEventListener('pointerup', e=>{
  if(!down || e.pointerId!==down.id) return; const moved = down.moved; down = null;
  if(moved > 6) return;
  if(quizMarkers.length && (mode==='walk' || mode==='map')){   // touched a hidden quiz card?
    setRay(e); const id = quizHit();
    if(id) return quizGo(id);
  }
  if(mode==='map'){ const z = pick(e); if(z) goTo(z); return; }
  if(mode!=='walk') return;
  // walk mode (since 16 Dec no jumping on a tap): tap / click a person = walk up to them and talk; tap / click the floor
  // = walk there, round the walls if needed (navPath); anywhere else (a wall, up high) turns you toward it
  setRay(e);
  if(fpHit()){ if(convo) closeTalk(); fpOpen(); return; }
  if(posterHit()){ if(convo) closeTalk(); walkTo = null; keys.clear(); joy.reset(); Quiz.news(); return; }
  if(tabHit()){ if(convo) closeTalk(); walkTo = null; keys.clear(); joy.reset(); Quiz.wall(); return; }
  const river = riverHit(), who = charHit(river ? .04 : .16);   // someone in front of the painting: only a tap right on them counts
  if(who){ if(convo) closeTalk(); walkPlayerTo(who.b.g.position, who); return; }
  const exh = exhibitHit(); if(exh){ if(convo) closeTalk(); walkTo = null; keys.clear(); joy.reset(); WR.exhibit(exh); return; }   // the museum
  const d = ray.ray.direction, want = Math.atan2(-d.x, -d.z);
  if(river){ if(convo) closeTalk(); walkTo = null; turnTo = want; toast(RIVER.text, 12000); voicePlay({ name:'painting' }, RIVER.text, .5); return; }
  if(ray.ray.intersectPlane(floorPlane, _hit) && Math.abs(_hit.x) < FLOOR_W/2 && Math.abs(_hit.z) < FLOOR_D/2){
    const fx = _hit.x-player.pos.x, fz = _hit.z-player.pos.z;
    if(clearSight(player.pos, new THREE.Vector3(_hit.x - fx*.05, 0, _hit.z - fz*.05), [.4])){ turnTo = null; walkTo = { teleport:false, pos:new THREE.Vector3(_hit.x,0,_hit.z) }; return; }
    if(walkPlayerTo(_hit)) return;
  }
  walkTo = null; turnTo = want;
});
// the party character under the tap / click (the ray passing within .4 m of their body line), nearest first
const _s0 = new THREE.Vector3(), _s1 = new THREE.Vector3(), _onRay = new THREE.Vector3();
function charHit(near = .16){
  let best = null, bestD = 30;
  for(const c of chars){
    if(c.hidden || c.leaving || !c.b.g.visible || (c.lieK > 0 && !c.out)) continue;   // let sleepers sleep
    const p = c.b.g.position, h = 1.75 * c.b.g.scale.y;
    _s0.set(p.x, p.y + .15, p.z); _s1.set(p.x, p.y + h, p.z);
    if(c.out){ _s0.y = .15; _s1.set(p.x + c.out.dir.x*h, .15, p.z + c.out.dir.z*h); }   // flat on the floor
    if(ray.ray.distanceSqToSegment(_s0, _s1, _onRay) > near) continue;
    const d = _onRay.distanceTo(ray.ray.origin); if(d < bestD){ bestD = d; best = c; }
  }
  return best;
}
// walk the player to a floor spot along the walk grid (round walls, through doors); talkWith = talk to them on arrival
function walkPlayerTo(pos, talkWith){
  if(talkWith && isDJ(talkWith)) pos = new THREE.Vector3(DJ_BOX.c.x, 0, DJ_BOX.c.z - 1.2);   // the DJ: to the front of the decks
  const path = navPath(player.pos, pos);
  if(!path && !talkWith) return false;
  turnTo = null; walkTo = { teleport:false, pos:new THREE.Vector3(pos.x, 0, pos.z), path, pi:0, talkWith };
  return true;
}

/* --- keyboard (when the map has focus) --- */
mapFrame.tabIndex = 0;
mapFrame.addEventListener('pointerenter', ()=>{ if(!isTouch && document.activeElement?.id !== 'me-name') mapFrame.focus({preventScroll:true}); });   // not while typing your name
const keys = new Set();
const NAV = ['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','shift','q','e','+','=','-'];
mapFrame.addEventListener('keydown', e=>{
  const k=e.key.toLowerCase();
  if(Quiz && Quiz.isOpen()){   // quiz pop-up: 1–4 picks an answer, Esc closes; no walking meanwhile
    if(k==='escape') Quiz.close(); else if(/^[1-4]$/.test(k) && Quiz.view()==='q') Quiz.chooseAt(+k-1);
    return;
  }
  if(meet && !meet.on){ e.preventDefault(); meetEnd(); return; }   // any key skips your double's little film
  if(talkKey(k)){ e.preventDefault(); return; }   // talking to someone (T / Enter, 1-3, Esc)
  if(k==='escape' && mapFrame.classList.contains('full')){ setFull(false); return; }
  if(mode==='intro'){ if(NAV.includes(k) || k===' ' || k==='enter') e.preventDefault(); return; }
  if(k==='v' && mode==='walk'){ e.preventDefault(); setView(!view3, true); return; }   // first / third person
  if(NAV.includes(k)){ e.preventDefault(); keys.add(k); if(k!=='shift') walkTo=null; fly=null; }
});
mapFrame.addEventListener('keyup', e=>keys.delete(e.key.toLowerCase()));
mapFrame.addEventListener('blur', ()=>keys.clear());

/* --- phone joystick: drag the knob to walk (strafe sideways), swipe the scene to look --- */
const joy = { x:0, y:0, on:false };
{ const joyEl = document.getElementById('joystick'), knob = joyEl.querySelector('.knob'); let joyId = null;
  const move = e=>{ const r = joyEl.getBoundingClientRect(), R = r.width/2;
    let x = (e.clientX - r.left - R)/R, y = (e.clientY - r.top - R)/R; const m = Math.hypot(x,y);
    if(m > 1){ x/=m; y/=m; }
    joy.x = m < .15 ? 0 : x; joy.y = m < .15 ? 0 : y;
    knob.style.transform = `translate(${x*R*.6}px, ${y*R*.6}px)`; };
  joyEl.addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); if(mode==='intro') return; joyId = e.pointerId; try { joyEl.setPointerCapture(e.pointerId); } catch(_){} joy.on = true; walkTo = null; move(e); });
  joyEl.addEventListener('pointermove', e=>{ if(e.pointerId===joyId) move(e); });
  joy.reset = ()=>{ joyId = null; joy.on = false; joy.x = joy.y = 0; knob.style.transform = ''; };
  ['pointerup','pointercancel'].forEach(ev=>joyEl.addEventListener(ev, e=>{ if(e.pointerId===joyId) joy.reset(); }));
}

const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _off = new THREE.Vector3();
// footsteps: one every .8 m really walked (not while gliding to a room)
const stepAt = { x:0, z:0, d:0 };
function stepSound(){
  const d = Math.hypot(player.pos.x - stepAt.x, player.pos.z - stepAt.z); stepAt.x = player.pos.x; stepAt.z = player.pos.z;
  if((walkTo && walkTo.teleport) || d > .8) return;
  if((stepAt.d += d) > .8){ stepAt.d = 0; sfx('step'); }
}
// sounds of the places near you: glasses in the bar, water in the washrooms, snoring at the bean bags. Quiet while someone talks.
const nextSound = { clink:0, water:0, snore:0 };
function placeSounds(t){
  if(mode !== 'walk' || convo || (Quiz && Quiz.isOpen())) return;
  const p = player.pos, far = (b, m) => 1 - Math.hypot(Math.max(0, Math.abs(p.x - b.c.x) - b.sx/2), Math.max(0, Math.abs(p.z - b.c.z) - b.sz/2)) / m;   // 1 inside, 0 m metres away
  const play = (name, k, gap) => { if(k > 0 && t > nextSound[name]){ nextSound[name] = t + gap; sfx(name, k*k); } };
  play('clink', far(zb('bar'), 3), 2 + Math.random()*4);
  play('water', Math.max(far(zb('washM'), 2.5), far(zb('washF'), 2.5)), 5 + Math.random()*4);
  let s = 0; for(const c of chars) if(c.home.lie && c.lieK > .9) s = Math.max(s, 1 - Math.hypot(p.x - c.b.g.position.x, p.z - c.b.g.position.z) / 7);   // snoring: only while asleep
  play('snore', s, 3.6);
}
function walkUpdate(dt){
  if(meet){   // meeting your double: no walking while they talk (you turn to them, two-shot) nor during their little film
    walkTo = null; turnTo = null;
    if(meet.on){ meet.k = Math.min(1, meet.k + dt/.8); player.yaw += angDiff(player.yaw, yawTo(player.pos, meet.c.b.g.position))*Math.min(1, dt*5); }
    else meetFilm(dt);
    if(meet) applyWalkCamera(dt);
    return;
  }
  // keyboard
  const run = keys.has('shift') ? RUN : WALK;
  if(keys.has('arrowleft') || keys.has('q')) player.yaw += TURN*dt;
  if(keys.has('arrowright')|| keys.has('e')) player.yaw -= TURN*dt;
  const busy = (Quiz && Quiz.isOpen()) || convo || down;
  if(edge.x && !busy && !(walkTo && walkTo.teleport)){ player.yaw -= edge.x * TURN * .85 * dt; turnTo = null; }   // mouse resting near an edge
  if(turnTo !== null){ const a = angDiff(player.yaw, turnTo); player.yaw += a*Math.min(1, dt*6); if(Math.abs(a) < .01 || walkTo || joy.on) turnTo = null; }
  let f = 0, sd = 0, mag = 1;
  if(keys.has('arrowup') || keys.has('w')) f += 1;
  if(keys.has('arrowdown')|| keys.has('s')) f -= 1;
  if(keys.has('d')) sd += 1; if(keys.has('a')) sd -= 1;
  if(joy.on && (joy.x || joy.y)){ f = -joy.y; sd = joy.x; mag = Math.min(1, Math.hypot(f, sd)) * 1.2; }
  if(f || sd){
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const len = Math.hypot(f, sd);
    step((fx*f + -fz*sd)/len*run*mag*dt, (fz*f + fx*sd)/len*run*mag*dt);
  }
  // click-to-walk / go-to-zone
  if(walkTo){
    if(walkTo.teleport){
      walkTo.t = Math.min(1, walkTo.t + dt*.9);
      const e = ease(walkTo.t);
      player.pos.lerpVectors(walkTo.from, walkTo.pos, e);
      player.yaw = walkTo.yaw0 + angDiff(walkTo.yaw0, walkTo.yaw1)*e;
      player.pitch = walkTo.pitch0 + (-.12 - walkTo.pitch0)*e;
      if(walkTo.t>=1) walkTo = null;
    } else {
      const w = walkTo, c = w.talkWith;
      if(c){   // going to talk to someone: they wait for you (charsUpdate); start once close
        const cp = c.b.g.position, cd = Math.hypot(cp.x-player.pos.x, cp.z-player.pos.z);
        if(!isDJ(c)) w.pos.set(cp.x, 0, cp.z);
        if(c.hidden){ walkTo = null; }
        else if(isDJ(c) ? cd < 2.35 && player.pos.z < DJ_BOX.c.z : cd < 1.5){   // the DJ: over the decks
          walkTo = null; turnTo = Math.atan2(-(cp.x-player.pos.x), -(cp.z-player.pos.z)); if(!convo) openTalk(c); }
      }
      if(walkTo){
        const onPath = w.path && w.pi < w.path.length, tgt = onPath ? w.path[w.pi] : w.pos;
        const dx = tgt.x-player.pos.x, dz = tgt.z-player.pos.z, d = Math.hypot(dx,dz);
        const want = Math.atan2(-dx,-dz); player.yaw += angDiff(player.yaw, want)*Math.min(1, dt*6);
        if(d < .3){ if(onPath) w.pi++; else walkTo = null; }
        else if(!step(dx/d*Math.min(d, WALK*1.4*dt), dz/d*Math.min(d, WALK*1.4*dt))){ if(onPath) w.pi++; else walkTo = null; }   // bumped: next corner, or stop
      }
    }
  }
  stepSound();
  quizProximity();
  applyWalkCamera(dt);
  const where = zoneAt(player.pos.x, player.pos.z);
  if(whereEl.textContent !== where) whereEl.textContent = where;
}
function mapUpdate(dt){
  if(keys.size){
    const speed = Math.max(6, camera.position.distanceTo(controls.target)*.9) * dt;
    camera.getWorldDirection(_fwd); _fwd.y=0; _fwd.normalize(); _right.crossVectors(_fwd, camera.up).normalize();
    const mv = new THREE.Vector3();
    if(keys.has('arrowup')||keys.has('w')) mv.add(_fwd); if(keys.has('arrowdown')||keys.has('s')) mv.sub(_fwd);
    if(keys.has('arrowright')||keys.has('d')) mv.add(_right); if(keys.has('arrowleft')||keys.has('a')) mv.sub(_right);
    if(mv.lengthSq()){ mv.normalize().multiplyScalar(speed); camera.position.add(mv); controls.target.add(mv); lastView = null; }
    if(keys.has('q')||keys.has('e')){ _off.subVectors(camera.position, controls.target).applyAxisAngle(new THREE.Vector3(0,1,0),(keys.has('q')?1:-1)*1.4*dt); camera.position.copy(controls.target).add(_off); lastView = null; }
  }
  if(fly){ fly.t=Math.min(1,fly.t+dt*.8); const e=ease(fly.t); camera.position.lerpVectors(fly.fromP,fly.toP,e); controls.target.lerpVectors(fly.fromT,fly.toT,e); if(fly.t>=1) fly=null; }
  controls.update();
  const t = controls.target, mx = FLOOR_W/2, mz = FLOOR_D/2;
  const cx = Math.min(mx, Math.max(-mx, t.x)), cz = Math.min(mz, Math.max(-mz, t.z));
  if(cx!==t.x || cz!==t.z){ camera.position.x += cx-t.x; camera.position.z += cz-t.z; t.x=cx; t.z=cz; }
}
controls.addEventListener('start',()=>{ fly=null; lastView=null; });

/* --- labels + bobble heads: fade with distance, hide behind walls, never overlap, heads scale with zoom --- */
const labelObjs = [];
scene.traverse(o=>{ if(o.isCSS2DObject) labelObjs.push({ o, el:o.element, head:o.element.querySelector('.hs'), room:o.parent && o.parent.userData.room, w:0, h:0, op:1, lastOp:-1 }); });
const occRay = new THREE.Raycaster(), _lp = new THREE.Vector3(), _sp = new THREE.Vector3(), _dir = new THREE.Vector3();
function applyLabelText(){
  const narrow = host.clientWidth < 600;
  labelObjs.forEach(L=>{ const d = L.el.dataset; if(!d.full) return; const txt = narrow ? d.short : d.full; if(L.el.textContent !== txt){ L.el.textContent = txt; L.w = 0; } });
}
const SHOW_LABELS = false;   // the floating room names (VIP ROOM 2, XMAS TREE...) are off on purpose; true = back
function updateLabels(){
  if(!SHOW_LABELS){ labelObjs.forEach(L=>{ if(!L.el.classList.contains('shy-bubble')) L.o.visible = false; }); return; }   // the washroom bubble stays: washUpdate shows it
  const W = host.clientWidth, H = host.clientHeight, walking = mode==='walk', items = [];
  for(const L of labelObjs){
    L.o.getWorldPosition(_lp);
    const camD = camera.position.distanceTo(_lp);
    let op = 1, s = 1;
    if(L.head){ s = Math.max(.32, Math.min(1, 10/camD)); L.head.style.transform = `scale(${s.toFixed(3)})`; }
    if(walking){
      const d = Math.hypot(_lp.x-player.pos.x, _lp.z-player.pos.z), near = L.head ? 15 : 14;
      op = d<near ? 1 : d>near+5 ? 0 : 1-(d-near)/5;
      if(op > 0){   // hidden behind a wall? (a room's own walls don't count: its label is a sign on top)
        _dir.subVectors(_lp, camera.position).normalize(); occRay.set(camera.position, _dir); occRay.far = camD - .35;
        if(occRay.intersectObjects(occluders, false).some(h=>h.object.userData.room===undefined || h.object.userData.room!==L.room)) op = 0;
      }
    }
    if(op > 0){
      _sp.copy(_lp).project(camera);
      if(_sp.z < -1 || _sp.z > 1) op = 0;
      else {
        // heads only claim their middle in bird's-eye, so a small head can sit next to its zone label
        if(!L.w){ L.w = L.head ? 88 : L.el.offsetWidth; L.h = L.head ? 88 : L.el.offsetHeight; }
        if(L.head && !walking) s *= .45;
        items.push({ L, prio: walking ? camD : (L.head ? 1000 : 0) + camD,
          r:{ x:(_sp.x+1)/2*W, y:(1-_sp.y)/2*H, w:L.w*s, h:L.h*s } });
      }
    }
    L.op = op;
  }
  // nearest / most important first; anything that would overlap an already placed label is hidden
  items.sort((a,b)=>a.prio-b.prio);
  const placed = [];
  for(const it of items){ const r = it.r;
    if(placed.some(p=>Math.abs(p.x-r.x) < (p.w+r.w)/2+4 && Math.abs(p.y-r.y) < (p.h+r.h)/2+4)) it.L.op = 0; else placed.push(r); }
  for(const L of labelObjs){ const op = +L.op.toFixed(2); if(op !== L.lastOp){ L.el.style.opacity = op; L.el.classList.toggle('off', op < .2); L.lastOp = op; } }
}

/* --- club lights: beams sweep, pools follow, sparkles turn --- */
const _down = new THREE.Vector3(0,-1,0), _cdir = new THREE.Vector3();
function clubUpdate(t){
  clubLights.forEach(L=>{
    const a = t*(.45 + L.i*.12) + L.i*1.7;
    L.pool.position.x = Math.sin(a)*L.sx*.32; L.pool.position.z = Math.cos(a*1.3)*L.sz*.36;
    _cdir.subVectors(L.pool.position, L.cone.position); const len = _cdir.length(); _cdir.divideScalar(len);
    L.cone.quaternion.setFromUnitVectors(_down, _cdir); L.cone.scale.set(1, len, 1);
    L.pool.material.opacity = .28 + .2*(.5+.5*Math.sin(t*6 + L.i*2));
  });
  if(sparkles){ sparkles.rotation.y = t*.3; sparkles.material.opacity = .55 + .3*Math.sin(t*7); }
}


/* ================= OFFICE BUDDIES: realistic cartoon people (no real faces / photos) =================
   Human proportions (about 1.75 m, 7 heads tall): head with eyes + irises, brows, nose, lips, ears and a
   hair style (short, side part, beard, long, ponytail, bun); some wear glasses or a Santa hat.
   Clothes follow the dress code: men in blue / black shirts with collar, buttons, belt and dark trousers;
   women in red / black dresses with heels. Joints: hips, knees, shoulders, elbows, neck.
   Every body segment is ONE merged mesh with vertex colours (~11 draw calls a person) to stay phone-friendly.
   Extras here: a DJ, sleepers, and one shy person in each washroom. The named party characters (people/characters.js)
   are built with the same makeBuddy (ch: own clothes, hair, beard, build, accessories); see PARTY CHARACTERS below. */
const HIP_Y = .92;
const PERSON_MAT = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.6, emissive:0x2A1E18, emissiveIntensity:.6 });   // a little self-light so faces aren't lost in the dark
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pv = new THREE.Vector3(), _ps = new THREE.Vector3();
// one coloured, placed copy of a geometry (merged later)
function P(geo, color, pos=[0,0,0], scl=[1,1,1], rot=[0,0,0]){
  const g = geo.clone(); g.applyMatrix4(_pm.compose(_pv.fromArray(pos), _pq.setFromEuler(_pe.set(rot[0],rot[1],rot[2])), _ps.fromArray(scl)));
  const c = color instanceof THREE.Color ? color : new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n*3);
  for(let i=0;i<n;i++){ a[i*3]=c.r; a[i*3+1]=c.g; a[i*3+2]=c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a,3)); return g;
}
function M(parts, parent, material=PERSON_MAT){ const m = new THREE.Mesh(mergeGeometries(parts), material); m.castShadow = true; parent.add(m); parts.forEach(p=>p.dispose()); return m; }
function limb(r1, r2, len, seg=12){ const g = new THREE.CylinderGeometry(r1, r2, len, seg); g.translate(0, -len/2, 0); return g; }   // pivot at the top
const BG = {
  sph:new THREE.SphereGeometry(1,20,16), sphLo:new THREE.SphereGeometry(1,10,8), cube:new THREE.BoxGeometry(1,1,1),
  hemi:new THREE.SphereGeometry(1,20,10,0,Math.PI*2,0,Math.PI*.5),
  thigh:limb(.082,.062,.45), shin:limb(.06,.045,.43), upperArm:limb(.05,.042,.28), foreArm:limb(.041,.033,.25),
  sleeve:limb(.058,.054,.11), heel:limb(.013,.01,.06,6), cuff:new THREE.CylinderGeometry(.043,.043,.025,12),
  pelvis:new THREE.CapsuleGeometry(.13,.06,4,14), waist:new THREE.CapsuleGeometry(.13,.1,4,14), chest:new THREE.CapsuleGeometry(.155,.14,6,16),
  belt:new THREE.CylinderGeometry(.152,.152,.04,22), neck:new THREE.CylinderGeometry(.043,.05,.13,12),
  collar:new THREE.TorusGeometry(.056,.014,6,18), necklace:new THREE.TorusGeometry(.06,.005,4,20),
  skirt:new THREE.CylinderGeometry(.15,.29,.47,24), longHair:new THREE.CapsuleGeometry(.1,.2,4,14), lock:new THREE.CapsuleGeometry(.024,.15,3,8),
  tail:new THREE.CapsuleGeometry(.03,.16,3,8), thumb:new THREE.CapsuleGeometry(.011,.03,3,6),
  ring:new THREE.TorusGeometry(.025,.004,6,16), hat:new THREE.ConeGeometry(.115,.27,16), brim:new THREE.TorusGeometry(.1,.024,8,20),
  glass:new THREE.CylinderGeometry(.028,.023,.1,12), drink:new THREE.CylinderGeometry(.025,.021,.065,12),
  micH:new THREE.CylinderGeometry(.017,.012,.17,10), elfPoint:new THREE.ConeGeometry(.035,.09,4)
};
const SKINS = [0x8D5524, 0xA0663B, 0xC68642, 0x6B4226, 0xB07A4F, 0x7A4A2A];
const SKIN_TONES = { fair:0xE3B58C, wheat:0xC68642, brown:0x8D5524, dark:0x6B4226 };   // a character may pick one (characters.js `skin`)
const HAIRS = [0x1A1110, 0x2B1B14, 0x0E0A08, 0x3B2416];
const MEN_SHIRTS = [0x1D4ED8, 0x16181D, 0x1E3A8A, 0x2563EB, 0x0F2A6B];       // men: black & blue
const WOMEN_DRESSES = [0xB91C1C, 0x141418, 0xDC2626, 0x7F1D1D];              // women: black & red
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const CHEEK_MAT = glow(0xFF5C8A, 1.2);
const buddies = [];
// body shapes for the party characters (people/characters.js): w = width, h = height, belly, gym = broad chest
const BUILDS = { medium:{w:1,h:1}, 'tall-slim':{w:.9,h:1.07}, 'tall-big':{w:1.13,h:1.06,belly:1.15}, 'very-tall-gym':{w:1.1,h:1.1,gym:true},
  'medium-big':{w:1.16,h:1,belly:1.3}, short:{w:1,h:.92}, 'short-big':{w:1.15,h:.92,belly:1.3} };
// opts: woman, hat, glasses, drink (holds a glass in the right hand), hair (style index), ch (a party character: own look),
// elf (green elf costume + elf hat, men only), shades (sunglasses), mic (holds a microphone in the right hand)
const ELF_GREEN = 0x1E8C3A, ELF_RED = 0xD7263D;
function makeBuddy(i, { woman = i%2===1, hat = false, glasses = i%5===3, drink = false, hair = i, ch = null, elf = false, shades = false, mic = false } = {}){
  const C = ch, has = k => !!C && C.extras.includes(k), bd = BUILDS[C && C.build] || BUILDS.medium;
  if(C){ woman = C.gender === 'f'; glasses = has('specs'); }
  if(elf){ woman = false; hat = true; }
  const skin = (C && SKIN_TONES[C.skin]) || SKINS[i % SKINS.length], hairC = C && +C.age[0] >= 5 ? 0x9C9893 : HAIRS[i % HAIRS.length];
  const top = elf ? ELF_GREEN : C && C.topColor ? new THREE.Color(C.topColor).getHex() : woman ? WOMEN_DRESSES[i % WOMEN_DRESSES.length] : MEN_SHIRTS[i % MEN_SHIRTS.length];
  const trousers = woman ? null : elf ? 0x187531 : C ? (C.pants === 'denim' ? 0x2F4A73 : 0x15151A) : (top === 0x16181D ? 0x1E2A44 : 0x15151A);
  const tee = !!C && C.top === 'tshirt', tucked = !C || !!C.tucked, shortSl = tee || (!!C && C.sleeves === 'short'), noSl = !!C && C.sleeves === 'none';   // none = arm-cut (sleeveless)
  const shoes = woman ? (top === 0x141418 ? 0xB91C1C : 0x141418) : elf ? 0x3A2414 : tee ? 0xE9E9E6 : 0x0B0B0B;   // T-shirt + denim: white sneakers
  const g = new THREE.Group(); scene.add(g);

  // legs: hip -> thigh (+ knee) -> knee joint -> shin -> shoe
  const legs = [], knees = [];
  [-1,1].forEach(s=>{
    const hj = new THREE.Group(); hj.position.set(s*.09, HIP_Y, 0); g.add(hj);
    if(C && C.skirt){ const sk = new THREE.Color(C.skirt).getHex(); if(s < 0) M([P(BG.skirt, sk, [0,.52,0], [.95,1.75,.8])], g); }   // a long skirt, down to the ankles
    M([P(BG.thigh, woman ? skin : trousers), P(BG.sphLo, woman ? skin : trousers, [0,-.45,0], [.062,.062,.062])], hj);
    const kj = new THREE.Group(); kj.position.y = -.45; hj.add(kj);
    const low = [P(BG.shin, woman ? skin : trousers)];
    if(woman){ low.push(P(BG.sph, shoes, [0,-.44,-.035], [.045,.035,.11]), P(BG.heel, shoes, [0,-.41,.06])); }
    else { low.push(P(BG.sph, shoes, [0,-.445,-.045], [.055,.045,.13]), P(BG.sph, 0x050505, [0,-.468,-.045], [.057,.014,.132])); }
    M(low, kj); legs.push(hj); knees.push(kj);
  });

  // upper body: pelvis, waist, chest, shoulders, neck + clothes details
  const up = new THREE.Group(); up.position.y = HIP_Y; g.add(up);
  const body = [];
  if(woman){
    body.push(P(BG.pelvis, top, [0,.02,0], [1.22,1,.9]), P(BG.skirt, C && C.skirt ? new THREE.Color(C.skirt).getHex() : top, [0,-.16,0]),
      P(BG.waist, top, [0,.2,0], [1,1,.84]), P(BG.chest, top, [0,.37,0], [1.08,1,.8]),
      P(BG.belt, i%2 ? 0xC9A227 : 0x0B0B0B, [0,.12,0], [.92,.5,.8]),
      P(BG.sph, skin, [0,.53,-.04], [.09,.05,.06]),                                              // neckline
      P(BG.necklace, 0xE8C25A, [0,.565,-.02], [1,1,1], [Math.PI/2-.35,0,0]));
    [-1,1].forEach(s=>body.push(P(BG.sph, top, [s*.172,.49,0], [.056,.05,.058])));
  } else {
    body.push(P(BG.pelvis, trousers, [0,.03,0], [1.2,1,.85]));
    if(tucked) body.push(P(BG.belt, 0x0B0B0B, [0,.1,0], [1.12,1,.82]), P(BG.cube, 0xC9A227, [0,.1,-.128], [.04,.03,.01]));   // belt + buckle
    else body.push(P(BG.belt, top, [0,.075,0], [1.16,2.6,.86]));                                  // untucked: the hem hangs over the belt
    body.push(P(BG.waist, top, [0,.21,0], [1.12,1,.8]), P(BG.chest, top, [0,.38,0], bd.gym ? [1.36,1.05,.84] : [1.22,1,.78]));
    if(bd.belly) body.push(P(BG.sph, top, [0,.19,-.045], [.155*bd.belly,.16,.14*bd.belly]));      // tummy
    if(tee) body.push(P(BG.collar, shade(top, 1.3), [0,.6,-.005], [.95,.95,1], [Math.PI/2,0,0]));  // crew neck
    else {
      body.push(P(BG.collar, shade(top, 1.35), [0,.59,-.005], [1.05,1,1], [Math.PI/2,0,0]));
      [.2,.3,.4,.5].forEach(y=>body.push(elf ? P(BG.sphLo, 0xE8C25A, [0,y,-.128], [.014,.014,.006])
        : P(BG.sphLo, top === 0xF2F2F2 ? 0x9AA3AD : 0xE8E8E8, [0,y,-.126], [.008,.008,.004])));   // buttons
    }
    if(elf){   // red pointed elf collar over the shoulders
      body.push(P(BG.sph, ELF_RED, [0,.545,0], [.2,.045,.15]));
      for(let k=0;k<7;k++){ const a = (k/6 - .5)*Math.PI*1.1; body.push(P(BG.elfPoint, ELF_RED, [Math.sin(a)*.15,.5,-Math.cos(a)*.115], [1,1,1], [Math.PI, a, 0])); }
    }
    if(C && C.pockets) [-1,1].forEach(s=>body.push(P(BG.cube, shade(top, 1.4), [s*.075,.44,-.12], [.065,.07,.008])));   // chest pockets
    if(has('necklace')) body.push(P(BG.necklace, 0xE8C25A, [0,.57,-.03], [1.1,1.1,1], [Math.PI/2-.3,0,0]));
    [-1,1].forEach(s=>body.push(P(BG.sph, top, [s*.2,.49,0], bd.gym ? [.075,.066,.072] : [.062,.056,.062])));
  }
  body.push(P(BG.neck, skin, [0,.63,0]));
  M(body, up);

  // head: skull, jaw, ears, eyes, brows, nose, lips, hair, glasses, hat
  const head = new THREE.Group(); head.position.y = .78; up.add(head);
  const lip = woman ? 0xA3243A : shade(skin, .62).lerp(new THREE.Color(0x8A3B3B), .35);
  const H = [
    P(BG.sph, skin, [0,0,0], [.105,.122,.112]), P(BG.sph, skin, [0,-.058,-.022], [.08,.068,.082]),
    P(BG.sph, shade(skin, .92), [0,-.012,-.106], [.016,.026,.02]),                               // nose
    P(BG.sph, lip, [0,-.05,-.098], [.026,.0075,.011]), P(BG.sph, lip, [0,-.059,-.096], [.022,.0085,.011])
  ];
  [-1,1].forEach(s=>{
    H.push(P(BG.sph, skin, [s*.104,0,.005], [.02,.032,.026]),                                     // ears
      P(BG.sph, 0xF7F7F2, [s*.037,.012,-.092], [.019,.014,.012]),                                 // eye white
      P(BG.sph, 0x3B2414, [s*.037,.012,-.102], [.0095,.0095,.005]),                               // iris
      P(BG.cube, hairC, [s*.038,.043,-.097], [.042,.009,.012], [0,0,s*-.12]));                    // brow
    if(woman) H.push(P(BG.cube, 0x111111, [s*.037,.026,-.1], [.03,.004,.006], [0,0,s*-.1]));     // lashes
  });
  const WOMAN_HAIR = { long:0, ponytail:1, bun:2 };   // party characters (ladies) pick their style in characters.js
  const style = woman && C && C.hair in WOMAN_HAIR ? WOMAN_HAIR[C.hair] : hair % 3;
  if(C && !woman){
    const hs = C.hair;
    if(hs === 'balding') H.push(P(BG.sph, hairC, [0,-.03,.05], [.112,.07,.088]));                 // sides + back only
    else {
      const thin = hs === 'combed';                                                               // combed back, low volume
      H.push(P(BG.hemi, hairC, [0,.005,.012], thin ? [.11,.116,.121] : [.113,.13,.122], [thin ? -.32 : -.2,0,0]));
      if(hs === 'wavy'){ H.push(P(BG.sph, hairC, [0,-.05,.06], [.124,.14,.1]));
        [-1,1].forEach(s=>H.push(P(BG.sph, hairC, [s*.102,-.065,.01], [.04,.09,.06])));
        [[-.05,.112,-.06],[.05,.12,-.035],[0,.13,.02],[-.07,.1,.04]].forEach(p=>H.push(P(BG.sphLo, hairC, p, [.05,.035,.05]))); }
      else if(hs === 'midlong'){ H.push(P(BG.sph, hairC, [0,-.06,.055], [.108,.12,.085]));
        [-1,1].forEach(s=>H.push(P(BG.sph, hairC, [s*.1,-.05,0], [.03,.08,.05]))); }
      else H.push(P(BG.sph, hairC, [0,-.01,.045], [.1,.1,.08]));                                   // short back
    }
    const bc = shade(hairC, .9);
    if(C.beard === 'full') H.push(P(BG.sph, bc, [0,-.09,-.03], [.1,.078,.09]), P(BG.sph, bc, [0,-.036,-.1], [.034,.009,.011]));
    else if(C.beard === 'short') H.push(P(BG.sph, bc, [0,-.085,-.035], [.088,.05,.08]), P(BG.sph, bc, [0,-.036,-.1], [.03,.008,.01]));
    else if(C.beard === 'trim') H.push(P(BG.sph, bc, [0,-.08,-.038], [.084,.04,.076]), P(BG.sph, bc, [0,-.036,-.1], [.026,.006,.009]));
    if(has('airpods')) [-1,1].forEach(s=>H.push(P(BG.sph, 0xFFFFFF, [s*.112,-.012,-.008], [.011,.017,.011])));
  } else if(!hat || woman){
    if(!(!woman && style === 2)) H.push(P(BG.hemi, hairC, [0,.005,.01], [.113,.13,.122], [-.2,0,0]));   // top hair (bald + beard style has none)
  }
  if(C && !woman){ /* own hair + beard above */ }
  else if(woman){
    if(style === 0){ H.push(P(BG.longHair, hairC, [0,-.12,.05], [1.12,1,.66])); [-1,1].forEach(s=>H.push(P(BG.lock, hairC, [s*.098,-.07,-.015]))); }
    else if(style === 1){ H.push(P(BG.sph, hairC, [0,.02,.11], [.045,.045,.045]), P(BG.tail, hairC, [0,-.08,.14], [1,1,1], [.3,0,0])); }
    else H.push(P(BG.sph, hairC, [0,.11,.06], [.056,.05,.056]));
  } else {
    if(style === 0) H.push(P(BG.sph, hairC, [0,-.01,.045], [.1,.1,.08]));                          // short back
    else if(style === 1) H.push(P(BG.sph, hairC, [0,-.01,.045], [.1,.1,.08]), P(BG.sph, hairC, [.03,.075,-.07], [.07,.025,.05], [0,0,.3]));   // side part
    else H.push(P(BG.sph, hairC, [0,-.085,-.035], [.088,.05,.08]), P(BG.sph, hairC, [0,-.036,-.1], [.03,.008,.01]),   // beard + moustache
      P(BG.sph, hairC, [0,-.01,.05], [.1,.08,.07]));
  }
  if(glasses || shades){
    [-1,1].forEach(s=>H.push(P(BG.ring, 0x111111, [s*.037,.012,-.108]), P(BG.cube, 0x111111, [s*.068,.015,-.06], [.004,.004,.09])));
    H.push(P(BG.cube, 0x111111, [0,.016,-.108], [.024,.004,.004]));
    if(shades) [-1,1].forEach(s=>H.push(P(BG.sph, 0x050508, [s*.037,.01,-.106], [.029,.021,.008])));   // dark lenses
  }
  if(elf) H.push(P(BG.hat, ELF_GREEN, [0,.2,.04], [1.05,1.55,1.05], [.45,0,0]),                        // floppy elf hat, tip falling back
    P(BG.brim, ELF_RED, [0,.095,.005], [1.1,1.1,1.6], [Math.PI/2,0,0]),
    ...[0,1,2,3,4,5,6,7].map(k=>{ const a = k/8*Math.PI*2; return P(BG.elfPoint, ELF_RED, [Math.sin(a)*.11,.135,Math.cos(a)*.11+.005], [.9,.8,.6], [0,a,0]); }),
    P(BG.sph, 0xFFFFFF, [0,.39,.135], [.032,.032,.032]));
  else if(hat) H.push(P(BG.hat, 0xD7263D, [.01,.16,.015], [1,1,1], [-.15,0,-.25]), P(BG.brim, 0xFFFFFF, [0,.095,.005], [1.08,1,1.12], [Math.PI/2,0,0]),
    P(BG.sph, 0xFFFFFF, [.065,.27,.03], [.035,.035,.035]));
  M(H, head);
  const cheeks = M([-1,1].map(s=>P(BG.sphLo, 0xFF5C8A, [s*.062,-.03,-.088], [.024,.016,.01])), head, CHEEK_MAT); cheeks.castShadow = false; cheeks.visible = false;

  // arms: shoulder -> upper arm -> elbow -> forearm + hand (men: long sleeves + watch; women: short sleeves)
  const arms = [], elbows = [];
  [-1,1].forEach(s=>{
    const sj = new THREE.Group(); sj.position.set(s*(woman ? .185 : .215), .5, 0); up.add(sj);
    const bare = woman || (shortSl && !elf);   // short sleeves: skin below the sleeve
    const stripes = (geo, r0, r1, len) => { const p = [P(geo, 0xF4F1EA)];   // elf sleeves: white with red rings
      for(let y=.03; y<len-.02; y+=.055) p.push(P(BG.cuff, ELF_RED, [0,-y,0], [(r0+(r1-r0)*y/len)/.043*1.07, .9, (r0+(r1-r0)*y/len)/.043*1.07])); return p; };
    M(elf ? stripes(BG.upperArm, .05, .042, .28) : noSl ? [P(BG.sph, top, [0,.01,0], [.06,.04,.06]), P(BG.upperArm, skin)] : bare ? [P(BG.sleeve, top, [0,0,0], woman ? [1,1,1] : [1.05,1.35,1.05]), P(BG.upperArm, skin)] : [P(BG.upperArm, top)], sj);
    const ej = new THREE.Group(); ej.position.y = -.28; sj.add(ej);
    const fa = [...(elf ? stripes(BG.foreArm, .041, .033, .23) : [P(BG.foreArm, bare ? skin : top)]), P(BG.sph, skin, [0,-.29,0], [.034,.05,.02]), P(BG.sph, skin, [0,-.335,-.004], [.03,.03,.017]),
      P(BG.thumb, skin, [-s*.03,-.285,-.018], [1,1,1], [.3,0,s*.5])];
    if(!bare && !elf) fa.push(P(BG.cuff, shade(top, 1.3), [0,-.235,0]));
    if(s < 0 && !woman && !elf && (!C || has('watch') || has('smartwatch'))) fa.push(P(BG.cuff, 0x222222, [0,-.215,0], [.95,.8,.95]));   // watch
    if(s < 0 && has('smartwatch')) fa.push(P(BG.cube, 0x0E2A3A, [0,-.215,-.042], [.032,.036,.01]));                         // smart watch face
    if(s < 0 && has('tattoo')) fa.push(P(BG.cuff, 0x1A2030, [0,-.1,0], [1.04,2.2,1.04]), P(BG.cuff, 0x1A2030, [0,-.15,0], [1.03,.6,1.03]));   // tribal band, left forearm
    if(s > 0 && has('ring')) fa.push(P(BG.ring, 0xE8C25A, [0,-.318,-.012], [.5,.5,.5], [0,Math.PI/2,0]));
    if(mic && s > 0) fa.push(P(BG.micH, 0x111114, [0,-.335,-.075], [1,1,1], [Math.PI/2,0,0]),       // microphone in the fist, pointing at the mouth
      P(BG.cuff, 0x9AA0A6, [0,-.335,-.155], [.62,1,.62], [Math.PI/2,0,0]), P(BG.sph, 0xC4C8CE, [0,-.335,-.18], [.036,.036,.036]));
    if(drink && s > 0) fa.push(P(BG.glass, 0xCFE8F5, [0,-.33,-.05]), P(BG.drink, i%2 ? 0x7A0F24 : 0xE8A317, [0,-.335,-.05]));
    M(fa, ej); arms.push(sj); elbows.push(ej);
  });
  if(woman) g.scale.setScalar(.94);
  if(C){ g.scale.set(bd.w, bd.h, bd.w); head.scale.set(1/bd.w, 1/bd.h, 1/bd.w); }   // body shape; the head keeps its size
  const b = { g, up, head, legs, knees, arms, elbows, cheeks, ph: i*1.37, woman }; buddies.push(b); return b;
}
// pose: [left, right] values. hip/arm = swing forward (+) / back (-), out = raise the arm sideways,
// knee = bend (shin goes back), elbow = bend (forearm comes forward)
function pose(b, p){
  for(let k=0;k<2;k++){
    const s = k ? 1 : -1;
    b.legs[k].rotation.set(p.hip[k], 0, 0);
    b.knees[k].rotation.x = -p.knee[k];
    b.arms[k].rotation.set(p.arm[k], 0, s*(.08 + (p.out ? p.out[k] : 0)));
    b.elbows[k].rotation.x = p.elbow[k];
  }
}
{
  let n = 40;   // (the named party characters use 0..39, see PARTY CHARACTERS below; n only varies skin / hair colour)
  n++;   // (the DJ, Chanaka, is a party character since 17 Dec: HOME_SLOTS.dj)
  // (the sleepers on the bean bags, Sanduni + Shanada, are party characters now: HOME_SLOTS.sleep + lieUpdate)
  n += 2;   // keeps the washroom people's looks as they were
  // one buddy in each washroom, standing at the back facing the door (door = -z side)
  PLAN.filter(p=>p.type==='wash').forEach(r=>{
    const z = zoneBox(r), b = makeBuddy(n++, { woman: r.id==='washF' }); b.kind = 'wash';
    b.g.position.set(z.c.x, 0, z.c.z + z.sz/2 - .8);
    // ladies: she sits on the left toilet (seat .48 high, facing the door); the shy gag happens without getting up
    if(r.id === 'washF'){ b.seated = true; b.seat = new THREE.Vector3(z.c.x - (z.sx/2 - .55), 0, z.c.z + z.sz/2 - .55 - .02); b.g.position.copy(b.seat); }
    b.box = z; b.out = z.c.clone().add(new THREE.Vector3(0,0,-z.sz/2 - 1.4)); b.look = zoneBox(PLAN.find(p=>p.id==='resting')).c;
    const d = document.createElement('div'); d.className = 'zlabel shy-bubble'; d.textContent = 'අම්මෝ! මෙතන කෙනෙක් ඉන්නවා! 🙈';
    b.bubble = new CSS2DObject(d); b.bubble.position.set(0, 2.3, 0); b.bubble.visible = false; b.g.add(b.bubble);
  });
}
/* ---- karaoke corner: a JBL party speaker on the left edge of the dance floor; the Mic Tysons (Dineth, Eranga: characters.js
   does 'sing') sing here with a mic when they are home (HOME_SLOTS.karaoke) ---- */
const KARAOKE = { speaker:[318,296], singers:[[323,322],[323,346]] };   // plan px; they face the sitting area (-x)
const jbl = {};
{
  // party speaker: tall black box, two woofers with light rings, orange badge (front = -z, turned to face -x)
  const spk = new THREE.Group(); spk.position.copy(toW(...KARAOKE.speaker)); spk.rotation.y = Math.PI/2; scene.add(spk);
  const blk = mat(0x111114, { roughness:.55 }), grill = mat(0x1C1C22, { roughness:.9 });
  box(.62, 1.15, .46, blk, 0, .575, 0, spk);
  box(.56, 1.0, .02, grill, 0, .6, -.235, spk);
  box(.5, .05, .08, mat(0x2A2A30), 0, 1.2, 0, spk); [-1,1].forEach(s=>box(.05, .1, .08, mat(0x2A2A30), s*.25, 1.17, 0, spk));   // carry handle
  [[.36,.2],[.82,.2]].forEach(([y])=>{
    const w = cyl(.2,.2,.03, mat(0x0A0A0C,{metalness:.4,roughness:.4}), 0, y, -.25, spk, 24); w.rotation.x = Math.PI/2;
    const c = cyl(.07,.07,.035, mat(0x2A2A30,{metalness:.6}), 0, y, -.255, spk, 16); c.rotation.x = Math.PI/2;
  });
  spk.userData.rings = [.36,.82].map(y=>{ const r = new THREE.Mesh(new THREE.TorusGeometry(.215,.018,8,32), new THREE.MeshBasicMaterial({ color:0xFF2E88, toneMapped:false })); r.position.set(0, y, -.255); spk.add(r); return r; });
  { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const x = c.getContext('2d');
    x.fillStyle = '#FF5A00'; x.fillRect(0,0,128,48); x.fillStyle = '#fff'; x.font = '900 34px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('JBL', 64, 26);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(.2,.075), new THREE.MeshBasicMaterial({ map:t, toneMapped:false })); logo.position.set(0, 1.05, -.247); logo.rotation.y = Math.PI; spk.add(logo); }
  const sl = new THREE.PointLight(0xFF2E88, 4, 4); sl.position.set(0, .6, -.8); spk.add(sl); decorLights.push(sl);
  jbl.speaker = spk; jbl.speakerLight = sl;
}
/* ---- the Trio: three anonymous guys who go everywhere together: same route, same stops, they sit down on their
   own bench, dance and look at the tree as a group. All three are the same size, but each has his own steps (own stride
   rhythm: a third of a stride apart in every clip), so they look like three friends, not copies. One shared "leader" walks the path
   (navPath); the three walk side by side across it and fall into a line where it is narrow. */
const TRIO = {
  bench:[195, 150], benchYaw:Math.PI,                     // plan px; they sit facing the sitting area (+z)
  stops:[ { at:[389, 330], act:'dance', yaw:0 }, { at:'bench', act:'sit' }, { at:[291, 235], act:'look', look:TREE_AT },
          { at:[230, 482], act:'look', yaw:Math.PI/2 } ],
  GAP:.72, SPEED:1.25,
  PH:[0, 2.1, 4.2],                                       // their own step / dance timing: a third of a stride apart
};
const trio = { m:[], i:0, state:'idle', until:0, path:null, pi:0, pos:new THREE.Vector3(), yaw:0, wide:1, trail:[], clip:null };
const TRIO_ON = false;   // taken out on 16 Dec (not wanted): no trio, no bench, extra-trio*.glb not loaded; true brings them back
if(TRIO_ON){
  // their bench: three seats, nobody else uses it
  const B = new THREE.Group(); B.position.copy(toW(...TRIO.bench)); B.rotation.y = TRIO.benchYaw; scene.add(B);
  const wood = mat(0x6B4A2E, { roughness:.6 }), steel = mat(0x2A2A30, { metalness:.6, roughness:.4 });
  box(2.4, .07, .48, wood, 0, .44, 0, B); box(2.4, .36, .06, wood, 0, .7, .24, B);   // seat + back (back on the +z side = behind them)
  [-1.1, 0, 1.1].forEach(x=>{ box(.06, .44, .44, steel, x, .22, 0, B); box(.06, .5, .06, steel, x, .64, .24, B); });
  TRIO.benchG = B;
  for(let k=0;k<3;k++){ const b = makeBuddy(700 + k*5, { woman:false, hair:k }); b.kind = 'trio'; b.k = k; trio.m.push(b);
    b.wph = TRIO.PH[k]; b.g.position.copy(toW(230 + k*20, 482)); }
  trio.pos.copy(toW(250, 482));
}
function trioSpot(s){ return s.at === 'bench' ? TRIO.benchG.position.clone() : toW(...s.at); }
function trioGo(t){
  trio.i = (trio.i + 1) % TRIO.stops.length; const s = TRIO.stops[trio.i];
  trio.path = navPath(trio.pos, trioSpot(s)); trio.pi = 0;
  if(!trio.path || !trio.path.length){ trio.state = 'act'; trio.until = t + 6; return; }
  trio.state = 'walk';
}
// where member k stands: side by side across the heading, or in a line along the trail where it is narrow
const _tr = new THREE.Vector3(), _tf = new THREE.Vector3();
function trioSlot(k, out){
  const side = k - 1, f = _tf.set(-Math.sin(trio.yaw), 0, -Math.cos(trio.yaw)), r = _tr.set(-f.z, 0, f.x);
  out.copy(trio.pos).addScaledVector(r, side * TRIO.GAP * trio.wide);
  if(trio.wide < 1 && side){   // narrow: follow the leader's trail instead (k 0 one step behind, k 2 two steps)
    const back = (k === 0 ? 1 : 2) * TRIO.GAP * (1 - trio.wide), tp = trailAt(back);
    if(tp) out.lerp(tp, 1 - trio.wide);
  }
  return out;
}
function trailAt(d){ let acc = 0; for(let i = trio.trail.length - 1; i > 0; i--){ const a = trio.trail[i], b = trio.trail[i-1], l = a.distanceTo(b);
  if(acc + l >= d) return a.clone().lerp(b, (d - acc)/l); acc += l; } return trio.trail[0] ? trio.trail[0].clone() : null; }
function trioPlay(key){   // the same kind of clip for all three, but each a third of a cycle apart (own footsteps)
  trio.clip = key;
  for(const b of trio.m){ const R = b.real; if(!R || !R.acts[key] || R.cur === key) continue;
    const a = R.acts[key], next = a.reset().setEffectiveWeight(1).fadeIn(.3).play();
    next.time = (TRIO.PH[b.k] / (2*Math.PI)) * a.getClip().duration;
    next.timeScale = 1;   // same pace, so their feet stay apart (never fall back into step)
    if(R.cur && R.cur !== key && R.acts[R.cur]) R.acts[R.cur].fadeOut(.3); R.cur = key; }
}
const _ts = new THREE.Vector3();
function trioUpdate(t, dt){
  if(!trio.m.length) return;
  const s = TRIO.stops[trio.i];
  if(trio.state === 'idle'){ if(entered){ trio.state = 'act'; trio.until = t + 2; } }
  else if(trio.state === 'walk'){
    const tgt = trio.path[trio.pi]; _ts.subVectors(tgt, trio.pos).setY(0); const d = _ts.length(), st = dt*TRIO.SPEED;
    if(d <= st){ trio.pos.x = tgt.x; trio.pos.z = tgt.z; if(++trio.pi >= trio.path.length){ trio.state = 'act'; trio.until = t + 9 + Math.random()*5; } }
    else { trio.pos.addScaledVector(_ts, st/d); trio.yaw += angDiff(trio.yaw, Math.atan2(-_ts.x, -_ts.z)) * Math.min(1, dt*6); }
    const last = trio.trail[trio.trail.length - 1]; if(!last || last.distanceTo(trio.pos) > .15){ trio.trail.push(trio.pos.clone()); if(trio.trail.length > 40) trio.trail.shift(); }
    // room to walk three abreast? (checks the two outer spots against the walls)
    let roomy = true; const fx = -Math.sin(trio.yaw), fz = -Math.cos(trio.yaw);
    for(const side of [-1, 1]) for(const ahead of [0, .8]) if(blocked(trio.pos.x - fz*side*TRIO.GAP + fx*ahead, trio.pos.z + fx*side*TRIO.GAP + fz*ahead)) roomy = false;
    trio.wide += ((roomy ? 1 : 0) - trio.wide) * Math.min(1, dt*3);
  } else if(trio.state === 'act'){
    // arrived: turn the same way
    const want = s.act === 'sit' ? TRIO.benchYaw : s.look ? yawTo(trio.pos, toW(s.look.x, s.look.y)) : (s.yaw ?? trio.yaw);
    trio.yaw += angDiff(trio.yaw, want) * Math.min(1, dt*4);
    if(t > trio.until) trioGo(t);
  }
  const sit = trio.state === 'act' && s.act === 'sit', dance = trio.state === 'act' && s.act === 'dance', walking = trio.state === 'walk';
  trio.m.forEach((b, k)=>{

    if(walking || trio.state === 'idle') b.wph += dt*6.5;   // same pace, own phase (TRIO.PH): never in step
    if(sit){   // three seats on the bench (left, middle, right), the real clip sits .27 behind its feet and .48 up (scaled)
      const B = TRIO.benchG, seat = new THREE.Vector3((k - 1)*.8, 0, 0).applyAxisAngle(new THREE.Vector3(0,1,0), B.rotation.y).add(B.position);
      const f = new THREE.Vector3(-Math.sin(trio.yaw), 0, -Math.cos(trio.yaw)), back = b.real ? .27 : 0;
      b.g.position.x += (seat.x + f.x*back - b.g.position.x)*Math.min(1, dt*4); b.g.position.z += (seat.z + f.z*back - b.g.position.z)*Math.min(1, dt*4);
      b.g.position.y = b.real ? .06 : .47 - HIP_Y*b.g.scale.y;
    } else { trioSlot(k, _ts); b.g.position.set(_ts.x, 0, _ts.z); }
    b.g.rotation.y += angDiff(b.g.rotation.y, trio.yaw + (walking ? 0 : (k - 1)*.12)) * Math.min(1, dt*(5 - k));   // each turns at his own pace
    // cartoon poses: each on his own phase
    const ph = b.wph, sw = Math.sin(ph), co = Math.cos(ph), tk = t + TRIO.PH[k];
    b.up.position.y = HIP_Y; b.up.rotation.set(0, 0, 0); b.head.rotation.set(0, 0, 0);
    if(walking) pose(b, { hip:[sw*.42, -sw*.42], knee:[.15 + .55*Math.max(0, co), .15 + .55*Math.max(0, -co)], arm:[-sw*.4, sw*.4], elbow:[.3, .3] });
    else if(sit) pose(b, { hip:[1.5, 1.5], knee:[1.5, 1.5], arm:[.4, .4], out:[0, 0], elbow:[.6, .6] });
    else if(dance){ const d = tk*(7 + k*.8), ds = Math.sin(d), hop = Math.abs(Math.sin(d/2)); b.up.rotation.z = ds*.1; b.head.rotation.x = Math.sin(d)*.12;
      pose(b, { hip:[.15 + ds*.15, .15 - ds*.15], knee:[.3 + hop*.3, .3 + (1-hop)*.3], arm:[0, 0], out:[2.5 + ds*.35, 2.5 - ds*.35], elbow:[.3, .3] }); }
    else pose(b, { hip:[0, 0], knee:[0, 0], arm:[Math.sin(tk*2)*.06, -Math.sin(tk*2)*.06], elbow:[.15, .15] });
  });
  // the real models: same kind of clip, each on his own timing
  trioPlay(walking ? 'walk' : sit ? 'sit' : dance ? 'dance' : 'idle');
  for(const b of trio.m) if(b.real) b.real.mix.update(dt);
}
// singing: sway, mic at the mouth, free hand waving; when the player walks up they turn away and guard the mic
function speakerUpdate(t){
  const s = jbl.speaker; if(!s) return;
  const beat = Math.pow(Math.abs(Math.sin(t*Math.PI*2.2)), 6), hue = (t*.08) % 1;
  s.userData.rings.forEach((r, k)=>{ r.material.color.setHSL((hue + k*.15) % 1, 1, .45 + beat*.25); r.scale.setScalar(1 + beat*.06); });
  jbl.speakerLight.color.setHSL(hue, 1, .55); jbl.speakerLight.intensity = 2.5 + beat*4;
}
function buddiesUpdate(t, dt){
  speakerUpdate(t); trioUpdate(t, dt);
  for(const b of buddies){
    if(!b.g.visible || b.char) continue;   // party characters: charsUpdate
    if(b.kind === 'puke'){ pukeUpdate(b, t, dt); continue; }
    if(b.kind === 'sleep'){
      b.up.scale.set(1, 1, 1 + Math.sin(t*1.6 + b.ph)*.05);   // breathing
      pose(b, { hip:[.1, .3], knee:[.2, .6], arm:[.15, -.1], out:[.35, .3], elbow:[.6, .4] });
      b.head.rotation.set(.15, .4, 0);
    } else if(b.kind === 'wash') washUpdate(b, t, dt);
  }
}
// the washroom gag: jump, turn away, cover up, blush, "Occupied!", and the player gets nudged back out
function washUpdate(b, t, dt){
  const inside = mode === 'walk' && Math.abs(player.pos.x-b.box.c.x) < b.box.sx/2 && Math.abs(player.pos.z-b.box.c.z) < b.box.sz/2;
  if(inside && !b.shy){ b.shy = t; b.nudged = false; b.bubble.visible = true; b.cheeks.visible = true; toast('🚽 පොඩි private meeting එකක් යනවා. දොරට තට්ටු කරලා එන්න හොඳේ!'); sfx('flush'); }
  if(b.seated){   // on the toilet: stays seated; when you walk in she covers up and shoos you out
    // the real sitting clip puts the hips .25 behind its feet and .48 up: shift so they rest on the seat
    b.g.rotation.y = 0; b.g.position.set(b.seat.x, b.real ? .1 : .48 - HIP_Y*b.g.scale.y, b.seat.z - (b.real ? .27 : 0)); b.up.position.y = HIP_Y; b.up.rotation.set(b.shy ? .25 : 0, 0, 0);
    b.head.rotation.set(b.shy ? .35 : .1, b.shy ? 0 : Math.sin(t*.5)*.3, 0);   // idle: scrolling her phone, looking around now and then
    pose(b, b.shy ? { hip:[1.5,1.5], knee:[1.5,1.5], arm:[.95,.95], out:[-.55,-.55], elbow:[1.3,1.3] }
                  : { hip:[1.5,1.5], knee:[1.5,1.5], arm:[.55,.55], out:[-.1,-.1], elbow:[1.5,1.5] });
    if(!b.shy) return;
    const k = t - b.shy;
    if(k > 1.2 && !b.nudged && !(Quiz && Quiz.isOpen())){ b.nudged = true;
      walkTo = { teleport:true, t:0, from:player.pos.clone(), pos:b.out.clone(), yaw0:player.yaw, yaw1:yawTo(b.out, b.look), pitch0:player.pitch }; }
    if(!inside && b.nudged && k > 3){ b.shy = 0; b.bubble.visible = false; b.cheeks.visible = false; }
    return;
  }
  if(!b.shy){   // idle: humming, looking around
    b.head.rotation.set(0, Math.sin(t*.8)*.4, 0); b.g.rotation.y = 0;
    pose(b, { hip:[0,0], knee:[0,0], arm:[Math.sin(t*2)*.08, -Math.sin(t*2)*.08], elbow:[.15,.15] }); return;
  }
  const k = t - b.shy;
  b.g.position.y = k < .45 ? Math.sin(k/.45*Math.PI)*.25 : 0;                      // startled jump
  const away = yawTo(b.g.position, player.pos) + Math.PI;                         // turn the back to the player
  b.g.rotation.y += angDiff(b.g.rotation.y, away) * Math.min(1, dt*8);
  b.head.rotation.set(.35, 0, 0); b.up.rotation.x = .2;                            // head down, hunched, embarrassed
  pose(b, { hip:[.12, .12], knee:[.3, .3], arm:[.95, .95], out:[-.55, -.55], elbow:[1.3, 1.3] });   // both hands cover up in front
  if(k > 1.2 && !b.nudged && !(Quiz && Quiz.isOpen())){   // wait while a washroom quiz card is being answered
    b.nudged = true;   // once only: without this the push-out glide restarts every frame and the player is frozen
    walkTo = { teleport:true, t:0, from:player.pos.clone(), pos:b.out.clone(), yaw0:player.yaw, yaw1:yawTo(b.out, b.look), pitch0:player.pitch }; }
  if(!inside && b.nudged && k > 3){   // player is out: back to normal
    b.shy = 0; b.bubble.visible = false; b.cheeks.visible = false; b.up.rotation.x = 0; b.g.position.y = 0; }
}
/* ================= PARTY CHARACTERS: our office buddies (people/characters.js) =================
   Each one has a home (where they hang out + what they do there) and now and then takes a trip: buffet,
   bar, dance floor, the tree (selfie), a VIP room, the washroom (a while in a stall, then washes hands) or
   over to a friend for a chat, then walks back home. They find their way round walls and furniture and
   through the doors on a walk grid (buildNav + navPath, A*). A name tag floats over every head and turns
   into a speech bubble when they talk: chats between neighbours, or when you walk up to them. */
const CH_DEFS = (typeof CHARACTERS !== 'undefined' ? [...CHARACTERS] : []).sort((a,b)=>(a.home === 'dj') + (a.home === 'tea')*2 - (b.home === 'dj') - (b.home === 'tea')*2);   // the DJ and T-Aunty last, so the others keep their looks (they go by place in the list)
const CH_LINES = typeof PARTY_LINES !== 'undefined' ? PARTY_LINES : {};
const chars = [];
const zb = id => zoneBox(PLAN.find(p=>p.id===id));
const rnd = (a,b) => a + Math.random()*(b-a);
const pickOne = a => a[Math.floor(Math.random()*a.length)];
const faceYaw = (from, to) => yawTo(from, to);

// where people stand / sit (world). Sitting-area sofas: same maths as builders.sitting
function sofaSeat(col, side, off){
  const z = zb('sitting'), n = Math.max(2, Math.floor(z.sx/4.2));
  // the seat's middle is side*.55 from the row line; the sitting clip puts the hips ~.27 behind the feet, so the feet go
  // at the seat's front edge (side*.1): with the feet on the seat the legs folded onto the cushion and they looked kneeling
  return { pos:new THREE.Vector3(z.c.x - z.sx/2 + z.sx/n*(col+.5) + off, 0, z.c.z + side*z.sz*.27 + side*.1), yaw: side < 0 ? Math.PI : 0, sit:true };
}
const BAR_TABLES = [[-1.3,.4],[-1.3,2.6],[.9,1.5]];   // high tables in the bar (room-local), as in builders.bar
function barSpot(ti, ang){ const z = zb('bar'), [x,y] = BAR_TABLES[ti], tc = new THREE.Vector3(z.c.x+x, 0, z.c.z+y);
  const pos = tc.clone().add(new THREE.Vector3(Math.cos(ang)*.72, 0, Math.sin(ang)*.72)); return { pos, yaw:faceYaw(pos, tc) }; }
const TEA_AT = [250, 130];   // plan px: the hall, by the dinner room
const HOME_SLOTS = (()=>{
  const v = zb('vip1'), d = zb('dance'), r = PLAN.find(p=>p.id==='dining'), dn = zoneBox(r), padL = r.door==='x-' ? 2 : 0;
  return {
    vip1: [{ pos:new THREE.Vector3(v.c.x+.4, 0, v.c.z - v.sz/2 + 1.35), yaw:0 }],              // in front of the TV
    bar: [...[0, 2.1, 4.2].map(a=>barSpot(2, a)), ...[.5, 2.6, 4.7].map(a=>barSpot(0, a)), ...[1, 3.1, 5.2].map(a=>barSpot(1, a))],   // round the three high tables
    dance: [[-.28,-.3],[.25,-.28],[0,-.06],[-.3,.12],[.3,.1],[-.12,.34],[.2,.36],[0,.2],
      [-.12,-.36],[.1,-.14],[-.18,-.08],[.34,-.08],[-.34,.3],[.36,.32]].map(([fx,fz])=>({ pos:new THREE.Vector3(d.c.x+fx*d.sx, 0, d.c.z+fz*d.sz), yaw:Math.PI*.5 })),
    sitting: [sofaSeat(0,-1,-.8), sofaSeat(0,-1,0), sofaSeat(0,-1,.8), sofaSeat(1,-1,0), sofaSeat(1,1,-.6), sofaSeat(1,1,.6), sofaSeat(0,1,0),
      sofaSeat(1,-1,-.8), sofaSeat(1,-1,.8), sofaSeat(0,1,-.8), sofaSeat(0,1,.8)],
    // at the buffet counter with a plate (same spots as the buffet trip), spread along the counter
    buffet: [.12, .32, .52, .72, .92].map(f=>({ pos:new THREE.Vector3(dn.c.x - dn.sx/2 + padL + (dn.sx-padL)*f, 0, dn.c.z - dn.sz/2 + 1.55), yaw:0 })),
    // dinner room (home 'dinner'): on the chairs round the first two tables, facing the table (same maths as builders.dining)
    dinner: [[0,0],[0,3],[1,1],[1,4],[0,2],[1,5]].map(([ti,k])=>{ const nx = Math.max(1, Math.floor((dn.sx-padL)/3.4)), nz = Math.max(1, Math.floor(dn.sz/3.4)), a = Math.floor(ti/nz) % nx, b = ti % nz;
      const tc = new THREE.Vector3(dn.c.x - dn.sx/2 + padL + (dn.sx-padL)/nx*(a+.5), 0, dn.c.z - dn.sz/2 + 1.3 + (dn.sz-1.3)/nz*(b+.5)), an = k/6*Math.PI*2;
      // the stools are 1.4 from the middle; the sitting clip puts the hips ~.27 behind the feet, so the feet go 1.13 out
      const pos = tc.clone().add(new THREE.Vector3(Math.cos(an)*1.13, 0, Math.sin(an)*1.13)); return { pos, yaw:yawTo(pos, tc), sit:true }; }),
    // the bean bags in the resting area (home 'sleep'): they stand at the foot of the bag, then lie back onto it (lieUpdate)
    sleep: [[1,-1,1.9],[2,1,-1.4]].map(([i,s,ry])=>{ const z = zb('resting'), bag = new THREE.Vector3(z.c.x - z.sx/2 + 1 + i*(z.sx-2)/3, 0, z.c.z + s*z.sz*.2);
      return { pos:new THREE.Vector3(bag.x - Math.sin(ry)*HIP_Y, 0, bag.z - Math.cos(ry)*HIP_Y), yaw:ry, lie:true }; }),
    tea: [{ pos:toW(...TEA_AT).setY(0), yaw:0 }],   // where T-Aunty starts her round
    dj: [(z=>({ pos:new THREE.Vector3(z.c.x, 0, z.c.z + .75), yaw:0, y:.5 }))(zb('dj'))],   // behind the decks, on the booth's platform (.5 high), facing the dance floor
    karaoke: KARAOKE.singers.map(([x,y],k)=>({ pos:toW(x,y).setY(0), yaw:Math.PI/2 + (k ? -.3 : .3) })),   // the Mic Tysons, by the JBL
    // an office chair in VIP 2-5 (the vip builder: desk on the left wall .55 in, chair .75 from it), facing the desk and its laptop
    // + a second place on the lounge sofa (back wall, facing into the room; the builder's sofa is at x .4, z -sz/2+.7)
    ...Object.fromEntries(['vip2','vip3','vip4','vip5'].map(v=>{ const z = zb(v); return [v, [{ pos:new THREE.Vector3(z.c.x - z.sx/2 + 1.12, 0, z.c.z + (v === 'vip5' ? -1.05 : .5)), yaw:Math.PI/2, sit:true, desk:true },
      { pos:new THREE.Vector3(z.c.x + 1.3, 0, z.c.z - z.sz/2 + .98), yaw:Math.PI, sit:true }]]; }))   // feet .27 in front of the seat's middle
  };
})();

/* --- walk grid: walls (colliders) + furniture people walk round; A* with corner-safe diagonals --- */
let nav = null;
function buildNav(){
  const S = .2, nx = Math.ceil(FLOOR_W/S), nz = Math.ceil(FLOOR_D/S), solid = new Uint8Array(nx*nz), boxes = [];
  colliders.forEach(c=>boxes.push({ x0:c.x0+RADIUS-.22, x1:c.x1-RADIUS+.22, z0:c.z0+RADIUS-.22, z1:c.z1-RADIUS+.22 }));
  const skip = new Set(), bb = new THREE.Box3();
  buddies.forEach(b=>b.g.traverse(o=>skip.add(o))); quizMarkers.forEach(m=>m.g.traverse(o=>skip.add(o)));
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(!o.isMesh || o.isInstancedMesh || skip.has(o) || [].concat(o.material)[0].transparent || o.geometry.type === 'PlaneGeometry') return;
    bb.setFromObject(o); const area = (bb.max.x-bb.min.x)*(bb.max.z-bb.min.z);
    if(bb.max.y > .3 && bb.max.y < 1.35 && bb.min.y < 1 && area > .2 && area < 16) boxes.push({ x0:bb.min.x-.22, x1:bb.max.x+.22, z0:bb.min.z-.22, z1:bb.max.z+.22 });
  });
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){
    const x = -FLOOR_W/2 + (i+.5)*S, z = -FLOOR_D/2 + (j+.5)*S;
    if(Math.abs(x) > FLOOR_W/2-.3 || Math.abs(z) > FLOOR_D/2-.3 || boxes.some(c=>x>c.x0 && x<c.x1 && z>c.z0 && z<c.z1)) solid[i+j*nx] = 1;
  }
  nav = { S, nx, nz, solid, g:new Float32Array(nx*nz), from:new Int32Array(nx*nz), mark:new Uint32Array(nx*nz), stamp:0 };
}
const navIx = x => Math.min(nav.nx-1, Math.max(0, Math.floor((x+FLOOR_W/2)/nav.S)));
const navIz = z => Math.min(nav.nz-1, Math.max(0, Math.floor((z+FLOOR_D/2)/nav.S)));
const navW = k => new THREE.Vector3(-FLOOR_W/2 + (k%nav.nx+.5)*nav.S, 0, -FLOOR_D/2 + (Math.floor(k/nav.nx)+.5)*nav.S);
function navFree(i, j){   // nearest walkable cell (spiral out)
  const { nx, nz, solid } = nav;
  for(let r=0;r<25;r++) for(let a=-r;a<=r;a++) for(let b=-r;b<=r;b++){
    if(Math.max(Math.abs(a),Math.abs(b)) !== r) continue;
    const I = i+a, J = j+b; if(I<0 || J<0 || I>=nx || J>=nz) continue;
    if(!solid[I+J*nx]) return I+J*nx;
  }
  return -1;
}
function navSees(a, b){   // straight line between two world points crosses no solid cell?
  const d = a.distanceTo(b), n = Math.ceil(d/(nav.S*.5));
  for(let k=1;k<n;k++){ const f = k/n; if(nav.solid[navIx(a.x+(b.x-a.x)*f) + navIz(a.z+(b.z-a.z)*f)*nav.nx]) return false; }
  return true;
}
function navPath(a, b){
  if(!nav) buildNav();
  const { nx, nz, solid, g, from, mark } = nav, st = ++nav.stamp;
  const s = navFree(navIx(a.x), navIz(a.z)), e = navFree(navIx(b.x), navIz(b.z)); if(s < 0 || e < 0) return null;
  const ex = e % nx, ez = Math.floor(e/nx), hq = k => { const dx = Math.abs(k%nx-ex), dz = Math.abs(Math.floor(k/nx)-ez); return Math.max(dx,dz) + .414*Math.min(dx,dz); };
  const heap = [[hq(s), s]], closed = new Set(); g[s] = 0; from[s] = -1; mark[s] = st;
  const push = it => { heap.push(it); let i = heap.length-1; while(i){ const p = (i-1)>>1; if(heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if(heap.length){ heap[0] = last; let i = 0;
    for(;;){ const l = i*2+1, r = l+1; let m = i; if(l < heap.length && heap[l][0] < heap[m][0]) m = l; if(r < heap.length && heap[r][0] < heap[m][0]) m = r; if(m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let found = false;
  while(heap.length){
    const [, k] = pop(); if(closed.has(k)) continue; closed.add(k);
    if(k === e){ found = true; break; }
    const i = k % nx, j = Math.floor(k/nx);
    for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++){
      if(!a && !c) continue; const I = i+a, J = j+c; if(I<0 || J<0 || I>=nx || J>=nz) continue;
      const q = I+J*nx; if(solid[q] || closed.has(q)) continue;
      if(a && c && (solid[I+j*nx] || solid[i+J*nx])) continue;          // no cutting corners
      const ng = g[k] + (a && c ? 1.414 : 1);
      if(mark[q] !== st || ng < g[q]){ mark[q] = st; g[q] = ng; from[q] = k; push([ng + hq(q), q]); }
    }
  }
  if(!found) return null;
  const cells = []; for(let k=e; k!==-1; k=from[k]) cells.push(navW(k)); cells.reverse();
  // string-pull: keep only the corners where the straight line would hit something
  const pts = []; let anchor = a.clone().setY(0), k = 0;
  while(k < cells.length-1){ let far = k+1; while(far+1 < cells.length && navSees(anchor, cells[far+1])) far++; pts.push(cells[far]); anchor = cells[far]; k = far; }
  pts.push(b.clone().setY(0));
  return pts;
}

/* --- props held in a hand (merged, one draw call each, shown only when used) --- */
function prop(parent, parts){ const m = M(parts, parent); m.visible = false; m.castShadow = false; return m; }
/* --- T-Aunty (does 'tea', since 17 Dec): goes round all night with a tray of tea, from one person to the next (tripFor), a few
   seconds each. Not a guest (characters.js guest:false). Talk to her and she makes a scene: the cups rattle, people near turn to look. --- */
const TRAY = { y:.93, z:-.36, hx:.2 };   // the tray in front of her (the people face -z), her hands at +-hx
function teaTray(){
  const t = new THREE.Group(), steel = mat(0xB9BEC6, { metalness:.6, roughness:.35 }), cup = mat(0xF6F3EC, { roughness:.4 }), tea = mat(0x8A4B1E, { roughness:.3 });
  box(.42, .014, .28, steel, 0, 0, 0, t); [-1,1].forEach(s=>{ box(.42, .03, .01, steel, 0, .014, s*.14, t); box(.01, .03, .28, steel, s*.21, .014, 0, t); });
  t.userData.cups = [[-.13,-.06],[0,-.07],[.13,-.06],[-.07,.05],[.08,.05]].map(([x,z])=>{ const g = new THREE.Group(); g.position.set(x, .012, z); t.add(g);
    cyl(.034, .026, .055, cup, 0, .03, 0, g, 14); cyl(.03, .03, .003, tea, 0, .058, 0, g, 14); return g; });
  t.traverse(o=>{ o.castShadow = false; }); t.position.set(0, TRAY.y, TRAY.z); return t;
}
function trayUpdate(c, t){   // the cups shake while she shouts
  const r = convo && convo.c === c ? 1 : 0;
  c.tray.userData.cups.forEach((g, i)=>{ g.position.y = .012 + r*Math.abs(Math.sin(t*38 + i*2.1))*.012; g.rotation.z = r*Math.sin(t*31 + i)*.12; });
  c.tray.rotation.z = r*Math.sin(t*23)*.03;
  if(r && t > (c.rattle || 0)){ c.rattle = t + .22; sfx('clink', .7); }
  if(!c.real) pose(c.b, { hip:[c.b.legs[0].rotation.x*.5, c.b.legs[1].rotation.x*.5], knee:[.1, .1], arm:[.5, .5], out:[-.02, -.02], elbow:[1.05, 1.05] });   // cartoon: both hands at the tray
}
const _tw = new THREE.Vector3(), _tp = new THREE.Vector3();
function trayArms(c){   // real model: both hands under the tray's ends, elbows down
  const m = c.real.m, g = c.b.g; g.updateMatrixWorld(true);
  for(const s of [-1, 1]){ const k = s < 0 ? 'l' : 'r', ua = m.getObjectByName('upperarm_' + k), la = m.getObjectByName('lowerarm_' + k), hand = m.getObjectByName('hand_' + k); if(!ua || !la || !hand) continue;
    g.localToWorld(_tw.set(s*TRAY.hx, TRAY.y - .03, TRAY.z + .1)); _tp.set(s*.35, -1, .25).applyQuaternion(g.quaternion);
    twoBone(ua, la, hand, _tw, _tp); }
}
// T-Aunty brings the news (asked 17 Dec): passing near you she says when the golden note comes, in a bubble over her head + her
// voice (people/voice-lines.md, aunty-2 / aunty-3: the texts must stay the same there)
const TEA_NEWS = { tomorrow:'හෙට රන් පාට කොලයක් එනවලු ළමයෝ! ලෑස්ති වෙන්න!', today:'අද රන් පාට කොලයක් එනවලු ළමයෝ! ලෑස්ති වෙන්න!', now:'රන් පාට කොලේ ආවා ළමයෝ! දුවන්න!' };   // now = aunty-4
const teaNews = () => !Quiz ? null : Quiz.golden().some(Quiz.goldLeft) ? TEA_NEWS.now : !Quiz.partyDay() ? TEA_NEWS.tomorrow : Quiz.specials.some(s=>s.icon === '🌟' && Date.parse(s.at) > Quiz.now()) ? TEA_NEWS.today : null;
const teaSay = { o:null, next:0, off:0 };
function teaNewsUpdate(c, t){
  if(teaSay.o && teaSay.o.visible && (t > teaSay.off && !voiceBusy() || convo || mode !== 'walk')) teaSay.o.visible = false;
  if(mode !== 'walk' || !entered || convo || meet || deck || Quiz?.isOpen() || t < teaSay.next || voiceBusy() || c.hidden) return;
  const p = c.b.g.position, dx = p.x - player.pos.x, dz = p.z - player.pos.z; if(Math.hypot(dx, dz) > 3.6 || Math.abs(angDiff(player.yaw, Math.atan2(-dx, -dz))) > 1 || !clearSight(player.pos, p, [1.6])) return;
  const text = teaNews(); if(!text) return;
  if(!teaSay.o){ const el = document.createElement('div'); el.className = 'say-bubble'; teaSay.o = new CSS2DObject(el); teaSay.o.center.set(.5, 1); teaSay.o.position.set(0, 2, 0); c.b.g.add(teaSay.o); }
  teaSay.o.element.textContent = text; teaSay.o.visible = true; teaSay.off = t + 5; teaSay.next = t + 80; c.talkUntil = t + 4; c.facePlayer = t + 4; voicePlay(c, text);
}
function teaScene(c, t){   // heads turn
  for(const o of chars){ if(o === c || o.hidden || o.leaving || o.home.lie || o.home.act === 'dj' || o.state === 'walk') continue;
    if(o.b.g.position.distanceTo(c.b.g.position) < 6){ o.faceTo = c; o.faceUntil = t + 6; } }
}
function makeChar(def, i){
  const b = makeBuddy(i, { ch:def, hat:def.home === 'dj' }), c = { def, b, name:def.name, i, ph:i*1.7, state:'home', wph:0, sitK:0, talkUntil:0, greetCd:0, hidden:false };
  b.char = c; b.kind = 'char';
  c.glass = prop(b.elbows[1], [P(BG.glass, 0xCFE8F5, [0,-.33,-.05]), P(BG.drink, i%2 ? 0x7A0F24 : 0xE8A317, [0,-.335,-.05])]);
  c.plate = prop(b.elbows[0], [P(BG.sph, 0xF4F4F0, [0,-.34,-.1], [.12,.012,.12]), P(BG.sphLo, 0xC8742A, [.02,-.325,-.1], [.05,.025,.04]), P(BG.sphLo, 0x3FA34D, [-.04,-.327,-.08], [.035,.02,.03])]);
  c.phone = prop(b.elbows[1], [P(BG.cube, 0x111111, [0,-.36,-.03], [.07,.13,.012]), P(BG.cube, 0x5EB8FF, [0,-.36,-.037], [.06,.11,.004])]);
  c.mic = prop(b.elbows[1], [P(BG.micH, 0x111114, [0,-.335,-.075], [1,1,1], [Math.PI/2,0,0]),   // microphone in the right fist, at the mouth
    P(BG.cuff, 0x9AA0A6, [0,-.335,-.155], [.62,1,.62], [Math.PI/2,0,0]), P(BG.sph, 0xC4C8CE, [0,-.335,-.18], [.036,.036,.036])]);
  c.laptop = prop(b.g, [P(BG.cube, 0x22242A, [0,HIP_Y+.08,-.32], [.36,.02,.26]), P(BG.cube, 0x22242A, [0,HIP_Y+.21,-.47], [.36,.25,.015], [-.25,0,0]),
    P(BG.cube, 0x9CC9FF, [0,HIP_Y+.21,-.46], [.32,.21,.004], [-.25,0,0])]);
  if(def.does === 'tea'){ c.tray = teaTray(); b.g.add(c.tray); }
  // name tag -> speech bubble
  const el = document.createElement('div'); el.className = 'char-tag' + (def.name === 'BOSS' ? ' boss' : '');
  el.textContent = def.name === 'BOSS' ? '👑 BOSS' : def.name;
  c.el = el; c.tag = new CSS2DObject(el); c.tag.position.set(0, 2.12, 0); b.g.add(c.tag);
  chars.push(c); return c;
}
{
  const used = {}, slotOf = new Map();
  // places in a room go to laptop users first (a VIP room's desk goes to the one who works there)
  const deskFirst = d => d.does === 'laptop' && d.seat !== 'sofa' ? 0 : 1;   // seat:'sofa' = the sofa place (a laptop on the lap)
  [...CH_DEFS].sort((a,b)=>deskFirst(a) - deskFirst(b)).forEach(def=>{ slotOf.set(def, used[def.home] = (used[def.home] || 0)); used[def.home]++; });
  CH_DEFS.forEach((def, i)=>{
    const c = makeChar(def, i), list = HOME_SLOTS[def.home] || HOME_SLOTS.dance, k = slotOf.get(def);
    const slot = list[k % list.length];
    c.home = { pos:slot.pos.clone(), yaw:slot.yaw, sit:!!slot.sit, desk:!!slot.desk, lie:!!slot.lie, y:slot.y || 0, act:def.does || 'chat' };
    if(k >= list.length) c.home.pos.add(new THREE.Vector3(rnd(-.6,.6), 0, rnd(-.6,.6)));
    c.at = c.home; c.style = i % 3;
    c.b.g.position.copy(c.home.pos); c.b.g.rotation.y = c.home.yaw; c.sitK = c.home.sit ? 1 : 0;
    c.lieK = c.home.lie ? 1 : 0; if(c.home.lie) c.b.g.rotation.order = 'YXZ';   // asleep from the start (charsUpdate -> lieUpdate)
    c.nextTrip = def.stay ? Infinity : def.does === 'tea' ? 1 : c.home.lie ? rnd(45, 90) : rnd(8, 40) + (def.home === 'vip1' ? 60 : 0);   // stay: never leaves home
  });
}

/* --- sleepers (home 'sleep'): lieK 0 = standing at the foot of the bean bag, 1 = lying back on it (hips on the bag),
   eased in between, so they sit up / lie down instead of snapping --- */
const LIE_TILT = Math.PI/2 - .3;
const asleep = c => c.home.lie && c.lieK > .5;
function lieUpdate(c, t){
  const b = c.b, g = b.g, k = c.lieK, e = k*k*(3 - 2*k);
  g.rotation.y = c.home.yaw; g.rotation.x = e*LIE_TILT; g.position.set(c.home.pos.x, e*.4, c.home.pos.z);
  c.glass.visible = c.plate.visible = c.phone.visible = c.laptop.visible = c.mic.visible = false;
  b.up.position.y = HIP_Y; b.up.rotation.set(0, 0, 0);
  b.up.scale.set(1, 1, 1 + Math.sin(t*1.6 + c.ph)*.05*e);   // breathing
  pose(b, { hip:[.1*e, .3*e], knee:[.2*e, .6*e], arm:[.15*e, -.1*e], out:[.35*e, .3*e], elbow:[.6*e, .4*e] });
  b.head.rotation.set(.15*e, .4*e, 0);
}
/* --- trips --- */
const MAX_TRIPS = 7;   // at most this many out and about at once (31 people now)
let stallBusy = {};
function tripFor(c){
  if(c.museum) return museumTrip(c);   // the museum: from exhibit to exhibit
  if(c.def.does === 'tea'){   // the next one to bring tea to: somebody in another spot, she stops in front of them
    const who = chars.filter(f=>f !== c && f !== c.served && !f.hidden && !f.leaving && !f.home.lie && f.state !== 'walk' && f.home.act !== 'dj' && f.b.g.position.distanceTo(c.b.g.position) > 2.5);
    const f = pickOne(who); if(!f) return null; c.served = f;
    const g = f.b.g, a = g.rotation.y + rnd(-.4, .4), far = f.sitK > .5 ? 1.15 : .95, pos = new THREE.Vector3(g.position.x - Math.sin(a)*far, 0, g.position.z - Math.cos(a)*far);
    return { pos, yaw:faceYaw(pos, g.position), act:'tea', dur:rnd(4, 7), to:f, where:'tea' };
  }
  // characters.js goes:[...] = the only places this person goes ('dance', 'buffet', 'bar', 'tree', 'vip', 'wash', 'hello',
  // or one VIP room: 'vip2'..'vip5' = over to that room for a while, then back)
  const only = c.goes || c.def.goes, opts = [], add = (w, f, k) => { if(!only || only.includes(k)) opts.push([w, f]); };
  if(only) only.filter(k=>/^vip[2-5]$/.test(k)).forEach(v=>add(1, ()=>{ const z = zb(v), desk = HOME_SLOTS[v][0].pos;
    const pos = z.c.clone().add(new THREE.Vector3(-.2, 0, rnd(-.2,.3))).setY(0); return { pos, yaw:faceYaw(pos, desk), act:'chat', dur:rnd(14,24), where:'vip' }; }, v));
  const wash = c.def.gender === 'f' ? 'washF' : 'washM';
  add(2, ()=>{ const z = zb(wash); const free = [-1,1].filter(s=>!stallBusy[wash+s]); if(!free.length) return null; const s = pickOne(free);
    return { pos:new THREE.Vector3(z.c.x + s*(z.sx/2-.55), 0, z.c.z + z.sz/2 - 1.35), yaw:Math.PI, act:'stall', dur:rnd(7,12), wash, s, where:'wash' }; }, 'wash');
  add(3, ()=>{ const r = PLAN.find(p=>p.id==='dining'), z = zoneBox(r), padL = r.door==='x-' ? 2 : 0, nxT = Math.max(1, Math.floor((z.sx-padL)/3.4));
    const tx = -z.sx/2 + padL + (z.sx-padL)/nxT*(Math.floor(Math.random()*nxT)+.5) + rnd(-.3,.3);
    return { pos:new THREE.Vector3(z.c.x + tx, 0, z.c.z - z.sz/2 + 1.55), yaw:0, act:'eat', dur:rnd(9,15), where:'buffet' }; }, 'buffet');
  if(c.def.home !== 'bar') add(2, ()=>{ const s = barSpot(Math.random() < .5 ? 0 : 1, rnd(0, Math.PI*2)); return { ...s, act:'drink', dur:rnd(8,13), where:'bar' }; }, 'bar');
  if(c.def.home !== 'dance') add(2, ()=>{ const d = zb('dance'); return { pos:new THREE.Vector3(d.c.x + rnd(-.33,.33)*d.sx, 0, d.c.z + rnd(-.33,.33)*d.sz), yaw:rnd(0,6), act:'dance', dur:rnd(10,18), where:'dance' }; }, 'dance');
  add(1.5, ()=>{ const a = Math.PI + rnd(-.7,.7), pos = tree.position.clone().add(new THREE.Vector3(Math.cos(a)*3.1, 0, Math.sin(a)*3.1)).setY(0);
    return { pos, yaw:faceYaw(tree.position, pos), act:'selfie', dur:rnd(5,8), where:'tree' }; }, 'tree');
  add(1, ()=>{ const z = zb(pickOne(['vip2','vip3','vip4'])); const pos = z.c.clone().add(new THREE.Vector3(rnd(-.6,.6), 0, rnd(-.3,.5))).setY(0); return { pos, yaw:rnd(0,6), act:'look', dur:rnd(5,8), where:'vip' }; }, 'vip');
  add(3, ()=>{ const fr = chars.filter(f=>f!==c && f.state==='home' && !f.home.sit && !f.home.lie && !f.hidden && f.home.act !== 'dj'); if(!fr.length) return null;
    const f = pickOne(fr), dir = c.b.g.position.clone().sub(f.b.g.position).setY(0); if(dir.lengthSq() < .01) dir.set(1,0,0); dir.normalize();
    const pos = f.b.g.position.clone().setY(0).add(dir.multiplyScalar(1.05)); return { pos, yaw:faceYaw(pos, f.b.g.position), act:'visit', dur:rnd(7,10), friend:f, where:'hello' }; }, 'hello');
  let tot = opts.reduce((s,o)=>s+o[0], 0), r = Math.random()*tot;
  for(const [w,f] of opts){ if((r -= w) <= 0) return f(); }
  return null;
}
function goWalk(c, dest, then){
  const path = navPath(c.b.g.position, dest.pos); if(!path) return false;
  c.path = path; c.pi = 0; c.dest = dest; c.then = then; c.state = 'walk'; return true;
}
function startTrip(c, t){
  const trip = tripFor(c); if(!trip){ c.nextTrip = t + rnd(10,25); return; }
  if(!goWalk(c, trip, 'trip')){ c.nextTrip = t + rnd(15,30); return; }
  if(trip.wash) stallBusy[trip.wash+trip.s] = c;
  c.trip = trip;
}
function arrive(c, t){
  const d = c.dest;
  if(c.then === 'home'){ c.state = 'home'; c.at = c.home;
    // sleepers nap a good while before the next round; the sitting area's walkers are up again sooner (16 Dec)
    c.nextTrip = t + (c.home.lie ? rnd(90,160) : c.def.home === 'sitting' ? rnd(12,35) : rnd(25,70) + (c.def.home==='vip1' ? 50 : 0)); return; }
  if(c.then === 'sink'){ c.state = 'act'; c.at = { ...d, act:'sink' }; c.until = t + rnd(3,4.5); c.after = 'home'; return; }
  // trip destination
  c.state = 'act'; c.at = d; c.until = t + d.dur; c.after = d.act === 'stall' ? 'sink' : 'home';
  if(d.act === 'stall'){ c.hidden = true; c.b.g.visible = false; }
  if(d.to && !d.to.hidden){ d.yaw = faceYaw(c.b.g.position, d.to.b.g.position); d.to.faceTo = c; d.to.faceUntil = t + d.dur; }   // tea!
  if(d.friend){ talk(c, d.friend, t); d.friend.faceTo = c; d.friend.faceUntil = t + d.dur; }
  else if(CH_LINES[d.where] && Math.random() < .6) say(c, pickOne(CH_LINES[d.where]), t + rnd(.5,2));
}
function leave(c, t){
  if(c.def.does === 'tea'){ c.trip = null; c.until = t + 2; startTrip(c, t); return; }   // straight on to the next one
  if(c.after === 'sink'){
    const w = c.trip.wash, z = zb(w), s = c.trip.s; c.hidden = false; c.b.g.visible = true; stallBusy[w+s] = null;
    const pos = new THREE.Vector3(z.c.x + s*(z.sx/2-.95), 0, z.c.z - z.sz/2 + .95);
    if(goWalk(c, { pos, yaw: s > 0 ? -Math.PI/2 : Math.PI/2 }, 'sink')) return;
  }
  if(c.trip && c.trip.wash){ stallBusy[c.trip.wash+c.trip.s] = null; c.hidden = false; c.b.g.visible = true; }
  c.trip = null;
  if(!goWalk(c, c.home, 'home')){ c.b.g.position.copy(c.home.pos); c.then = 'home'; c.dest = c.home; arrive(c, t); }
}

/* --- talking among themselves: silent (they turn to each other and gesture; no text on screen).
   Words only appear when YOU talk to someone (talk box below). --- */
const sayQ = [];   // pending talk turns: { c, at, dur }
function say(c, text, at, dur = 3.4){ sayQ.push({ c, at, dur }); }
function showSay(c, text, t, dur){ c.talkUntil = t + dur; }
function endSay(c){ c.talkUntil = 0; }
function talk(a, b, t){   // a says a line, b answers with one of theirs, sometimes a once more
  a.faceTo = b; b.faceTo = a; a.faceUntil = b.faceUntil = t + 9;
  say(a, pickOne(a.def.lines), t + .3); say(b, pickOne(b.def.lines), t + 3.6);
  if(Math.random() < .5) say(a, pickOne(CH_LINES.hello || a.def.lines), t + 6.9, 2.6);
}
let nextChat = 4;
function chatter(t){
  if(t < nextChat) return; nextChat = t + rnd(3.5, 7);
  const idle = chars.filter(c=>(c.state==='home' || c.state==='act') && !c.hidden && !(c.home.lie && c.lieK > 0) && c.talkUntil < t && !sayQ.some(q=>q.c===c) && c.at && c.at.act !== 'stall' && c.at.act !== 'dj' && c.def.does !== 'tea');   // the DJ keeps playing, T-Aunty keeps going
  const a = pickOne(idle); if(!a) return;
  if(a.name === 'BOSS' && a.state === 'home'){ say(a, pickOne(a.def.lines), t); return; }   // talking to the Teams call
  const near = idle.filter(b=>b!==a && b.b.g.position.distanceTo(a.b.g.position) < 2.9);
  if(near.length) talk(a, pickOne(near), t);
}

/* --- poses --- */
function poseWalk(c, dt){
  const b = c.b; c.wph += dt*6.5; const sw = Math.sin(c.wph), co = Math.cos(c.wph); c.mic.visible = false;
  pose(b, { hip:[sw*.42, -sw*.42], knee:[.15 + .55*Math.max(0, co), .15 + .55*Math.max(0, -co)], arm:[-sw*.4, sw*.4], elbow:[.3, .3] });
  b.up.position.y = HIP_Y + Math.abs(co)*.02; b.up.rotation.set(0, sw*.08, 0); b.head.rotation.set(0, 0, 0);
}
function poseAct(c, act, t, talking){
  const b = c.b, ph = c.ph, sw = Math.sin(t*1.1 + ph), tk = talking ? 1 : 0, wave = Math.sin(t*5 + ph);
  b.up.position.y = HIP_Y; b.up.rotation.set(0, 0, 0); b.head.rotation.set(0, 0, 0); b.g.position.y = c.state === 'home' && c.home.y || 0;
  c.glass.visible = act === 'drink'; c.plate.visible = act === 'eat'; c.phone.visible = act === 'selfie' || (act === 'chat' && !talking && Math.sin(t*.3+ph) > .6);
  c.laptop.visible = act === 'laptop' && !(c.at && c.at.desk);   // at a desk he uses the desk's own laptop
  c.mic.visible = act === 'sing';
  if(act === 'sing'){   // the Mic Tysons: mic at the mouth, the free hand up to the crowd, bobbing to the beat
    const beat = t*7 + ph, s = Math.sin(beat), hop = Math.abs(Math.sin(beat/2));
    b.g.position.y = hop*.025; b.up.rotation.z = s*.07; b.up.rotation.x = -.06;
    b.head.rotation.x = -.12 + s*.08; b.head.rotation.y = .18 + Math.sin(beat*.5)*.1;
    pose(b, { hip:[.06 + s*.06, .06 - s*.06], knee:[.18 + hop*.2, .18 + (1-hop)*.2], arm:[.2, .9], out:[tk ? .3 : 2.3 + s*.35, -.6], elbow:[.35, 1.9 + Math.sin(beat*2)*.05] });
    return;
  }
  if(act === 'dj'){   // behind the decks: nodding, left hand (his tattooed arm) in the air
    const kn = .1 + Math.abs(Math.sin(t*4))*.15; b.head.rotation.x = Math.sin(t*8)*.18; b.up.rotation.z = Math.sin(t*4)*.05;
    pose(b, { hip:[0, 0], knee:[kn, kn], arm:[0, .9], out:[2.6 + Math.sin(t*4)*.3, 0], elbow:[.3, 1.0 + Math.sin(t*8)*.1] }); return;
  }
  const sit = c.sitK, hip = 1.5*sit, knee = 1.5*sit;
  if(act === 'dance'){
    const d = t*8 + ph, s = Math.sin(d), hop = Math.abs(Math.sin(d/2));
    if(!c.faceTo) b.g.rotation.y = Math.sin(t*1.3 + ph)*1.1 + ph;
    b.g.position.y = hop*.06; b.up.rotation.z = s*.1; b.head.rotation.x = Math.sin(d)*.12;
    const legs = { hip:[.15 + s*.15, .15 - s*.15], knee:[.3 + hop*.3, .3 + (1-hop)*.3] };
    if(c.style === 0) pose(b, { ...legs, arm:[0, 0], out:[2.5 + s*.35, 2.5 - s*.35], elbow:[.3, .3] });             // hands up!
    else if(c.style === 1) pose(b, { ...legs, arm:[.6 + s*.6, .6 - s*.6], elbow:[1.7, 1.7] });                      // fists pumping
    else pose(b, { ...legs, arm:[.2, 0], out:[.2, 2.6 + s*.25], elbow:[1.5, .1] });                                 // disco point
    return;
  }
  if(act === 'laptop'){   // typing, looking down at the screen
    const ty = Math.sin(t*14 + ph)*.05;
    pose(b, { hip:[hip, hip], knee:[knee, knee], arm:[.5 + ty, .5 - ty], out:[-.15, -.15], elbow:[1.25, 1.25] }); b.head.rotation.x = talking ? 0 : .4; return;
  }
  if(sit > .5){   // chatting on the sofa
    const g2 = talking ? Math.max(0, wave) : 0;
    pose(b, { hip:[hip, hip], knee:[knee, knee], arm:[.45, .45 + g2*.6], out:[.05, .1], elbow:[.7, .8 + g2*.6] });
    b.head.rotation.y = c.faceTo ? 0 : Math.sin(t*.7 + ph)*.5; return;
  }
  const legs = { hip:[sw*.03 + hip, -sw*.03 + hip], knee:[.04 + knee, .04 + knee] };
  if(act === 'meeting'){   // on the Teams call: nodding, explaining with one hand
    pose(b, { ...legs, arm:[-.1, .35 + tk*.4 + Math.sin(t*2.2)*.15], out:[.05, .15], elbow:[.3, 1.1 + tk*.5*wave] }); b.head.rotation.x = Math.sin(t*1.7)*.08; return; }
  if(act === 'drink'){ const sip = Math.max(0, Math.sin(t*.6 + ph*3)) ** 8;
    pose(b, { ...legs, arm:[.05 + tk*.2*wave, .35 + sip*.5], out:[.05, .1], elbow:[.3 + tk*.8, 1.3 + sip*.9] }); b.head.rotation.x = -sip*.25; return; }
  if(act === 'eat'){ const bite = Math.max(0, Math.sin(t*1.3 + ph)) ** 6;
    pose(b, { ...legs, arm:[.45, .45 + bite*.4], out:[.05, .1], elbow:[1.45, 1.1 + bite*1.1] }); b.head.rotation.x = .15 - bite*.2; return; }
  if(act === 'selfie'){
    pose(b, { ...legs, arm:[.2, 1.95], out:[.05, .15], elbow:[.3, .35] }); b.head.rotation.set(-.1, .25, .15); return; }
  if(act === 'sink'){ const r = Math.sin(t*9)*.08;
    pose(b, { ...legs, arm:[.75 + r, .75 - r], out:[-.2, -.2], elbow:[.8, .8] }); b.head.rotation.x = .3; return; }
  if(act === 'look'){ pose(b, { ...legs, arm:[.05, .05], out:[.05, .08], elbow:[.25, .3] }); b.head.rotation.y = Math.sin(t*.9 + ph)*.7; return; }
  // chat / visit / idle standing
  pose(b, { ...legs, arm:[.05 + tk*.3*Math.max(0,-wave), .05 + tk*(.55 + .3*wave)], out:[.05, .08], elbow:[.25 + tk*.6, .3 + tk*.9] });
}

/* --- per frame --- */
/* --- real-looking people: Blender + MakeHuman (MPFB) models in people/models/<name>.glb, Draco-compressed.
   clips.glb carries the shared animation clips (MP_*) on a bare skeleton (no mesh); every model has the same bone
   names (game rig), so one set of clips drives everybody. Kept apart from any person's model so a rebuild in
   Blender can't break everyone's moves. Loaded once the map is on screen; needs a web server (file:// keeps the
   cartoon people), and anyone whose model fails to load stays a cartoon. --- */
const REAL_CLIP = { walk:'MP_Walk', walkFormal:'MP_WalkFormal', idle:'MP_Idle', talk:'MP_Talk', dance:'MP_Dance', sit:'MP_Sit', sitTalk:'MP_SitTalk', interact:'MP_Interact' };
let realState = 'idle';   // idle -> loading -> done
// the party characters that have a real-looking model in people/models/<name>.glb; add a name here after building its model.
// Everyone else (the rest of the team from the photo, added 15 Dec) stays a cartoon on High too.
const REAL_MODELS = new Set(['BOSS','Thilina','Thusitha','Chamod','Varuna','Sanjula','Prasan','Suraj','Dineth','Anurudda','Duka','Gayan','Deshika','Kalana',
  'Shamendra','Eranga','Gihan','Lakshan','Lawan','Janith','Janak','Ishanka','Manjula','Thisanga','Thiwanka','Prabash','Nomina',
  'Navoda','Imandi','Bonani','Sanduni','Shanada',
  'Avantha','Chamith','GayanC','Haritha','Harshana','Pulasthi','Sampath','Thilanka','Thisara','Binuri','Harshani','Hashini','Maleesha','Sasvi','Wasana','ChamodH','Chanaka','Aunty']);
async function loadRealPeople(){
  if(realState !== 'idle' || location.protocol === 'file:') return; realState = 'loading';
  try {
    const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js')]);
    const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/'));
    const load = name => loader.loadAsync(`people/models/${name.toLowerCase()}.glb`).catch(()=>null);
    const anim = await load('clips'); if(!anim || !anim.animations.length) return;
    const clips = anim.animations, bossHip = restHip(anim.scene);   // the hip height of the skeleton the clips were made on
    realKit = { load, clips, bossHip }; youReal(); if(MUS) EXH.st.forEach(statueReal);   // your own body (third person) gets its real model too
    // the rest: 4 downloads at a time (one by one was slow on mobile data: ~21 MB in all); each person changes from
    // cartoon to real as soon as their model is in. The people first, then the extras: DJ, sleepers (named: <name>.glb),
    // washroom people, the Trio (people/blender/extras.py, chanaka.py)
    // putting a model in (shrinking its pictures, first draw) takes a moment: never during the fly-through, it would stutter
    const calm = () => new Promise(r => { const chk = () => intro ? setTimeout(chk, 250) : r(); chk(); });
    const jobs = [];
    for(const c of chars){ if(REAL_MODELS.has(c.name)) jobs.push(() => load(c.name).then(async gl => { await calm(); gl && attachReal(c, gl.scene, clips, bossHip); })); }   // no model yet: stays a cartoon (and no 404)
    for(const b of buddies){ const f = extraFile(b); if(f) jobs.push(() => load(f).then(async gl => { await calm(); gl && attachExtra(b, gl.scene, clips, bossHip); })); }
    let next = 0; const lane = async () => { while(next < jobs.length){ const j = jobs[next++]; try { await j(); } catch(e){ console.warn('people model', e); } } };
    await Promise.all([lane(), lane(), lane(), lane()]);
  } catch(e){ console.warn('people models', e); }
  finally { realState = 'done'; }
}
function restHip(root){ root.updateMatrixWorld(true); const p = root.getObjectByName('pelvis'); return p ? p.getWorldPosition(new THREE.Vector3()).y - root.getWorldPosition(new THREE.Vector3()).y : 0.9; }
// The models carry 1024 px pictures: 15 people = ~120 of them = ~680 MB of GPU memory, which crashes phones.
// Shrink each picture once before it reaches the GPU: 512 px on computers, 256 px on phones (~170 / ~45 MB).
const REAL_TEX = isTouch ? 256 : 512;
function shrinkTex(t){
  const img = t && t.image; if(!img || t.userData.shrunk) return;
  const w = img.width, h = img.height, s = REAL_TEX / Math.max(w, h); t.userData.shrunk = true; if(!(s < 1)) return;
  const cv = document.createElement('canvas'); cv.width = Math.round(w*s); cv.height = Math.round(h*s);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);   // same orientation as the decoded picture (flipY stays as the loader set it)
  t.image = cv; t.needsUpdate = true; if(img.close) img.close();
}
function extraFile(b){
  if(b.char || !b.kind) return null;
  if(b.kind === 'puke') return 'extra-washm';
  if(b.kind === 'wash') return b.woman ? 'extra-washf' : 'extra-washm';
  if(b.kind === 'trio') return 'extra-trio' + (b.k + 1);
  return null;
}
// a microphone in a real model's right hand (the singers); returned so it can be shown only while they sing
function realMic(m){
  m.updateMatrixWorld(true);
  const hand = m.getObjectByName('hand_r'); if(!hand) return null;
  const mic = new THREE.Group(), s = 1 / hand.getWorldScale(new THREE.Vector3()).x;   // world metres -> bone units
  mic.scale.setScalar(s);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.018, .013, .17, 10), mat(0x18181C, { metalness:.5, roughness:.4 })); body.position.y = .06; mic.add(body);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 10), mat(0x9A9AA2, { metalness:.8, roughness:.35 })); ball.position.y = .16; mic.add(ball);
  mic.position.set(0, .07*s, .03*s); hand.add(mic); mic.visible = false; return mic;
}
// an extra (DJ, sleepers, washroom people, the Trio): same set-up as a named person, the cartoon's speech bubble stays
function attachExtra(b, m, clips, bossHip){
  const g = b.g, k = restHip(m) / bossHip;
  prepReal(m);
  for(const ch of g.children) if(!ch.isCSS2DObject) ch.visible = false;
  g.add(m); m.scale.setScalar(1 / g.scale.x);   // the cartoon group may be scaled: keep the real model life-size
  const R = b.real = realMixer(m, clips, k, Math.PI);
  if(b.kind === 'sleep') R.mix.timeScale = .35;   // lying still, just breathing
}
// material fixes shared by every real model
function prepReal(m){
  m.rotation.y = Math.PI;   // the models face +z, the people here face -z
  m.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled = false;
    const mt = o.material; ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'].forEach(key=>shrinkTex(mt[key]));
    if(mt.map && (mt.transparent || mt.alphaTest)){ mt.transparent = false; mt.alphaTest = .45; mt.depthWrite = true; }
    mt.emissive = new THREE.Color(mt.map ? 0xffffff : mt.color); mt.emissiveMap = mt.map || null; mt.emissiveIntensity = mt.map ? .38 : .3;
    if(/beard/.test(mt.name)){ mt.color.set(0x2a211b); mt.emissive.set(0x2a211b); }
    mt.metalness = 0; });
}
function realMixer(m, clips, k){
  const mix = new THREE.AnimationMixer(m), acts = {};
  for(const [key, name] of Object.entries(REAL_CLIP)){
    let clip = THREE.AnimationClip.findByName(clips, name); if(!clip) continue;
    if(Math.abs(k - 1) > .01){ clip = clip.clone(); const tr = clip.tracks.find(t=>t.name === 'pelvis.position'); if(tr) for(let i=0;i<tr.values.length;i++) tr.values[i] *= k; }
    acts[key] = mix.clipAction(clip);
  }
  return { m, mix, acts, cur:null, k };
}
function extrasRealUpdate(t, dt){
  for(const b of buddies){
    const R = b.real; if(!R || !b.g.visible || b.kind === 'trio' || b.kind === 'puke') continue;   // puke: pukeUpdate   // the trio: trioUpdate (one clock for all three)
    let key = 'idle';
    if(b.kind === 'wash') key = b.seated ? (b.shy ? 'sitTalk' : 'sit') : b.shy ? 'talk' : 'idle';
    realPlay(b, key); R.mix.update(dt);
  }
}
function attachReal(c, m, clips, bossHip){
  const g = c.b.g, hip = restHip(m), k = hip / bossHip;
  m.rotation.y = Math.PI;   // the models face +z, the people here face -z
  m.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled = false;
    const mt = o.material; ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'].forEach(key=>shrinkTex(mt[key]));
    if(mt.map && (mt.transparent || mt.alphaTest)){ mt.transparent = false; mt.alphaTest = .45; mt.depthWrite = true; }
    // the party is dark: a little self-light from their own colours keeps faces and clothes readable
    mt.emissive = new THREE.Color(mt.map ? 0xffffff : mt.color); mt.emissiveMap = mt.map || null; mt.emissiveIntensity = mt.map ? .38 : .3;
    if(/beard/.test(mt.name)){ mt.color.set(0x2a211b); mt.emissive.set(0x2a211b); }   // beards: near-black like their hair
    mt.metalness = 0; });
  for(const ch of g.children) if(ch !== c.tag && ch !== c.laptop && ch !== c.tray && ch !== teaSay.o) ch.visible = false;
  g.scale.set(1, 1, 1); g.add(m);
  const mix = new THREE.AnimationMixer(m), acts = {};
  for(const [key, name] of Object.entries(REAL_CLIP)){
    let clip = THREE.AnimationClip.findByName(clips, name); if(!clip) continue;
    if(Math.abs(k - 1) > .01){ clip = clip.clone(); const tr = clip.tracks.find(t=>t.name === 'pelvis.position'); if(tr) for(let i=0;i<tr.values.length;i++) tr.values[i] *= k; }
    acts[key] = mix.clipAction(clip);
  }
  c.real = { m, mix, acts, cur:null, k };
  if(c.def.does === 'sing') c.real.mic = realMic(m);   // the Mic Tysons: a mic, shown while they sing
  if(c.def.does === 'laptop') c.real.lap = lapLaptop(g);   // a laptop on the lap when they work away from a desk (VIP sofa)
  realPlay(c, 'idle', 0);
}
function realPlay(c, key, fade = .35){
  const R = c.real; if(!R || R.cur === key || !R.acts[key]) return;
  const next = R.acts[key].reset().setEffectiveWeight(1).fadeIn(fade).play();
  next.time = Math.random() * next.getClip().duration;
  if(R.cur && R.acts[R.cur]) R.acts[R.cur].fadeOut(fade);
  R.cur = key;
}
// typing at a desk (real model): the sitting clip has the hands on the lap, so after it the upper arms swing forward and
// the forearms reach out flat to the keyboard, with a small typing tap. Swung about the person's own right-hand axis
// in world space, so it does not depend on each bone's local axes.
const _dq = new THREE.Quaternion(), _dp = new THREE.Quaternion(), _dw = new THREE.Quaternion(), _dr = new THREE.Vector3();
function deskTilt(bone, axis, a){
  bone.parent.getWorldQuaternion(_dp); _dw.setFromAxisAngle(axis, a);
  bone.quaternion.premultiply(_dq.copy(_dp).invert().multiply(_dw).multiply(_dp));   // parent⁻¹ · turn · parent
}
function deskArms(c, t, up = .7, fore = .15){
  const m = c.real.m, yaw = c.b.g.rotation.y; _dr.set(Math.cos(yaw), 0, -Math.sin(yaw));
  m.updateMatrixWorld(true);
  ['l', 'r'].forEach((s, i)=>{
    const ua = m.getObjectByName('upperarm_' + s), la = m.getObjectByName('lowerarm_' + s); if(!ua || !la) return;
    const tap = Math.max(0, Math.sin(t*13 + i*1.9)) * .06;
    deskTilt(ua, _dr, up); ua.updateMatrixWorld(true); deskTilt(la, _dr, fore + tap);
  });
}
// a laptop on a real model's lap (sitting clip: thighs ~.6 up, knees ~.3 in front of the feet... the group origin is
// at the feet, the hips .27 behind them): base on the thighs, lid up, screen facing the person
const LAP_AT = { y:.64, z:.02 }, LAP_ARM = { up:.45, fore:.35 };   // where the laptop sits, how far the arms reach to it
function lapLaptop(g){
  const lap = new THREE.Group(), dark = mat(0x22242A, { roughness:.4 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .24), dark); lap.add(base);
  const lid = new THREE.Group(); lid.position.set(0, .01, -.12); lid.rotation.x = .25; lap.add(lid);
  const back = new THREE.Mesh(new THREE.BoxGeometry(.34, .23, .012), dark); back.position.y = .115; lid.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.3, .19), new THREE.MeshBasicMaterial({ color:0x9CC9FF, toneMapped:false })); scr.position.set(0, .115, .007); lid.add(scr);
  lap.position.set(0, LAP_AT.y, LAP_AT.z); lap.visible = false; g.add(lap); return lap;
}
// the DJ's left hand in the air (real model): after the dance clip, the upper arm and the forearm are turned to point
// up (a little forward and out), pumping to the beat. aimBone turns a bone so it points along a world direction.
const _ab = new THREE.Vector3(), _ac = new THREE.Vector3(), _aq = new THREE.Quaternion(), _ad = new THREE.Vector3();
function aimBone(bone, dir){
  const child = bone.children.find(o=>o.isBone); if(!child) return;
  bone.updateMatrixWorld(true); bone.getWorldPosition(_ab); child.getWorldPosition(_ac);
  _aq.setFromUnitVectors(_ac.sub(_ab).normalize(), dir);
  bone.parent.getWorldQuaternion(_dp);
  bone.quaternion.premultiply(_dq.copy(_dp).invert().multiply(_aq).multiply(_dp));
}
function djArm(real, g, t){
  const m = real.m, ua = m.getObjectByName('upperarm_l'), la = m.getObjectByName('lowerarm_l'); if(!ua || !la) return;
  const yaw = g.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), lx = -Math.cos(yaw), lz = Math.sin(yaw);   // forward, his left
  const pump = Math.sin(t*Math.PI*2.2);
  m.updateMatrixWorld(true);
  aimBone(ua, _ad.set(fx*.3 + lx*.35, 1, fz*.3 + lz*.35).normalize());
  aimBone(la, _ad.set(fx*(.25 + pump*.3) + lx*.1, 1, fz*(.25 + pump*.3) + lz*.1).normalize());
}
// the Mic Tysons singing (real model): after the clip, the right arm is bent (two-bone IK, elbow down and out) so the
// mic's head sits right in front of the mouth, the mic pointing up and back at it like a singer holds it. Two passes:
// the second one corrects by how far the mic's head still is from the mouth.
const _sS = new THREE.Vector3(), _sE = new THREE.Vector3(), _sH = new THREE.Vector3(), _sW = new THREE.Vector3(), _sM = new THREE.Vector3(),
  _sD = new THREE.Vector3(), _sP = new THREE.Vector3(), _sA = new THREE.Vector3(), _sB = new THREE.Vector3(), _sq = new THREE.Quaternion();
function twoBone(ua, la, hand, W, pole){
  ua.getWorldPosition(_sS); la.getWorldPosition(_sE); hand.getWorldPosition(_sH);
  const a = _sS.distanceTo(_sE), b = _sE.distanceTo(_sH);
  _sD.subVectors(W, _sS); const d = Math.min(_sD.length(), a + b - 1e-3); _sD.normalize();
  const cosA = Math.max(-1, Math.min(1, (a*a + d*d - b*b) / (2*a*d))), sinA = Math.sqrt(1 - cosA*cosA);
  _sP.copy(pole).addScaledVector(_sD, -pole.dot(_sD)).normalize();
  const E = _sE.copy(_sS).addScaledVector(_sD, a*cosA).addScaledVector(_sP, a*sinA);
  aimBone(ua, _ad.subVectors(E, _sS).normalize()); ua.updateMatrixWorld(true);
  const Wd = _sB.copy(_sS).addScaledVector(_sD, d);
  aimBone(la, _ad.subVectors(Wd, E).normalize()); la.updateMatrixWorld(true);
}
function aimMic(hand, mic, dir){   // turn the hand so the mic (its local +y) points along dir
  hand.updateMatrixWorld(true);
  const now = _sA.set(0, 1, 0).applyQuaternion(mic.getWorldQuaternion(_sq)).normalize();
  _aq.setFromUnitVectors(now, dir); hand.parent.getWorldQuaternion(_dp);
  hand.quaternion.premultiply(_dq.copy(_dp).invert().multiply(_aq).multiply(_dp)); hand.updateMatrixWorld(true);
}
function singArm(c, t){
  const R = c.real, m = R.m, mic = R.mic, ua = m.getObjectByName('upperarm_r'), la = m.getObjectByName('lowerarm_r'),
    hand = m.getObjectByName('hand_r'), head = m.getObjectByName('head'); if(!ua || !la || !hand || !head || !mic) return;
  const yaw = c.b.g.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);   // forward, his right
  m.updateMatrixWorld(true);
  // the mouth: up and forward from the head bone (which sits at the top of the neck); the mic sways a little with the song
  const sway = Math.sin(t*3.5)*.012;
  head.getWorldPosition(_sM); _sM.x += fx*MIC_AT.fwd; _sM.z += fz*MIC_AT.fwd; _sM.y += MIC_AT.up + sway;
  const dir = new THREE.Vector3(-fx*.45 - rx*.12, .88, -fz*.45 - rz*.12).normalize();   // up, tilted back toward the mouth
  const pole = new THREE.Vector3(rx*.7 - fx*.1, -1, rz*.7 - fz*.1);                       // elbow down and out to his right
  const ball = mic.children[1];
  _sW.copy(_sM).addScaledVector(dir, -.24);                                                 // first guess for the wrist
  for(let i = 0; i < 2; i++){
    twoBone(ua, la, hand, _sW, pole); aimMic(hand, mic, dir);
    ball.getWorldPosition(_sH); _sW.add(_sA.subVectors(_sM, _sH));                         // move the wrist by the miss
  }
}
const MIC_AT = { fwd:.1, up:-.055 };   // where the mic's head goes, from the head bone (metres): at the mouth, the face still shows
function realUpdate(t, dt){
  for(const c of chars){
    const R = c.real; if(!R || c.hidden || c.out) continue;   // out cold: outUpdate
    const at = c.state === 'home' ? c.home : (c.at || c.home), talking = c.talkUntil > t || c.withPlayer;
    let key = 'idle';
    const stopped = c.state === 'walk' && (c.withPlayer || c === nearChar || comingFor(c));   // stopped on the way for you
    if(stopped) key = talking ? 'talk' : 'idle';
    else if(c.state === 'walk' && c.sitK <= 0) key = c.name === 'BOSS' ? 'walkFormal' : 'walk';
    else if(c.sitK > .5) key = talking ? 'sitTalk' : 'sit';
    else if(!c.withPlayer && (at.act === 'dance' || at.act === 'dj' || (at.act === 'sing' && !talking))) key = 'dance';
    else if(at.act === 'meeting' || talking || at.act === 'visit' || at.act === 'chat') key = 'talk';
    realPlay(c, key);
    R.mix.timeScale = asleep(c) ? .35 : 1;   // asleep: lying still, just breathing
    if(c.sitK > 0) c.b.g.position.y = 0;   // the sitting clip already lowers the hips
    c.laptop.visible = false;              // the cartoon laptop does not sit on a real lap
    if(c.woozy) unbend(R);
    R.mix.update(dt);
    if(c.woozy) keepPose(R);
    if(at.desk && c.sitK > .5 && !talking) deskArms(c, t);
    const onLap = R.lap && at.act === 'laptop' && !at.desk && c.state === 'home' && c.sitK > .5;   // working on the sofa
    if(R.lap){ R.lap.visible = onLap; if(onLap && !talking){ R.lap.position.set(0, LAP_AT.y, LAP_AT.z); deskArms(c, t, LAP_ARM.up, LAP_ARM.fore); } }
    const sing = at.act === 'sing' && c.state !== 'walk';
    if(R.mic) R.mic.visible = sing;
    if(sing) singArm(c, t);
    if(at.act === 'dj' && key === 'dance') djArm(R, c.b.g, t);
    if(c.woozy && c.state !== 'walk') woozyReal(c, t);
    if(c.tray) trayArms(c);
  }
}
/* ================= THE MORNING AFTER (people/after-party.js: who, where, what they say) =================
   out   = asleep on the floor. Posed once (cartoon and again when the real model is in), then only a little breathing: no
           clip runs, so a floor full of people costs less than the party did.
   woozy = a hangover: hands on the head, swaying. The others don't drink: wide awake.
   One pose works for both kinds of body: it is a direction for each limb, seen from the person (DIR: out to the side, up
   toward the head, out of the chest); the cartoon joints and the real bones (aimBone) are pointed that way. */
const DIR = (out, up, front) => [out, up, front];
const _od = new THREE.Vector3(), _oq = new THREE.Quaternion(), _down1 = new THREE.Vector3(0, -1, 0), _ov = new THREE.Vector3();
const OUT_POSE = {   // [left, right]: ua / fa = upper arm / forearm, th / sh = thigh / shin; tilt 1 = on the back, -1 = on the belly; roll = onto the side
  star:  { tilt:1,  ua:[DIR(1,.35,0), DIR(1,.75,0)],   fa:[DIR(.8,.8,0), DIR(.35,1,0)],     th:[DIR(.5,-1,0), DIR(.35,-1,0)],  sh:[DIR(.2,-1,0), DIR(.45,-1,0)], head:.6 },
  hand:  { tilt:1,  ua:[DIR(.45,-1,.05), DIR(.8,.9,0)], fa:[DIR(-.85,.15,.55), DIR(-.45,.95,0)], th:[DIR(.12,-.75,.65), DIR(.2,-1,0)], sh:[DIR(.12,-.75,-.6), DIR(.08,-1,0)], head:-.5 },
  flat:  { tilt:-1, ua:[DIR(.3,-1,0), DIR(.35,-1,0)],  fa:[DIR(.15,-1,0), DIR(.3,-1,0)],    th:[DIR(.12,-1,0), DIR(.2,-1,0)],  sh:[DIR(.05,-1,0), DIR(.25,-1,0)], head:1.1 },
  belly: { tilt:-1, ua:[DIR(1,.5,0), DIR(.6,-.9,0)],   fa:[DIR(.15,1,0), DIR(.2,-1,0)],     th:[DIR(.2,-1,0), DIR(1,-.5,0)],   sh:[DIR(.1,-1,0), DIR(.05,-1,0)], head:-1.1 },
  side:  { tilt:1, roll:Math.PI/2, ua:[DIR(0,-.35,.95), DIR(0,.1,1)], fa:[DIR(0,.75,.6), DIR(0,.95,.2)], th:[DIR(0,-.6,.8), DIR(0,-.3,.95)], sh:[DIR(0,-.75,-.65), DIR(0,-.85,-.5)], head:0 }
};
const limbDir = (d, s, out) => out.set(s*d[0], d[1], -d[2]).normalize();
function aimCartoon(up, low, a, b, s){   // the two parts of a cartoon arm / leg point down at rest
  up.quaternion.setFromUnitVectors(_down1, limbDir(a, s, _od));
  low.quaternion.setFromUnitVectors(_down1, limbDir(b, s, _od).applyQuaternion(_oq.copy(up.quaternion).invert()));
}
function lowestY(root){   // the lowest point of what is drawn (real models: with their bones), from every 3rd point
  let y = Infinity; root.updateMatrixWorld(true);
  root.traverseVisible(o=>{ if(!o.isMesh) return; const n = o.geometry.attributes.position.count;
    for(let i = 0; i < n; i += 3){ o.getVertexPosition(i, _ov).applyMatrix4(o.matrixWorld); if(_ov.y < y) y = _ov.y; } });
  return y;
}
function shutEyes(m){   // the models have no eyelids that move: the eyeballs get the colour of the skin, so they look closed
  let body, eyes; m.traverse(o=>{ if(!o.isMesh) return; if(/\.body\./.test(o.material.name)) body = o; else if(/low-poly/.test(o.material.name)) eyes = o; });
  if(!eyes || !body || !body.material.map) return;
  const cv = document.createElement('canvas'); cv.width = cv.height = 16; const x = cv.getContext('2d'); x.drawImage(body.material.map.image, 0, 0, 16, 16);
  const d = x.getImageData(0, 0, 16, 16).data, a = [0, 0, 0]; for(let i = 0; i < d.length; i += 4) for(let k = 0; k < 3; k++) a[k] += d[i + k]/256;
  const col = new THREE.Color().setRGB(a[0]/255*.85, a[1]/255*.85, a[2]/255*.85, THREE.SRGBColorSpace);
  eyes.material = new THREE.MeshStandardMaterial({ color:col, emissive:col, emissiveIntensity:.38, roughness:.8 });
}
function outPose(c){
  const b = c.b, g = b.g, P0 = OUT_POSE[c.out.pose] || OUT_POSE.star, R = c.real;
  [c.glass, c.plate, c.phone, c.laptop, c.mic].forEach(p=>{ p.visible = false; });
  if(c.real){ b.up.visible = false; b.legs.forEach(l=>l.visible = false); }
  g.quaternion.copy(c.out.q); g.position.copy(c.out.feet); g.updateMatrixWorld(true);
  [-1, 1].forEach((s, k)=>{ aimCartoon(b.arms[k], b.elbows[k], P0.ua[k], P0.fa[k], s); aimCartoon(b.legs[k], b.knees[k], P0.th[k], P0.sh[k], s); });
  b.up.position.y = HIP_Y; b.up.rotation.set(0, 0, 0); b.head.rotation.set(0, P0.head, 0);
  if(R){
    const m = R.m; shutEyes(m); realPlay(c, 'idle', 0); R.acts.idle.time = 0; R.mix.update(.001); if(R.mic) R.mic.visible = false; if(R.lap) R.lap.visible = false;
    const aim = (n, d, s)=>{ const o = m.getObjectByName(n); if(!o) return; aimBone(o, limbDir(d, s, new THREE.Vector3()).applyQuaternion(g.quaternion)); o.updateMatrixWorld(true); };
    m.updateMatrixWorld(true);
    [-1, 1].forEach((s, k)=>{ const e = k ? '_r' : '_l'; aim('upperarm' + e, P0.ua[k], s); aim('lowerarm' + e, P0.fa[k], s); aim('thigh' + e, P0.th[k], s); aim('calf' + e, P0.sh[k], s);
      if(P0.tilt < 0) aim('foot' + e, DIR(.2, -1, 0), s); });   // on the belly: toes stretched, not standing on them
    const ax = _od.set(0, 1, 0).applyQuaternion(g.quaternion).clone();   // turn the head round the neck
    ['neck_01', 'head'].forEach(n=>{ const o = m.getObjectByName(n); if(o){ deskTilt(o, ax, P0.head/2); o.updateMatrixWorld(true); } });
  }
  g.position.y -= lowestY(R ? R.m : g) + .015 - tileTop(c.out.head.x, c.out.head.z);
  c.out.posed = R ? 'real' : 'cartoon';
}
function outUpdate(c, t){
  if(c.out.posed !== (c.real ? 'real' : 'cartoon')) outPose(c);
  const br = 1 + Math.sin(t*1.6 + c.ph)*.018;   // breathing
  if(c.real) c.real.m.scale.z = br; else c.b.up.scale.z = 1 + (br - 1)*2;
  const z = c.out.zzz, k = (t*.35 + c.ph) % 1;   // 💤 floats up from the head
  z.position.set(c.out.head.x + Math.sin(k*6)*.08, .4 + k*.75, c.out.head.z); z.scale.setScalar(.14 + k*.16); z.material.opacity = Math.sin(k*Math.PI)*.95;
}
// Bending bones on top of a clip: the mixer writes a bone only when the clip's value changes, so on a still bone the bend of
// the last frame would stay and add up (people folded in two). unbend puts the clip's own pose back before each mixer update.
const BENT = ['spine_01', 'spine_02', 'neck_01', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'];
function unbend(R){ if(R.clean) for(const [o, q] of R.clean) o.quaternion.copy(q); }
function keepPose(R){ R.clean ||= BENT.map(n=>R.m.getObjectByName(n)).filter(Boolean).map(o=>[o, new THREE.Quaternion()]); for(const [o, q] of R.clean) q.copy(o.quaternion); }
// a hangover: sitting = both hands on the head, standing = one hand, and the whole body sways
function woozyPose(c, t){
  const b = c.b, g = b.g, sit = c.sitK > .5, s = Math.sin(t*.9 + c.ph);
  c.glass.visible = c.plate.visible = c.phone.visible = c.laptop.visible = c.mic.visible = false;
  g.rotation.z = sit ? 0 : s*.07;
  if(c.real) return;   // woozyReal
  b.up.rotation.x = sit ? -.4 + s*.04 : -.1; b.head.rotation.set(-.3 + s*.05, s*.15, 0);
  for(const k of sit ? [0, 1] : [1]) aimCartoon(b.arms[k], b.elbows[k], DIR(.55, .3, .8), DIR(-.62, .68, -.3), k ? 1 : -1);
}
function woozyReal(c, t){
  const m = c.real.m, yaw = c.b.g.rotation.y, sit = c.sitK > .5, s = Math.sin(t*.9 + c.ph), bone = n => m.getObjectByName(n);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw), ax = new THREE.Vector3(rx, 0, rz);
  const sp = bone('spine_01'), nk = bone('neck_01'), hd = bone('head'); if(!sp || !nk || !hd) return;
  m.updateMatrixWorld(true); deskTilt(sp, ax, (sit ? -.42 : -.12) + s*.03); sp.updateMatrixWorld(true); deskTilt(nk, ax, -.3 + s*.05); nk.updateMatrixWorld(true);
  hd.getWorldPosition(_sM);
  for(const q of sit ? [-1, 1] : [1]){ const e = q < 0 ? '_l' : '_r';
    _sW.set(_sM.x + fx*.1 + rx*q*.13, _sM.y + .03, _sM.z + fz*.1 + rz*q*.13);   // the wrist beside the cheek, fingers up to the temple
    twoBone(bone('upperarm' + e), bone('lowerarm' + e), bone('hand' + e), _sW, new THREE.Vector3(rx*q*.6 + fx*.5, -1, rz*q*.6 + fz*.5));
    const h = bone('hand' + e); h.updateMatrixWorld(true); aimBone(h, _ad.set(-rx*q*.35 - fx*.1, 1, -rz*q*.35 - fz*.1).normalize()); }
}
// 🤮 the man in the gents (nobody by name), on his knees in front of a toilet; kept cartoony: a few green blobs
const puke = { blobs:null, based:null, mouth:new THREE.Vector3(), no:-1, at:[] };
const PUKE_T = 5.5;   // one round every 5.5 s
function pukeInit(){
  const b = buddies.find(b=>b.kind === 'wash' && !b.woman), p = AFTERP.puke; if(!b) return;
  const z = zb('washM'), bowl = new THREE.Vector3(z.c.x + p.toilet*(z.sx/2 - .55), 0, z.c.z + z.sz/2 - .61);   // as in builders.wash
  b.kind = 'puke'; b.g.position.set(bowl.x, 0, bowl.z - .52); b.g.rotation.y = Math.PI;   // his knees just in front of the bowl
  stallBusy['washM' + p.toilet] = b;   // taken all night: the others use the other one
  colliders.push({ x0:bowl.x - .5, x1:bowl.x + .5, z0:bowl.z - 1.15, z1:bowl.z });
  b.bubble.element.textContent = p.bubble; b.bubble.position.set(0, 1.85, 0); b.bubble.visible = false;
  const green = new THREE.MeshStandardMaterial({ color:0x9CB83A, emissive:0x3A4A10, emissiveIntensity:.6, roughness:.3 });
  const disc = (r, x, y, z, sy = 1)=>{ const s = new THREE.Mesh(new THREE.CircleGeometry(r, 20), green); s.rotation.x = -Math.PI/2; s.scale.y = sy; s.position.set(x, y, z); scene.add(s); };
  disc(.155, bowl.x, .478, bowl.z, 1.3); disc(.09, bowl.x - p.toilet*.33, .03, bowl.z - .3); disc(.05, bowl.x - p.toilet*.36, .03, bowl.z - .5);   // in the bowl, and he missed a little
  puke.blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(.02, 8, 6), green, 22); puke.blobs.frustumCulled = false; scene.add(puke.blobs);
  puke.at = Array.from({ length:22 }, ()=>[Math.random(), (Math.random() - .5)*.1, Math.random()*.1]);
  puke.to = bowl.clone().setY(.48);
}
function pukeUpdate(b, t, dt){
  const u = t % PUKE_T, h = u < 1.8 ? Math.sin(u/1.8*Math.PI) : 0, R = b.real, g = b.g, n = Math.floor(t/PUKE_T), shake = h*Math.sin(t*22)*.02;
  const near = mode === 'walk' && entered && Math.hypot(player.pos.x - g.position.x, player.pos.z - g.position.z);
  if(n !== puke.no && u < 1){ puke.no = n; if(near !== false && near < 8) sfx('puke', 1 - near/9); }
  b.bubble.visible = near !== false && near < 5 && h > 0 && clearSight(player.pos, g.position, [1.4]);
  b.cheeks.visible = false;
  if(R){
    const m = R.m, bone = n => m.getObjectByName(n), yaw = g.rotation.y, ax = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    realPlay(b, 'idle', 0); unbend(R); R.mix.update(dt); keepPose(R); m.updateMatrixWorld(true);
    for(const [k, a] of [['spine_01', .5 + h*.12], ['spine_02', .25 + h*.08 + shake], ['neck_01', .2 + h*.15]]){ const o = bone(k); deskTilt(o, ax, -a); o.updateMatrixWorld(true); }
    for(const s of [-1, 1]){ const e = s < 0 ? '_l' : '_r';
      for(const [n, d] of [['thigh', DIR(.12, -1, .08)], ['calf', DIR(.02, -.04, -1)], ['foot', DIR(0, -.15, -1)]]){ const o = bone(n + e); aimBone(o, limbDir(d, s, _tp).applyQuaternion(g.quaternion)); o.updateMatrixWorld(true); }   // on his knees
      g.localToWorld(_tw.set(s*.21, 0, -.4)).setY(.56); _tp.set(s, -.2, .5).applyQuaternion(g.quaternion); twoBone(bone('upperarm' + e), bone('lowerarm' + e), bone('hand' + e), _tw, _tp); }   // hands on the seat
    bone('head').getWorldPosition(puke.mouth); puke.mouth.z += .1; puke.mouth.y -= .02;
  } else {
    b.up.position.y = HIP_Y; b.up.rotation.set(-.85 - h*.2 + shake, 0, 0); b.head.rotation.set(-.2 - h*.15, 0, 0);
    pose(b, { hip:[.06, .06], knee:[1.6, 1.6], arm:[0, 0], elbow:[0, 0] });
    _oq.copy(b.up.quaternion).invert(); const turn = d => { const v = new THREE.Vector3(d[0], d[1], -d[2]).applyQuaternion(_oq); return DIR(v.x, v.y, -v.z); };
    const ua = turn(DIR(.45, -.8, .1)), fa = turn(DIR(-.15, -.35, .9)); [-1, 1].forEach((s, k)=>aimCartoon(b.arms[k], b.elbows[k], ua, fa, s));
    b.head.updateWorldMatrix(true, false); b.head.localToWorld(puke.mouth.set(0, -.05, -.12));
  }
  const body = R ? 'real' : 'cartoon'; if(puke.based !== body){ puke.based = body; g.position.y -= lowestY(R ? R.m : g) + (R ? -.03 : .15); }   // knees on the tiles (the cartoon's stiff toes go into the floor)
  puke.blobs.visible = h > 0; if(!puke.blobs.visible) return;
  puke.at.forEach(([ph, x, y], i)=>{ const k = (t*1.9 + ph) % 1, p = _ip.copy(puke.mouth).lerp(puke.to, k); p.y = puke.mouth.y + (puke.to.y - puke.mouth.y)*k*k; p.x += x*k; p.z += x*(i % 2 ? 1 : -1)*k;
    puke.blobs.setMatrixAt(i, _pm.compose(p, _iq.identity(), _is.setScalar((.6 + y*8)*Math.min(1, h*3)))); });
  puke.blobs.instanceMatrix.needsUpdate = true;
}
// the TV over the sitting area: no more scores
function afterBoard(){
  const cv = boardTV.tex.image, x = cv.getContext('2d'), w = cv.width, F = (s, b) => `${b} ${s}px system-ui, 'Nirmala UI', 'Noto Sans Sinhala', sans-serif`;
  x.fillStyle = '#0B3FA8'; x.fillRect(0, 0, w, cv.height); x.textAlign = 'center';
  [['😵', 150, 120, '#fff', ''], ['Party.exe has stopped working', 250, 52, '#fff', '900'], ['පාටිය ඉවරයි. කට්ටියම shut down 💤', 340, 44, '#FFC857', 'bold'],
    ['Hangover update එක install වෙනවා… 3%', 430, 36, '#D6E4FF', ''], ['ලුණු දාපු දෙහි වතුර ටිකක් බීලා restart වෙන්න 🍋', 500, 32, '#D6E4FF', '']].forEach(([s, y, z, c, b])=>{ x.font = F(z, b); x.fillStyle = c; x.fillText(s, w/2, y, w - 80); });
  boardTV.tex.needsUpdate = true;
}
const tileTop = (x, z) => { const d = zb('dance'); return Math.abs(x - d.c.x) < d.sx/2 && Math.abs(z - d.c.z) < d.sz/2 ? .05 : 0; };   // the dance floor's tiles stand up a little
// everybody to their place: called once, after buildColliders (the floor spots are checked against the walk grid)
function afterParty(){
  if(!AFTERP) return;
  buildNav();
  const { S, nx, nz, solid } = nav, taken = solid.slice(), cell = (x, z) => navIx(x) + navIz(z)*nx;
  const around = (x, z, r, f) => { for(let a = -r; a <= r; a += S/2) for(let b = -r; b <= r; b += S/2) if(a*a + b*b <= r*r) f(cell(x + a, z + b)); };
  const reach = () => { const seen = new Uint8Array(nx*nz), q = [cell(START.x, START.z)]; let n = 0; seen[q[0]] = 1;   // how much floor can be walked to
    while(q.length){ const k = q.pop(); n++; for(const d of [1, -1, nx, -nx]) if(!solid[k + d] && !seen[k + d]){ seen[k + d] = 1; q.push(k + d); } } return n; };
  const body = (x, z, dir, f) => { for(let a = -.85; a <= .86; a += .17) f(x + dir.x*a, z + dir.z*a); };
  // the awake ones first: their places stay free
  for(const c of chars){
    const w = AFTERP.woozy[c.name];
    if(AFTERP.out[c.name]) continue;
    c.woozy = !!w; c.lines = w ? AFTERP.lines.woozy : AFTERP.own.includes(c.name) ? null : AFTERP.lines.sober;
    if(c.def.does === 'tea') continue;
    if(w || ['dance', 'sing', 'drink', 'sleep'].includes(c.home.act)) if(!(w && c.home.lie)) c.home.act = w ? 'chat' : 'look';
    c.goes = w ? ['wash', 'buffet'] : ['tree', 'buffet', 'hello', 'vip', 'wash'];
    if(w) c.nextTrip = w.walks ? rnd(5, 25) : Infinity;
    if(c.name === 'Shanada'){ c.nextTrip = Infinity; continue; }                                                // still asleep on his bean bag
    if(c.home.lie){ c.home.lie = false; c.lieK = 0; c.home.act = 'look'; c.b.g.rotation.x = 0; }                // Sanduni doesn't drink: up and about
    around(c.home.pos.x, c.home.pos.z, .45, k=>{ taken[k] = 1; });
  }
  around(START.x, START.z, 1.1, k=>{ taken[k] = 1; }); 
  const zt = canvasTex(96, 96, x=>{ x.font = '72px system-ui, "Segoe UI Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('💤', 48, 52); }), bottles = [];
  for(const c of chars){
    const o = AFTERP.out[c.name]; if(!o) continue;
    const at = toW(...o.at), dir = new THREE.Vector3(); let spot = null;
    const before = reach();
    search: for(let r = 0; r < 4; r += .2) for(let a = 0; a < (r ? 12 : 1); a++) for(const turn of [0, 30, -30, 60, -60, 90]){
      const x = at.x + Math.cos(a*Math.PI/6)*r, z = at.z + Math.sin(a*Math.PI/6)*r, h = (o.head + turn)*Math.PI/180; dir.set(Math.sin(h), 0, Math.cos(h));
      let ok = true; body(x, z, dir, (bx, bz)=>{ if(ok) for(const s of [-.3, 0, .3]) if(taken[cell(bx + dir.z*s, bz - dir.x*s)]) ok = false; });
      if(!ok) continue;
      const was = solid.slice(); body(x, z, dir, (bx, bz)=>around(bx, bz, .28, k=>{ solid[k] = 1; }));
      if(before - reach() > 75){ solid.set(was); continue; }   // would block a door or a passage
      spot = { x, z, h }; break search;
    }
    if(!spot){ console.warn('after-party: no room for', c.name); spot = { x:at.x, z:at.z, h:o.head*Math.PI/180 }; dir.set(Math.sin(spot.h), 0, Math.cos(spot.h)); }
    const P0 = OUT_POSE[o.pose] || OUT_POSE.star, Y = new THREE.Vector3(0, 1, 0), tall = 1.75*c.b.g.scale.y;
    const q = new THREE.Quaternion().setFromAxisAngle(Y, P0.tilt > 0 ? spot.h : spot.h + Math.PI)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), P0.tilt*Math.PI/2)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, P0.roll || 0));
    const feet = new THREE.Vector3(spot.x - dir.x*tall/2, 0, spot.z - dir.z*tall/2);
    const zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map:zt, transparent:true, depthWrite:false, toneMapped:false })); scene.add(zzz);
    c.out = { pose:o.pose, q, feet, dir:dir.clone(), head:new THREE.Vector3(spot.x + dir.x*tall*.45, 0, spot.z + dir.z*tall*.45), zzz, posed:null };
    c.lines = AFTERP.lines.out; c.state = 'home'; c.sitK = 0; c.lieK = 1; c.nextTrip = Infinity;
    c.home = { pos:feet, yaw:spot.h, sit:false, desk:false, lie:true, y:0, act:'sleep' }; c.at = c.home;
    body(spot.x, spot.z, dir, (bx, bz)=>{ around(bx, bz, .5, k=>{ taken[k] = 1; }); colliders.push({ x0:bx-.27, x1:bx+.27, z0:bz-.27, z1:bz+.27 }); });   // you walk round them, not through them
    for(const s of [-1, 1]){ const a = rnd(-.2, .7), l = s*rnd(.55, .75), x = spot.x + dir.x*a + dir.z*l, z = spot.z + dir.z*a - dir.x*l; if(!solid[cell(x, z)]) bottles.push([x, z, Math.random() < .25]); }
  }
  // empty bottles next to them, most of them fallen over
  const bg = new THREE.LatheGeometry([[0,0],[.036,0],[.038,.02],[.038,.16],[.03,.2],[.014,.235],[.013,.29],[.016,.295],[0,.3]].map(([x, y])=>new THREE.Vector2(x, y)), 12);
  const im = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ roughness:.15, metalness:.1 }), Math.max(1, bottles.length)), col = [0x2E7D4F, 0x7A4318, 0x1E5B3A, 0xB5762B];
  bottles.forEach(([x, z, up], i)=>{ im.setMatrixAt(i, _pm.compose(_ip.set(x, tileTop(x, z) + (up ? 0 : .04), z), _iq.setFromEuler(_ie.set(up ? 0 : Math.PI/2, rnd(0, 6.28), 0, 'YXZ')), _is.setScalar(1))); _ie.order = 'XYZ'; im.setColorAt(i, new THREE.Color(col[i % 4])); });
  if(!bottles.length) im.count = 0; im.castShadow = true; im.computeBoundingSphere(); scene.add(im);
  pukeInit();
}

/* --- you (third person, since 17 Dec): your own body, the person you picked on the start card. A copy of that person:
   the cartoon on Low, their real model on High (loaded like the others). Not one of the party people: it just follows
   the player (position, facing) and walks / stands / talks by how fast you move.
   Your double: the party character with your name is still in the map. Find them and talk to them: they say MEET_LINE,
   the camera swings round for a two-shot, then they walk out of the door to the lift and are gone for this visit
   (sessionStorage, like the fly-through). PARTY_LINES.meetYou in characters.js can change the line. --- */
let realKit = null;   // { load, clips, bossHip } once loadRealPeople has the clips
const you = { g:null, b:null, real:null, name:null, wph:0, speed:0, last:new THREE.Vector3(), mic:{ visible:false } };
const MEET_KEY = 'metDouble-v1';
const MEET_LINE = 'මගේකා, මාව හොයාගන්න මෙච්චර වෙලා ගියාද? ඔයා දැන් මෙතන ඉන්න, මන් යනවා 👋 Merry Christmas and Happy New Year, enjoy the party! 🎄';
const isDouble = c => !!me && c.name === me.name && !c.leaving && !c.gone;
function youBuild(){
  if(!me || you.name === me.name) return;
  if(you.g) scene.remove(you.g);
  you.g = you.b = you.real = null; you.name = me.name;
  const c = chars.find(c=>c.name === me.name); if(!c) return;
  const b = makeBuddy(c.i, { ch:c.def }); buddies.splice(buddies.indexOf(b), 1);   // not a party person (setQuality, buddiesUpdate)
  you.b = b; you.g = b.g; b.g.visible = false; you.last.copy(player.pos);
  let met = false; try { met = sessionStorage.getItem(MEET_KEY) === me.name; } catch(e){}
  if(met && !c.out) goneFor(c);   // already met this visit: your double has left
  youReal();
}
function goneFor(c){ c.leaving = false; c.gone = c.hidden = true; c.b.g.visible = false; c.withPlayer = false; if(c.trip && c.trip.wash) stallBusy[c.trip.wash + c.trip.s] = null; c.trip = null; }
async function youReal(){
  if(!realKit || !you.g || you.real || !REAL_MODELS.has(you.name)) return;
  const name = you.name, gl = await realKit.load(name);
  while(intro) await new Promise(r=>setTimeout(r, 250));   // never during the fly-through (it would stutter)
  if(!gl || you.name !== name || you.real) return;
  const m = gl.scene, g = you.g; prepReal(m);
  for(const ch of g.children) ch.visible = false;
  g.scale.set(1, 1, 1); g.add(m);
  you.real = realMixer(m, realKit.clips, restHip(m) / realKit.bossHip); realPlay(you, 'idle', 0);
}
function youUpdate(t, dt){
  const g = you.g; if(!g) return;
  const walking = mode === 'walk', show = entered && !intro && !podium.g && !screen.on && (walking ? (view3 ? cam3D > .75 : !!meet && meet.k > .3) : mode === 'map');
  if(g.visible !== show) g.visible = show;
  const v = dt > 0 ? Math.hypot(player.pos.x - you.last.x, player.pos.z - you.last.z) / dt : 0; you.last.copy(player.pos);
  you.speed += (Math.min(v, 9) - you.speed)*Math.min(1, dt*8);
  if(!show) return;
  g.position.set(player.pos.x, youLift, player.pos.z);
  g.rotation.y += angDiff(g.rotation.y, player.yaw)*Math.min(1, dt*10);
  const moving = you.speed > .5, rate = Math.min(2.6, Math.max(.8, you.speed/1.3));
  if(you.real){
    realPlay(you, moving ? 'walk' : convo ? 'talk' : deck ? 'dance' : 'idle', .25);
    you.real.mix.timeScale = moving ? rate : 1; you.real.mix.update(dt);
    if(deck && !moving) djArm(you.real, g, t);
  } else if(moving){ you.wph += dt*6.5*rate; poseWalk(you, 0); }
  else { const b = you.b; pose(b, { hip:[0, 0], knee:[.04, .04], arm:[.05, .05], out:[.05, .08], elbow:[.25, .3] }); b.up.position.y = HIP_Y; b.up.rotation.set(0, 0, 0); b.head.rotation.set(0, 0, 0); }
}
/* Your double says the line (openTalk, with a voice: MEET_VOICE), then a short film, like the fly-through:
   phase 'follow' = the camera follows them as they walk off (FOLLOW_T s); then a cut to the lift lobby ('lift'): they come
   in through the door, the lift dings and opens, they step in, turn round and wave, the doors close, gone. Then back to
   you. You can't walk meanwhile; any key or tap skips it. */
const FOLLOW_T = 3.5, MEET_VOICE = { m:'meetm', f:'meetf' };   // the voices: assets/voice/meetm|meetf (tools/voices.ps1 -Only meetm,meetf)
const lobbyAt = (x, z, y = 0) => { ent.updateMatrixWorld(true); return ent.localToWorld(new THREE.Vector3(x, 0, z)).setY(y); };   // lobby / entrance local -> world
function liftDoors(k){ for(const d of LIFT_DOORS) d.position.x = d.userData.x0 + d.userData.dir*.58*k; }
function meetStart(c){ meet = { c, on:true, k:0, phase:'talk' }; }
function meetLeave(){
  const c = meet.c; meet.on = false; meet.phase = 'follow'; meet.t = 0; meet.door = 0; meet.doorWant = 0;
  try { sessionStorage.setItem(MEET_KEY, c.name); } catch(e){}
  const lx = LOBBY.w/4 + .08, door = lobbyAt(0, 1.1), out = c.home.act === 'dj' && c.state === 'home' ? djExit() : null, path = [...(out || []), ...(navPath(out ? out[out.length-1] : c.b.g.position, door) || [door])];
  c.leavePath = [...path, lobbyAt(0, -1.3), lobbyAt(lx, -LOBBY.d + 1.2), lobbyAt(lx, -LOBBY.d - .02)]; c.lpi = 0;
  c.doorIdx = path.length - 1; c.liftFront = c.leavePath[c.leavePath.length - 2]; c.inLift = 0;
  meet.liftCam = lobbyAt(-LOBBY.w/2 + .5, -LOBBY.d + 1.3, 1.7);   // the far corner by the glass: the door and the lift in view
  c.leaving = true; c.state = 'walk'; c.withPlayer = false; c.faceTo = null; c.facePlayer = 0; c.talkUntil = 0;
  if(c.trip && c.trip.wash) stallBusy[c.trip.wash + c.trip.s] = null; c.trip = null;
}
function meetEnd(){ if(!meet) return; const c = meet.c; if(!c.gone) goneFor(c); liftDoors(0); meet = null; cam3D = CAM3.dist; if(mode === 'walk') applyWalkCamera(); }
// the camera of the little film: eased toward where it wants to be (a cut = snap)
function meetCam(dt){
  const c = meet.c, g = c.b.g, r = meet.cine || (meet.cine = { pos:camera.position.clone(), look:_cm.clone(), snap:false });
  let wp, wl;
  if(meet.phase === 'follow'){
    const fx = -Math.sin(g.rotation.y), fz = -Math.cos(g.rotation.y), head = new THREE.Vector3(g.position.x, 1.6, g.position.z);
    const back = freeDist(head, _cb.set(-fx, .35, -fz).normalize(), 3.4);
    wp = head.addScaledVector(_cb, back); wl = new THREE.Vector3(g.position.x + fx*1.5, 1.2, g.position.z + fz*1.5);
  } else { wp = meet.liftCam; wl = new THREE.Vector3(g.position.x, 1.3, g.position.z); }
  const a = r.snap ? 1 : 1 - Math.exp(-dt*2.5), b = r.snap ? 1 : 1 - Math.exp(-dt*4); r.snap = false;
  r.pos.lerp(wp, a); r.look.lerp(wl, b);
}
// the film's clock (walkUpdate): the cut to the lobby and the lift doors
function meetFilm(dt){
  const c = meet.c; meet.t += dt;
  if(meet.phase === 'follow' && (c.lpi > c.doorIdx || meet.t > FOLLOW_T)){   // cut: they are already at the door
    if(c.lpi <= c.doorIdx){ const p = c.leavePath[c.doorIdx]; c.b.g.position.set(p.x, 0, p.z); c.sitK = c.lieK = 0; c.lpi = c.doorIdx + 1; }
    meet.phase = 'lift'; if(meet.cine) meet.cine.snap = true;
  }
  if(meet.phase === 'lift' && !meet.doorWant && c.b.g.position.distanceTo(c.liftFront) < 2.2){ meet.doorWant = 1; sfx('ding'); }
  meet.door += Math.sign(meet.doorWant - meet.door) * Math.min(Math.abs(meet.doorWant - meet.door), dt/.9);
  liftDoors(meet.door*meet.door*(3 - 2*meet.door));
  meetCam(dt);
}
function leaveUpdate(c, t, dt){
  const b = c.b, g = b.g;
  c.glass.visible = c.plate.visible = c.phone.visible = c.laptop.visible = c.mic.visible = false; g.rotation.x = 0;
  if(c.lieK > 0){ c.lieK = Math.max(0, c.lieK - dt*.8); lieUpdate(c, t); return; }
  if(c.sitK > 0){ c.sitK = Math.max(0, c.sitK - dt*2.5); g.position.y = (.52 - HIP_Y*g.scale.y)*c.sitK; poseAct(c, c.home.act, t, false); return; }
  const tgt = c.leavePath[c.lpi];
  if(!tgt){   // in the lift: turn round, wave, the doors close, gone
    if(!c.inLift){ c.inLift = t; c.state = 'act'; c.at = { pos:g.position.clone(), yaw:yawTo(g.position, c.liftFront), act:'chat' }; }
    const k = t - c.inLift;
    g.rotation.y += angDiff(g.rotation.y, c.at.yaw)*Math.min(1, dt*5); c.talkUntil = t + .5; poseAct(c, 'chat', t, true);
    if(meet && meet.c === c){ if(k > 2) meet.doorWant = 0; if(k > 3.1) meetEnd(); }
    else if(k > 2) goneFor(c);
    return;
  }
  _cv.subVectors(tgt, g.position).setY(0); const d = _cv.length(), stepL = dt*1.5;
  if(d <= stepL){ g.position.x = tgt.x; g.position.z = tgt.z; c.lpi++; }
  else { g.position.addScaledVector(_cv, stepL/d); g.rotation.y += angDiff(g.rotation.y, Math.atan2(-_cv.x, -_cv.z))*Math.min(1, dt*8); }
  g.position.y = djFloor(g.position.x, g.position.z); poseWalk(c, dt);
}

let mapSeen = false;
new IntersectionObserver((es, ob)=>{ if(es.some(e=>e.isIntersecting)){ ob.disconnect(); mapSeen = true; loadBanned(); loadRiver(); if(quality === 'high') loadRealPeople(); setTimeout(prewarm, 800); } }).observe(mapFrame);

const _cv = new THREE.Vector3();
const comingFor = c => !!(walkTo && walkTo.talkWith === c);   // you tapped them and are walking over: they wait
function charsUpdate(t, dt){
  if(!chars.length) return;
  // queued lines
  for(let k=sayQ.length-1;k>=0;k--){ const q = sayQ[k]; if(t >= q.at){ sayQ.splice(k,1); if(!q.c.hidden) showSay(q.c, q.text, t, q.dur); } }
  if(entered) chatter(t);
  let trips = chars.filter(c=>(c.state==='walk' || c.state==='act') && c.def.does !== 'tea').length;
  for(const c of chars){
    const b = c.b, g = b.g;
    if(c.out){ outUpdate(c, t); continue; }                // asleep on the floor
    if(c.gone) continue;                                   // your double, gone in the lift
    if(c.leaving){ leaveUpdate(c, t, dt); continue; }      // ... on the way out
    if(c.talkUntil && t > c.talkUntil) endSay(c);
    if(c.faceUntil && t > c.faceUntil){ c.faceTo = null; c.faceUntil = 0; }
    // you walk up: they look at you (they talk only when you start a conversation, see the talk box)
    if(mode === 'walk' && !c.hidden && c.state !== 'walk' && Math.hypot(player.pos.x-g.position.x, player.pos.z-g.position.z) < 2.3) c.facePlayer = Math.max(c.facePlayer || 0, t + 1.5);
    // the sitting area's walkers and people with their own trips (goes: the dinner room four, Thilina, the sleepers) don't wait
    // for a free trip place (only a few people, so it stays calm)
    const ownPace = c.home.lie || c.def.does === 'tea' || !!c.def.goes || (c.def.home === 'sitting' && !c.def.stay);
    if(c.state === 'home' && entered && t > c.nextTrip && (trips < MAX_TRIPS || ownPace) && c.talkUntil < t && !c.faceTo && !c.withPlayer && !comingFor(c)){ startTrip(c, t); if(c.state === 'walk' && !ownPace) trips++; }
    if(c.home.lie){   // sleepers: lie back onto the bean bag once home and turned round; get up before walking off
      const want = c.state === 'home' && Math.abs(angDiff(g.rotation.y, c.home.yaw)) < .15 && Math.hypot(g.position.x - c.home.pos.x, g.position.z - c.home.pos.z) < .3 ? 1 : 0;
      if(c.lieK !== want){ c.lieK += Math.sign(want - c.lieK) * Math.min(Math.abs(want - c.lieK), dt*.8); }
      if(c.lieK > 0){ lieUpdate(c, t); if(c.state === 'walk' || c.lieK > .02) continue; }
      g.rotation.x = 0;
    }
    if(c.state === 'walk'){
      // stand up first
      if(c.sitK > 0){ c.sitK = Math.max(0, c.sitK - dt*2.5); g.position.y = (.52 - HIP_Y*g.scale.y)*c.sitK; poseAct(c, c.at ? c.at.act : 'chat', t, false); continue; }
      // you're in front of them (the talk prompt is up) or talking with them: they stop on the way and turn to you
      if(c.withPlayer || c === nearChar || comingFor(c)){ g.rotation.y += angDiff(g.rotation.y, faceYaw(g.position, player.pos)) * Math.min(1, dt*6);
        g.position.y = 0; c.glass.visible = c.plate.visible = c.laptop.visible = false; poseAct(c, 'chat', t, c.talkUntil > t); continue; }
      const tgt = c.path[c.pi]; _cv.subVectors(tgt, g.position).setY(0); const d = _cv.length(), stepL = dt*(c.woozy ? .7 : 1.25);
      if(d <= stepL){ g.position.x = tgt.x; g.position.z = tgt.z; c.pi++;
        if(c.pi >= c.path.length){ const was = c.then; c.state = 'arrived'; c.at = c.dest; if(was === 'home'){ c.at = c.home; } arrive(c, t); } }
      else { g.position.addScaledVector(_cv, stepL/d); g.rotation.y += angDiff(g.rotation.y, Math.atan2(-_cv.x, -_cv.z)) * Math.min(1, dt*8); }
      g.position.y = 0; c.glass.visible = c.plate.visible = c.phone.visible = c.laptop.visible = false;
      if(c.state === 'walk') poseWalk(c, dt);
      if(c.woozy) g.rotation.z = Math.sin(t*2.2 + c.ph)*.1;
      continue;
    }
    if(c.hidden){ if(c.state === 'act' && t > c.until) leave(c, t); continue; }
    // standing / sitting somewhere
    const at = c.state === 'home' ? c.home : c.at, sitWant = c.state === 'home' && c.home.sit ? 1 : 0;
    if(c.sitK !== sitWant){ c.sitK += Math.sign(sitWant - c.sitK) * Math.min(Math.abs(sitWant - c.sitK), dt*2.5); }
    if(sitWant){ g.position.x += (at.pos.x - g.position.x)*Math.min(1, dt*4); g.position.z += (at.pos.z - g.position.z)*Math.min(1, dt*4); }
    let yawT = at.yaw;
    if(!c.sitK && c.faceTo) yawT = faceYaw(g.position, c.faceTo.b.g.position);
    if(!c.sitK && c.facePlayer > t) yawT = faceYaw(g.position, player.pos);
    if(at.act !== 'dance' || c.faceTo || c.facePlayer > t) g.rotation.y += angDiff(g.rotation.y, yawT) * Math.min(1, dt*5);
    poseAct(c, at.act === 'visit' || (c.withPlayer && (at.act === 'dance' || at.act === 'sing' || at.act === 'dj')) ? 'chat' : at.act, t, c.talkUntil > t);   // talking with you: they stop dancing / singing
    if(c.sitK > 0) g.position.y = (.52 - HIP_Y*g.scale.y)*c.sitK;
    if(c.woozy) woozyPose(c, t);
    if(c.sitK && (c.faceTo || c.facePlayer > t)){ const tp = c.faceTo ? c.faceTo.b.g.position : player.pos; b.head.rotation.y = Math.max(-1, Math.min(1, angDiff(g.rotation.y, faceYaw(g.position, tp)))); }
    if(c.state === 'act' && t > c.until && !c.withPlayer && !comingFor(c)) leave(c, t);
  }
  const tl = chars.find(c=>c.tray); if(tl){ trayUpdate(tl, t); teaNewsUpdate(tl, t); }
}
// name tags: close by in walk mode and not behind a wall; in bird's-eye only when zoomed in
// Names are a guessing game: no tags over the heads, "Talk" without a name; the talk box does show the name (boxName). true = tags again.
const SHOW_NAMES = false;
function charLabels(){
  const walking = mode === 'walk';
  for(const c of chars){
    let vis = SHOW_NAMES && !c.hidden;
    if(vis){
      c.tag.getWorldPosition(_lp); const camD = camera.position.distanceTo(_lp);
      if(walking){
        vis = Math.hypot(_lp.x-player.pos.x, _lp.z-player.pos.z) < 10;
        if(vis){ _dir.subVectors(_lp, camera.position).normalize(); occRay.set(camera.position, _dir); occRay.far = camD - .3; if(occRay.intersectObjects(occluders, false).length) vis = false; }
      } else vis = camD < 22;
    }
    if(c.tag.visible !== vis) c.tag.visible = vis;
  }
}

/* --- talk to someone (game style): walk up -> "Talk to X" (T / Enter, or tap), then a talk box at the bottom:
   their line types out, you pick a reply (1-3 or click), they answer. Esc or walking away ends it. --- */
const talkPrompt = document.getElementById('talk-prompt'), talkBox = document.getElementById('talk-box');
const talkName = talkBox.querySelector('.talk-name'), talkText = talkBox.querySelector('.talk-text'), talkOpts = talkBox.querySelector('.talk-opts');
let convo = null, nearChar = null;
const tagName = c => !SHOW_NAMES ? '???' : c.name === 'BOSS' ? '👑 BOSS' : c.name;
const boxName = c => c.name === 'BOSS' ? '👑 BOSS' : nameLabel(c.name);   // the talk box always says who you're talking to (since 16 Dec)
const doingLine = c => { const a = (c.state === 'home' ? c.home : c.at || c.home).act; const L = CH_LINES.doing || {}; return pickOne(L[a] || L.chat || ['Party eka set! 🎄']); };
/* Voices (made by tools/voices.ps1 from people/voice-lines.md): when someone says a line that has a recording, it plays.
   index.json = { name: { "text on the screen": { f: file } } }; no file = the line is only text, as before. */
let voiceIndex = {};
fetch('assets/voice/index.json').then(r => r.ok ? r.json() : {}).then(j => { voiceIndex = j; }).catch(()=>{});
function voicePlay(c, text, k){
  stopVoice();
  const v = (voiceIndex[c.name.toLowerCase()] || {})[text]; if(v) playVoice(`assets/voice/${v.f}?${v.h}`, k);
}
function talkSay(text, opts){
  convo.full = text; convo.shown = 0; convo.opts = opts; voicePlay(convo.c, text);
  talkName.textContent = boxName(convo.c); talkText.textContent = ''; talkOpts.replaceChildren(); talkOpts.hidden = true;
}
function talkShowOpts(){
  talkOpts.replaceChildren(...convo.opts.map((o,i)=>{ const b = document.createElement('button'); b.type = 'button'; b.className = 'talk-opt';
    b.textContent = `${i+1}  ${o.label}`; b.addEventListener('click', e=>{ e.stopPropagation(); talkPick(i); }); return b; }));
  talkOpts.hidden = false;
}
function talkMenu(){   // what you can say back
  const c = convo.c, R = CH_LINES.you || {};
  return [
    { label: R.joke || 'Ela machan! 😂', go: ()=>talkSay(pickOne([...c.def.lines, ...(CH_LINES.reply || [])]), talkMenu()) },
    { label: R.doing || 'Monada karanne?', go: ()=>talkSay(doingLine(c), talkMenu()) },
    ...(c.def.does === 'sing' ? [{ label: R.mic || 'Mic eka poddak denna? 🎤', go: ()=>{ sfx('feedback'); talkSay(pickOne(CH_LINES.mic || window.MIC_LINES || c.def.lines), talkMenu()); } }] : []),   // never 🙃
    { label: R.bye || 'Passe hambemu 👋', go: ()=>{ talkSay(pickOne(CH_LINES.bye || ['Hari, enjoy! 🎄']), []); convo.end = true; } }
  ];
}
// Since 16 Dec: they say one line and that's it: no replies to pick; the box goes 2 s after the line has typed out, or when their voice is done
// (TALK_REPLIES = true brings the reply buttons back). Their voice, if it is still playing, finishes.
const TALK_REPLIES = false, TALK_LINGER = 2;   // the box goes 2 s after the line
let talkAgain = 0;   // the prompt waits a moment after a line, so it doesn't pop straight back up
function openTalk(c){
  convo = { c, end:false, doneAt:0 }; c.withPlayer = !c.out; c.faceTo = null;
  talkBox.hidden = false; talkPrompt.hidden = true; sfx('pop');
  if(c.tray){ teaScene(c, clock.elapsedTime);   // golden note 2: she knows the last digit of your code
    const g = Quiz && Quiz.golden().find(g=>g.digits && Quiz.goldLeft(g)); if(g){ talkSay(`ශ්ශ්... මගේ ලක්කි නම්බර් එක ${g.digits[2]} ළමයෝ! කාටවත් කියන්න එපා 🤫`, []); return; } }
  if(c.out || c.woozy) sfx('groan');
  if(MUS && WR && !isDouble(c) && (c.name === 'BOSS' || (me && me.name === 'BOSS' && c.tray))){   // Party Wrapped: BOSS hands you your envelope (you are BOSS: T-Aunty brings it)
    const ok = WR.hasTicket(); convo.linger = 1;
    talkSay(ok ? (c.tray ? 'Sir, ඔයාගේ envelope එක මෙන්න ✉️' : `මෙන්න ${me ? me.label : ''}, ඔයාගේ envelope එක ✉️ අරින්න!`) : (WR.needPin() ? 'ඔයාගේ envelope එක දෙන්න කලින් දොරේ fingerprint එකට PIN එක දීලා එන්න 😉' : 'සොරි, ඔයාගේ නමට envelope එකක් හොයාගන්න බැරි වුණා 😅 PIN එක නැතුව ආවා නේද?'), []);
    if(ok) setTimeout(()=>{ if(convo && convo.c === c) closeTalk(true); WR.envelope(); }, 1800);
    return; }
  if(isDouble(c) && !c.out){   // you found yourself: the line, in a man's or a woman's voice
    const line = CH_LINES.meetYou || MEET_LINE; meetStart(c); convo.linger = 4; talkSay(line, []);
    voicePlay({ name:MEET_VOICE[me.gender === 'f' ? 'f' : 'm'] }, line); return; }
  if(c.lineAt != null && c.lines){ talkSay(c.lines[c.lineAt++ % c.lines.length], []); return; }   // Party Wrapped: their own lines, in turn
  talkSay(pickOne(c.lines || (c.home.lie ? c.def.lines.filter(l=>!l.startsWith('Zzz')) : c.def.lines)), TALK_REPLIES ? talkMenu() : []);   // sleepers talk only when they are up: no Zzz then
}
function closeTalk(keepVoice){ if(!convo) return; if(!keepVoice) stopVoice(); const c = convo.c; c.withPlayer = false; c.facePlayer = 0; convo = null; talkBox.hidden = true;
  if(meet && meet.on && meet.c === c) meetLeave(); }   // your double: off to the lift
function talkPick(i){ if(!convo) return; if(convo.shown < convo.full.length){ convo.shown = convo.full.length; return; } const o = convo.opts[i]; if(o) o.go(); }
function talkNext(){   // T / Enter / Space / tap on the box
  if(deck) return; if(nearDeck && !convo){ openDeck(); return; } if(nearFP && !convo){ fpOpen(); return; }
  if(!convo){ if(nearChar) openTalk(nearChar); else if(nearNote) Quiz.open(nearNote.q.id); return; }
  if(convo.shown < convo.full.length){ convo.shown = convo.full.length; return; }   // skip the typing
  if(convo.end || !TALK_REPLIES) closeTalk(!TALK_REPLIES);
}
talkPrompt.addEventListener('click', e=>{ e.stopPropagation(); talkNext(); });
talkBox.addEventListener('click', e=>{ e.stopPropagation(); talkNext(); });
['pointerdown','pointerup'].forEach(ev=>{ talkBox.addEventListener(ev, e=>e.stopPropagation()); talkPrompt.addEventListener(ev, e=>e.stopPropagation()); });
function talkUpdate(t, dt){
  const walking = mode === 'walk' && entered && !(Quiz && Quiz.isOpen()) && !(meet && !meet.on);   // not during your double's little film
  if(convo){
    const c = convo.c, d = Math.hypot(player.pos.x-c.b.g.position.x, player.pos.z-c.b.g.position.z);
    if(!walking || d > 3.6 || c.hidden){ closeTalk(); return; }
    c.facePlayer = t + 1;
    if(convo.shown < convo.full.length){ convo.shown = Math.min(convo.full.length, convo.shown + dt*38); talkText.textContent = convo.full.slice(0, Math.floor(convo.shown)); c.talkUntil = t + .4; }
    else if(talkText.textContent.length !== convo.full.length){ talkText.textContent = convo.full; }
    if(convo.shown >= convo.full.length && talkOpts.hidden && convo.opts.length) talkShowOpts();
    if(!TALK_REPLIES && convo.shown >= convo.full.length){
      if(!convo.doneAt) convo.doneAt = t + (convo.linger || TALK_LINGER);
      if(voiceBusy()) convo.doneAt = Math.max(convo.doneAt, t + .6);   // the text stays till their voice is done
      else if(t >= convo.doneAt){ closeTalk(true); talkAgain = t + 1.5; }
    }
    return;
  }
  if(deck){ if(!walking || !atDeck()) closeDeck(); return; }
  nearDeck = walking && atDeck() && deckMine(); nearFP = walking && fpNear();
  if(t < talkAgain){ if(!talkPrompt.hidden) talkPrompt.hidden = true; nearChar = null; return; }
  // nearest person in front of you, close enough to talk (or a quiz note you're looking at, if that's closer)
  nearChar = null;
  let best = 2.4;
  if(walking){
    for(const c of chars){ if(c.hidden || c.leaving || (c.state === 'walk' && c.sitK > 0) || (c.lieK > 0 && !c.out) || (isDJ(c) && behindDJWall())) continue;   // walking people too: they stop for you (not the sleepers)
      const dx = c.b.g.position.x-player.pos.x, dz = c.b.g.position.z-player.pos.z, d = Math.hypot(dx, dz);
      if(d < best && Math.abs(angDiff(player.yaw, Math.atan2(-dx, -dz))) < 1.1){ best = d; nearChar = c; } }
  }
  if(nearChar && nearNote && (nearNote.puz || nearNoteD < best)) nearChar = null;   // the note wins (the puzzle / newspaper always: people sit right behind them)
  if(nearDeck || nearFP) nearChar = null;
  const lbl = nearFP ? '🔐 Door PIN' : nearDeck ? '🎛 DJ console' : nearChar && nearChar.out ? '👉 Wake up' : nearChar ? (SHOW_NAMES ? `💬 Talk to ${tagName(nearChar)}` : "💬 Talk") : walking && nearNote ? nearNote.gold ? '🌟 Golden note' : nearNote.q.id === 'paper' ? '📰 Read the paper' : nearNote.puz ? '🧩 Solve the puzzle' : '📝 Read the note' : null;
  if(lbl && talkPrompt.dataset.n !== lbl){ talkPrompt.dataset.n = lbl; talkPrompt.firstChild.nodeValue = lbl.slice(0, 2) + ' '; talkPrompt.querySelector('.n').textContent = lbl.slice(3); }
  if(talkPrompt.hidden !== !lbl) talkPrompt.hidden = !lbl;
}
// keys while the map has focus (called from the map keydown handler)
/* --- the DJ console, for Chanaka only (17 Dec): once his double has left the booth, stand behind the decks: "DJ console"
   (T / tap) opens a little panel in the talk box: a bass drop, the next beat, other light colours. --- */
let deck = false, nearDeck = false, nearFP = false;   // nearFP = at the fingerprint machine
const DECK_LIGHTS = [null, [0, .36], [.1, .14], [.78, .93]];   // hues the lights swing between: rainbow, Christmas red / green, gold, purple / pink
let deckLight = 0, deckDropAt = -1;
const deckMine = () => !!me && me.name === 'Chanaka' && chars.some(c=>c.name === 'Chanaka' && c.gone);
const atDeck = () => Math.abs(player.pos.x - DJ_BOX.c.x) < 1.5 && player.pos.z > DJ_BOX.c.z + .4 && player.pos.z < DJ_BOX.c.z + DJ_BOX.sz/2 + .2;
const DECK_BTNS = [
  ['🔊 Bass drop', ()=>{ const s = window.Music ? window.Music.djDrop() : 0; deckDropAt = clock.elapsedTime + s; }],
  ['⏭ Next beat', ()=>{ if(window.Music) talkText.textContent = '🎶 ' + window.Music.djNext(); }],
  ['🌈 Lights', ()=>{ deckLight = (deckLight + 1) % DECK_LIGHTS.length; clubPaint(); }],
  ['✕', ()=>closeDeck()]
];
function openDeck(){
  deck = true; talkPrompt.hidden = true; talkBox.hidden = false; sfx('pop'); walkTo = null; turnTo = 0;   // face the dance floor
  talkName.textContent = '🎛 DJ CONSOLE'; talkText.textContent = 'දැන් booth එක ඔයාගේ. මොකක්ද දාන්නේ?';
  talkOpts.replaceChildren(...DECK_BTNS.map(([label, go], i)=>{ const b = document.createElement('button'); b.type = 'button'; b.className = 'talk-opt';
    b.textContent = i < 3 ? `${i+1}  ${label}` : label; b.addEventListener('click', e=>{ e.stopPropagation(); go(); }); return b; }));
  talkOpts.hidden = false;
}
function closeDeck(){ deck = false; talkBox.hidden = true; talkOpts.hidden = true; }
function clubPaint(){
  const p = DECK_LIGHTS[deckLight];
  clubLights.forEach(L=>[L.cone, L.pool].forEach(o=>{ const u = o.userData; u.c0 ||= o.material.color.clone(); if(p) o.material.color.setHSL(p[L.i % 2], .95, .55); else o.material.color.copy(u.c0); }));
  beams.forEach((b, i)=>{ const o = b.children[0], u = o.userData; u.c0 ||= o.material.color.clone(); if(p) o.material.color.setHSL(p[i % 2], .95, .55); else o.material.color.copy(u.c0); });
}
function talkKey(k){
  if(deck){
    if(k === 'escape'){ closeDeck(); return true; }
    if(/^[1-3]$/.test(k)){ DECK_BTNS[+k-1][1](); return true; }
    return k === 't' || k === 'enter';
  }
  if(nearDeck && !convo && (k === 't' || k === 'enter')){ openDeck(); return true; }
  if(nearFP && !convo && (k === 't' || k === 'enter')){ fpOpen(); return true; }
  if(convo){
    if(k === 'escape'){ closeTalk(); return true; }
    if(/^[1-4]$/.test(k)){ talkPick(+k-1); return true; }
    if(k === 't' || k === 'enter' || k === ' '){ talkNext(); return true; }
    return false;
  }
  if(nearChar && (k === 't' || k === 'enter')){ openTalk(nearChar); return true; }
  if(nearNote && !talkPrompt.hidden && (k === 't' || k === 'enter')){ Quiz.open(nearNote.q.id); return true; }
  return false;
}

/* --- IT Quiz Hunt: yellow "?" sticky notes stuck on laptop screens and lids, the VIP 1 TV, pictures, calendars and
   washroom mirrors (or a flat card on a table / chair): the HIDE anchors from the room builders, spot names in
   api/_quiz.js. No beams or rings: finding them is the game.
   Touch / click a note (or walk up to it, facing it) and its question opens; an answered note is gone.
   Engine, scoring and pop-ups are in the page script (Quiz). --- */
const quizMarkers = [], quizHud = document.getElementById('quiz-hud');
let quizCooldown = null, quizPending = null, huntPending = false;   // quizCooldown = where a pop-up was closed: nothing auto-opens until the player steps away
const QUIZ_TOUCH = .9;                                             // walk this close (m, on the floor) to a card and it opens
function quizCardTex(){   // cream card with a red "?" drawn on a canvas (no image files, so it also works from file://)
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#FFF6E0'; x.fillRect(0,0,128,96); x.strokeStyle = '#E8B04B'; x.lineWidth = 6; x.strokeRect(6,6,116,84);
  x.fillStyle = '#E0112B'; x.font = '900 70px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function quizNoteTex(gold){   // yellow sticky note (gold: a golden one with a star) with a hand-drawn red "?" and a darker glue strip at the top
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#FFE45C'; x.fillRect(0,0,128,128); x.fillStyle = '#F2C94C'; x.fillRect(0,0,128,22);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0,122,128,6);
  if(gold){ const g = x.createLinearGradient(0,0,128,128); g.addColorStop(0,'#FFF1B0'); g.addColorStop(.5,'#F5B82E'); g.addColorStop(1,'#B8860B'); x.fillStyle = g; x.fillRect(0,0,128,128); }
  x.fillStyle = gold ? '#7A1020' : '#D7263D'; x.font = 'italic 900 88px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(gold ? '★' : '?', 64, 76);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/* --- on two coffee tables of the sitting area (17 Dec): the photo puzzle (a framed picture in pieces; the one of today first, then
   one still to do, whole once solved) and the newspaper "නත්තල් පුවත්". Both are "markers" like a quiz note (tap / walk up / prompt)
   and open with Quiz.open('pz1' | 'pz2' | 'paper') in js/page.js; the pieces lie as in that player's own mix --- */
const puzBoard = { tex:null, imgs:{}, key:'' };
const puzNow = () => { const o = Quiz.puzzles().filter(p=>p.img).reverse(); return o.find(p=>!Quiz.result(p.id)) || o[0]; };   // newest open one not solved yet
function buildPuzzles(){
  Quiz.puzzles().forEach(p=>{ if(p.img && !puzBoard.imgs[p.id]){ puzBoard.imgs[p.id] = {}; new THREE.ImageLoader().load(p.img, i=>{ puzBoard.imgs[p.id].img = i; puzBoard.key = ''; paintPuzzle(); }); } });
  if(puzBoard.tex) return;
  const g = new THREE.Group(); g.rotation.x = -.5; g.position.set(0, .36, -.02); HIDE['table-puzzle'].add(g);   // a frame leaning back on the table
  box(.62, .86, .03, mat(0xC79A3B, { metalness:.5, roughness:.4 }), 0, .4, -.02, g).castShadow = false;
  box(.3, .5, .03, mat(0x5A3A22), 0, .2, -.2, HIDE['table-puzzle']).rotation.x = .25;   // its leg
  puzBoard.tex = canvasTex(384, 544, ()=>{}); const face = new THREE.Mesh(new THREE.PlaneGeometry(.565, .8), new THREE.MeshBasicMaterial({ map:puzBoard.tex, toneMapped:false })); face.position.set(0, .4, .002); g.add(face);
  const F = "system-ui, 'Nirmala UI', serif", news = canvasTex(512, 704, x=>{ x.fillStyle = '#EFE7D3'; x.fillRect(0, 0, 512, 704); x.fillStyle = '#1A1512'; x.textAlign = 'center';
    x.font = '900 76px ' + F; x.fillText('නත්තල් පුවත්', 256, 88, 470); x.fillRect(24, 108, 464, 5); x.font = '600 24px ' + F; x.fillText('විශේෂ කලාපය · මිල: හිනාවක්', 256, 142, 460); x.fillRect(24, 156, 464, 2);
    x.fillStyle = '#B3121F'; x.font = '900 58px ' + F; x.fillText('රන් පාට', 256, 226, 460); x.fillText('කොලයක් එනවා!', 256, 290, 460);
    x.fillStyle = '#D8A31A'; x.fillRect(36, 320, 210, 170); x.fillStyle = '#fff'; x.font = '900 130px ' + F; x.fillText('?', 141, 452);
    x.fillStyle = '#6b6254'; for(let k = 0; k < 9; k++) x.fillRect(266, 326 + k*19, k%4 === 3 ? 140 : 210, 7); for(const cx of [36, 266]) for(let k = 0; k < 8; k++) x.fillRect(cx, 520 + k*20, k === 7 ? 120 : 210, 7); });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.5, .6875), new THREE.MeshStandardMaterial({ map:news, emissive:0xffffff, emissiveMap:news, emissiveIntensity:.45, side:THREE.DoubleSide })); paper.rotation.set(-Math.PI/2, 0, .12); paper.position.y = .012; HIDE['table-paper'].add(paper);
}
function paintPuzzle(){
  if(!puzBoard.tex) return; const p = puzNow(), img = p && puzBoard.imgs[p.id]?.img; if(!p) return;
  const done = !!Quiz.result(p.id), key = p.id + done + p.order.join(); if(key === puzBoard.key) return; puzBoard.key = key;
  const x = puzBoard.tex.image.getContext('2d'), F = "system-ui, 'Nirmala UI', sans-serif"; x.fillStyle = '#1B0A18'; x.fillRect(0, 0, 384, 544);
  if(img){ const sw = img.width/3, sh = img.height/4; p.order.forEach((o, i)=>{ const n = done ? i : o, e = done ? 0 : 2; x.drawImage(img, n%3*sw, Math.floor(n/3)*sh, sw, sh, i%3*128 + e, Math.floor(i/3)*124 + e, 128 - 2*e, 124 - 2*e); }); }
  x.textAlign = 'center'; x.fillStyle = done ? '#39FF88' : '#FFC857'; x.font = '800 30px ' + F; x.fillText(done ? Quiz.puzzles().some(q=>!q.img) ? '✅ හැදුවා! ඊළඟ එක හෙට' : `✅ හැදුවා! +${p.pts}` : `🧩 හදන්න! +${p.pts}`, 192, 531, 365); puzBoard.tex.needsUpdate = true;
}
const spotsKey = () => Quiz.questions.map(q=>q.id + q.spot).join() + Quiz.puzzles().map(p=>p.img).join() + Quiz.golden().map(g=>g.place).join();
let spotsNow = '';
function buildQuizMarkers(){
  if(!Quiz || !Quiz.questions.length || quizMarkers.length) return;
  placeNotes();
  Quiz.onChange(refreshQuiz); refreshQuiz();
  Quiz.hooks.onScan = ()=>sfx('scan');
  Quiz.hooks.onGold = ()=>sfx('ding');
  Quiz.hooks.onAnswer = ok => sfx(ok ? 'right' : 'wrong');
  Quiz.hooks.onOpen  = ()=>{ if(Quiz.view() === 'q') sfx('paper'); keys.clear(); joy.reset(); walkTo = null; };
  Quiz.hooks.onClose = id => { quizCooldown = player.pos.clone(); mapFrame.focus({ preventScroll:true }); };
  quizHud.addEventListener('click', ()=>Quiz.panel());
}
// puts every note on its spot; again when the spots change (another name = another mix in round 2)
function placeNotes(){
  quizMarkers.forEach(m=>scene.remove(m.g)); quizMarkers.length = 0; nearNote = null; quizPending = null; spotsNow = spotsKey(); buildPuzzles(); scene.updateMatrixWorld(true);
  const tex = quizCardTex(), cardGeo = new THREE.BoxGeometry(.22, .012, .16), hitGeo = new THREE.BoxGeometry(.55, .45, .55);
  const edge = new THREE.MeshStandardMaterial({ color:0xFFC857, emissive:0xFFC857, emissiveIntensity:.4 });
  const hitMat = new THREE.MeshBasicMaterial({ visible:false });   // bigger invisible touch area, easier to tap on a phone
  const goldTex = quizNoteTex(true), noteTex = quizNoteTex(), noteGeo = new THREE.PlaneGeometry(1, 1);
  Quiz.questions.forEach((q,i)=>{
    const a = HIDE[q.spot]; if(!a){ console.warn('quiz: unknown hiding spot', q.spot); return; }
    const pos = a.getWorldPosition(new THREE.Vector3()), tilt = (i*37)%13/13 - .5;
    const g = new THREE.Group(); g.position.copy(pos); g.visible = false; scene.add(g);
    let top, hit, face = null;
    if(a.userData.note){   // sticky note, upright, a little crooked
      const sz = a.userData.note, hs = Math.max(.3, sz*2.4);
      g.quaternion.copy(a.getWorldQuaternion(new THREE.Quaternion())); g.rotateZ(tilt*.5);
      top = new THREE.MeshStandardMaterial({ color:0xffffff, map:noteTex, emissive:0xffffff, emissiveMap:noteTex, emissiveIntensity:.6 });
      const note = new THREE.Mesh(noteGeo, top); note.scale.set(sz, sz, 1); note.position.z = .002; g.add(note);
      hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.set(hs/.55, hs/.45, .3/.55); g.add(hit);
      face = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion); face.y = 0; face.normalize();   // which way it looks (on the floor)
    } else {               // flat card lying askew on a table / chair, like it was dropped there
      g.rotation.y = tilt*1.4;
      top = new THREE.MeshStandardMaterial({ color:0xffffff, map:tex, emissive:0xffffff, emissiveMap:tex, emissiveIntensity:.6 });
      const card = new THREE.Mesh(cardGeo, [edge, edge, top, edge, edge, edge]); card.position.y = .006; g.add(card);
      hit = new THREE.Mesh(hitGeo, hitMat); hit.position.y = .12; g.add(hit);
    }
    hit.userData.quiz = q.id;
    quizMarkers.push({ q, g, top, hit, pos, face, floor:new THREE.Vector3(pos.x, 0, pos.z), phase:i*1.7 });
  });
  Quiz.golden().filter(g=>g.place && HIDE[g.place]).forEach(g=>{   // golden notes: a gold sticky note on one of yesterday's spots (another one for every player)
    const a = HIDE[g.place], pos = a.getWorldPosition(new THREE.Vector3()), sz = Math.max(.2, (a.userData.note || .14)*1.5), grp = new THREE.Group(); grp.position.copy(pos); grp.visible = false; scene.add(grp);
    grp.quaternion.copy(a.getWorldQuaternion(new THREE.Quaternion())); if(!a.userData.note) grp.rotateX(-Math.PI/2);
    const top = new THREE.MeshStandardMaterial({ color:0xFFD36B, map:goldTex, emissive:0xFFB020, emissiveMap:goldTex, emissiveIntensity:1.2 }), note = new THREE.Mesh(noteGeo, top); note.scale.set(sz, sz, 1); note.position.z = .003; grp.add(note);
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.set(.6/.55, .6/.45, .3/.55); hit.userData.quiz = g.id; grp.add(hit);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion); face.y = 0; face.normalize();
    quizMarkers.push({ q:g, gold:true, g:grp, top, hit, pos, face:a.userData.note ? face : null, floor:new THREE.Vector3(pos.x, 0, pos.z), phase:0 }); });
  [...Quiz.puzzles(), { id:'paper' }].forEach(p=>{   // the puzzle and the newspaper: only a touch area, they lie there already
    const at = HIDE[p.id === 'paper' ? 'table-paper' : 'table-puzzle'], g = new THREE.Group(); at.getWorldPosition(g.position); at.getWorldQuaternion(g.quaternion); g.visible = false; scene.add(g);
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.set(.7/.55, (p.id === 'paper' ? .3 : .95)/.45, .7/.55); hit.position.y = p.id === 'paper' ? .1 : .45; hit.userData.quiz = p.id; g.add(hit); const pos = g.position.clone();
    quizMarkers.push({ q:p, puz:true, g, top:{ emissiveIntensity:0 }, hit, pos, face:new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion), floor:new THREE.Vector3(pos.x, 0, pos.z), phase:0 }); });
  scene.updateMatrixWorld(true);
}
// the leaderboard: a TV hanging from the ceiling over the middle of the sitting area, the same picture on both sides
// (walk mode only). It is nowhere on the page: you have to come in to see it.
const boardTV = { tex:null, t:-99, g:null };
function drawBoard(){
  const cv = boardTV.tex.image, x = cv.getContext('2d'), w = cv.width, h = cv.height, F = (s, b = '') => `${b} ${s}px system-ui, 'Nirmala UI', 'Noto Sans Sinhala', sans-serif`;
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1B0F2E'); g.addColorStop(1, '#0B0710'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const d = Board.last(), nr = Quiz.nextRound(), open = Quiz.active().length > 0, mid = (s, y, size, c, b = 'bold') => { x.textAlign = 'center'; x.font = F(size, b); x.fillStyle = c; x.fillText(s, w/2, y, w - 60); };
  mid('🏆 LEADERBOARD', 74, 54, '#FFC857', '900'); x.fillStyle = '#FF3B4E'; x.fillRect(60, 98, w - 120, 4);
  if(!open && !Quiz.isClosed()){
    const soon = nr && Quiz.opensText(nr).includes('හෙට');
    mid('🧠 IT Quiz Hunt', 210, 52, '#fff'); mid(soon ? 'Game එක හෙට open වෙනවා!' : nr ? `Opens ${Quiz.day(nr)}` : 'Coming soon', 320, 66, '#39FF88'); mid('ප්‍රශ්න 15යි · කට්ටිය එක්ක කතා කරලා ලෑස්ති වෙන්න', 420, 36, '#D8CFE6', '');
  } else if(d && (d.hidden || (SCREEN && Quiz.isClosed()))){ mid('🤫 ලකුණු හංගලා!', 230, 60, '#FFC857', '900'); mid('Winners ලා කියන්නේ party එකේදී 🏆', 330, 44, '#fff'); }
  else if(!d || !d.top.length) mid(Quiz.isOnline() ? 'තාම ලකුණු නෑ. පළවෙනියා වෙන්න! 🚀' : 'Scores show on the live site', 310, 48, '#fff');
  else (!SCREEN && d.me && !d.top.slice(0, 8).some(r=>r.me) ? [...d.top.slice(0, 7), { ...d.me, name:'ඔයා', me:true }] : d.top.slice(0, 8)).forEach((r, i)=>{   // not in the top 8: your own place is the last row
    const y = 150 + i*48; if(r.me){ x.fillStyle = 'rgba(255,200,87,.22)'; x.fillRect(50, y - 36, w - 100, 46); }
    x.font = F(34, 'bold'); x.fillStyle = r.me ? '#FFC857' : '#fff'; x.textAlign = 'left'; x.fillText(['🥇','🥈','🥉'][r.rank-1] || '#' + r.rank, 70, y); x.fillText(r.name, 160, y, 560);
    x.textAlign = 'right'; x.fillStyle = '#39FF88'; x.fillText(r.pts + ' pts', w - 70, y); });
  if(open || Quiz.isClosed()) mid(d && (d.hidden || SCREEN) && Quiz.isClosed() ? 'Podium එකේදී බලමු 🎉' : Quiz.isClosed() ? 'Final scores 🏁' : nr ? Quiz.opensText(nr) : 'ඉවර වෙන්නේ අද රෑ 10:00 ට ⏰', 552, 28, '#D8CFE6', '');
  boardTV.tex.needsUpdate = true;
}
{
  const c = zoneBox(PLAN.find(p=>p.id==='sitting')).c, tv = new THREE.Group(); tv.position.set(c.x, 2.95, c.z); walkOnly.add(tv); boardTV.g = tv;
  const dark = mat(0x0A0A0C, { metalness:.6, roughness:.3 });
  boardTV.tex = canvasTex(1024, 576, ()=>{});   // (the morning after: no scores, afterBoard)
  box(.12, 1.56, 2.72, dark, 0, 0, 0, tv);
  const scr = new THREE.MeshBasicMaterial({ map:boardTV.tex, toneMapped:false });
  [-1, 1].forEach(s=>{ const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4625), scr); p.position.x = s*.064; p.rotation.y = s*Math.PI/2; tv.add(p); });
  [-.9, .9].forEach(z=>box(.05, CEIL - 2.95 - .78, .05, dark, 0, .78 + (CEIL - 2.95 - .78)/2, z, tv));
  if(Quiz){ drawBoard(); Board.onChange(drawBoard); } else if(!MUS) afterBoard();   // the museum paints it (museumPaint)
}
// fresh scores once a minute while you're in the map
function boardUpdate(t){ if(!Quiz || t - boardTV.t < 60) return; boardTV.t = t; if(Quiz.isOnline()) Board.refresh(); else drawBoard(); }
function refreshQuiz(){
  if(boardTV.tex) drawBoard();
  if(quizMarkers.length && spotsNow !== spotsKey()) placeNotes();
  paintPuzzle(); const puz = puzNow();
  const act = Quiz.active(), ids = new Set(act.map(q=>q.id));
  quizMarkers.forEach(m=>{ m.g.visible = m.q.id === 'paper' || (m.gold ? Quiz.goldLeft(m.q) : false) || !m.gold && (m.puz ? m.q.id === puz?.id && !Quiz.isClosed() : ids.has(m.q.id)) && !Quiz.result(m.q.id); });
  djDigit();   // only today's open, not yet answered cards
  const found = act.filter(q=>Quiz.result(q.id)).length, nr = Quiz.nextRound();
  quizHud.textContent = act.length ? `🧠 ${found}/${act.length} · ${Quiz.total()} pts` : Quiz.isClosed() ? '🧠 Hunt over' : nr ? `🧠 ${Quiz.opensText(nr)}` : '🧠 Quiz';
}
// tapped / clicked a card? (walk mode: not through a wall)
function quizHit(){
  const h = ray.intersectObjects(quizMarkers.filter(m=>m.g.visible && (!m.puz || mode === 'walk')).map(m=>m.hit), false)[0]; if(!h) return null;
  if(mode === 'walk'){ const w = ray.intersectObjects(occluders, false)[0]; if(w && w.distance < h.distance - .6) return null; }
  return h.object.userData.quiz;
}
// walk up to a note, stand in front of it and look at it: a "Read the note" prompt shows (the talk prompt, T / Enter
// or tap opens it). Nothing opens by itself, so walking along a wall never pops a question up.
let nearNote = null, nearNoteD = 0;
const NOTE_REACH = 1.9;
function quizProximity(){
  nearNote = null;
  if(!quizMarkers.length || Quiz.isOpen() || (walkTo && walkTo.teleport)) return;
  if(quizPending){ const m = quizPending; quizPending = null; if(m.g.visible && Math.hypot(m.pos.x-player.pos.x, m.pos.z-player.pos.z) < 3) return Quiz.open(m.q.id); }   // tapped from afar: glided here
  if(mode !== 'walk' || !entered) return;
  let best = NOTE_REACH;
  for(const m of quizMarkers){
    if(!m.g.visible) continue;
    const dx = m.pos.x-player.pos.x, dz = m.pos.z-player.pos.z, d = Math.hypot(dx, dz);
    if(d >= best) continue;
    if(m.face && -(dx*m.face.x + dz*m.face.z) < .15) continue;                              // behind it / beside its wall
    if(d > .35 && Math.abs(angDiff(player.yaw, Math.atan2(-dx, -dz))) > .6) continue;       // not looking at it
    if(d > .6 && !clearSight(player.pos, new THREE.Vector3(m.pos.x - dx/d*.3, 0, m.pos.z - dz/d*.3), [1.6])) continue;   // a wall in between
    best = d; nearNote = m; nearNoteD = d;
  }
}
const sightRay = new THREE.Raycaster();
function clearSight(a, b, hs = [.5, 1.6]){   // no wall between two floor points (checked at knee and eye height)
  const dir = new THREE.Vector3(b.x-a.x, 0, b.z-a.z), len = dir.length(); dir.normalize();
  return hs.every(h=>{ sightRay.set(new THREE.Vector3(a.x, h, a.z), dir); sightRay.far = len; return !sightRay.intersectObjects(occluders, false).length; });
}
// touched a card: near = open it now; far (or from the bird's-eye view) = glide next to it, then it opens
function quizGo(id){
  const m = quizMarkers.find(x=>x.q.id===id); if(!m) return;
  if(mode==='intro'){ huntPending = false; endIntro(); }
  if(doorShut()){ fpOpen(()=>quizGo(id)); return; }   // the PIN first, then to the note
  if(mode==='walk' && Math.hypot(m.pos.x-player.pos.x, m.pos.z-player.pos.z) < 4){ walkTo = null; Quiz.open(id); return; }
  // a note in the washroom you may not walk into: no going in; it opens from where you are (the quiz stays fair)
  if(noGoRoom() && m.q.spot && m.q.spot.startsWith(noGoRoom())){ walkTo = null; Quiz.open(id); return; }
  if(mode!=='walk') setMode('walk');
  const d = new THREE.Vector3(player.pos.x-m.pos.x, 0, player.pos.z-m.pos.z); if(d.lengthSq() < 1e-4) d.set(1,0,0); d.normalize();
  let st = null;   // a free spot near the card (towards the player first, then around it), so the card stays in view
  for(const r of [1.8, 1.3, 1, .8]) for(let k = 0; k < 16 && !st; k++){ const a = Math.atan2(d.z, d.x) + (k%2 ? 1 : -1)*Math.ceil(k/2)*Math.PI/8;
    const p = m.floor.clone().add(new THREE.Vector3(Math.cos(a)*r, 0, Math.sin(a)*r));
    if(m.face && (p.x-m.pos.x)*m.face.x + (p.z-m.pos.z)*m.face.z < r*.5) continue;   // a note: stand in front of it, not behind its wall
    if(!blocked(p.x, p.z) && clearSight(p, m.floor, [1.6])) st = p; }   // eye height only: the card lies on a counter or sink that would block a knee-high ray
  if(!st){ console.warn('quiz: no free stand spot near', m.q.spot); st = m.floor.clone(); }
  quizCooldown = null; quizPending = m;
  walkTo = { teleport:true, t:0, from:player.pos.clone(), pos:st, yaw0:player.yaw, yaw1:yawTo(st, m.floor), pitch0:player.pitch };
}
// "Start hunting" button on the page
window.mapStartHunt = ()=>{
  document.getElementById('map').scrollIntoView({ behavior:'smooth' });
  if(!entered){ huntPending = true; document.getElementById('start-walk').click(); if(mode==='intro' || !me) return; huntPending = false; }   // no name yet: the start card asks for it first
  else if(phoneMQ.matches && !isFull()){ startEl.classList.add('hide'); setFull(true); }
  Quiz && Quiz.panel();
};

/* --- full screen: phones use a fixed overlay (works on iOS too), desktop uses the Fullscreen API --- */
const startEl = document.getElementById('map-start'), fullBtn = document.getElementById('full-btn');
const isFull = () => mapFrame.classList.contains('full') || document.fullscreenElement === mapFrame;
function onFullChange(){
  const f = isFull();
  fullBtn.textContent = f ? '✕' : '⛶'; fullBtn.setAttribute('aria-label', f ? 'Close full screen' : 'Full screen');
  (f ? mapFrame : document.body).appendChild(toastEl);   // keep toasts visible in full screen
  if(typeof rotateCheck === 'function') rotateCheck();
}
function setFull(on){
  const overlay = () => { mapFrame.classList.toggle('full', on); document.documentElement.classList.toggle('map-open', on); onFullChange(); };
  if(on){
    if(phoneMQ.matches || !mapFrame.requestFullscreen){ overlay(); if(isTouch) landscape(true); }
    else mapFrame.requestFullscreen().catch(overlay);   // refused by the browser: fill the window instead
  } else if(mapFrame.classList.contains('full')){
    if(phoneMQ.matches){ keys.clear(); setStartCard(true); startEl.classList.remove('hide'); }   // back in the page: card again, so swipes scroll the page
    if(isTouch) landscape(false);
    overlay();
  } else if(document.fullscreenElement) document.exitFullscreen();
}
document.addEventListener('fullscreenchange', onFullChange);
/* phones play the party sideways (landscape). Android: real full screen + the screen turned and held sideways.
   Where that isn't allowed (iPhone), a card asks to turn the phone, and the fly-through waits for it. */
const portraitMQ = matchMedia('(orientation: portrait)');
function landscape(on){
  const de = document.documentElement;
  if(on){
    if(de.requestFullscreen && !document.fullscreenElement)
      de.requestFullscreen({ navigationUI:'hide' }).then(()=>screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(()=>{});
  } else {
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch(e){}
    if(document.fullscreenElement === de) document.exitFullscreen().catch(()=>{});
  }
}
const rotateEl = document.createElement('div');
rotateEl.setAttribute('role', 'status');
rotateEl.style.cssText = 'position:absolute;inset:0;z-index:60;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;'
  + 'background:rgba(11,7,16,.94);color:#fff;text-align:center;padding:24px;font:600 17px/1.4 Geist,system-ui,sans-serif';
rotateEl.innerHTML = '<div style="font-size:54px;animation:rotHint 1.6s ease-in-out infinite">📱</div>'
  + '<div>Turn your phone sideways</div><div style="font-weight:400;font-size:14px;opacity:.7">The party plays in landscape 🎄</div>'
  + '<style>@keyframes rotHint{0%,30%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}</style>';
mapFrame.appendChild(rotateEl);
const needTurn = () => isTouch && phoneMQ.matches && isFull() && portraitMQ.matches;
function rotateCheck(){ const on = needTurn(); if((rotateEl.style.display === 'flex') !== on) rotateEl.style.display = on ? 'flex' : 'none'; }
portraitMQ.addEventListener('change', rotateCheck); document.addEventListener('fullscreenchange', rotateCheck);
fullBtn.addEventListener('click', ()=>setFull(!isFull()));

/* --- start card --- */
let entered = false;
function setStartCard(again){
  document.getElementById('start-eyebrow').textContent = again ? '3D party map' : "You're at the entrance";
  document.getElementById('start-title').textContent = again ? 'Back to the party?' : MUS ? 'Party Wrapped 2026' : AFTERP ? 'The morning after' : 'Walk into the party';
  document.getElementById('start-help').innerHTML = isTouch
    ? 'Joystick = walk · swipe = look around<br>Tap a spot to walk there · tap someone to talk'
    : '↑ / W walk · ← → turn · A / D step sideways · Shift run<br>Drag the mouse to look around · click the floor to walk there · click someone to talk';
  document.getElementById('start-walk').textContent = again ? '▶ Open the map' : MUS ? '▶ Walk in' : AFTERP ? '▶ See who survived' : '▶ Enter the party';
}
setStartCard(false);

/* --- who are you? Before entering, the guest picks their own name from the party list (type → suggestions → pick one;
   only a name from the list counts). Kept in localStorage; it sets which washroom they may walk into, and it is their
   name on the quiz leaderboard (Quiz.setName). --- */
const ME_KEY = 'map-me-v1';
const ALIAS = { BOSS:'Amal', Duka:'Dushyantha', GayanC:'Gayan Chathuranga' };   // also found when typing these
const nameLabel = n => ({ GayanC:'Gayan C', ChamodH:'Chamodh (hoda)', Aunty:'T-Aunty' })[n] || n;
const PEOPLE = (typeof CHARACTERS !== 'undefined' ? CHARACTERS : []).filter(c => c.guest !== false).map(c => ({ name:c.name, gender:c.gender || 'm', label:nameLabel(c.name), alias:ALIAS[c.name] || '' }))
  .sort((a, b) => a.label.localeCompare(b.label));
let me = null;
try { const s = JSON.parse(localStorage.getItem(ME_KEY) || 'null'); if(s && !SCREEN && PEOPLE.some(p => p.name === s.name)) me = PEOPLE.find(p => p.name === s.name); } catch(e){}
const startWalkBtn = document.getElementById('start-walk');
const meBox = document.createElement('div'); meBox.className = 'me-pick';
meBox.innerHTML = '<style>'
  + '.me-pick{position:relative;margin:2px auto 14px;max-width:300px;text-align:left}'
  + '.me-pick label{display:block;font:600 13px/1.3 Geist,system-ui,sans-serif;color:#FFC857;margin:0 0 6px;letter-spacing:.02em}'
  + '.me-pick input{width:100%;box-sizing:border-box;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,200,87,.45);background:rgba(255,255,255,.07);color:#fff;font:500 16px Geist,system-ui,sans-serif;outline:none}'
  + '.me-pick input:focus{border-color:#FFC857;box-shadow:0 0 0 3px rgba(255,200,87,.2)}'
  + '.me-pick ul{position:absolute;left:0;right:0;top:100%;margin:4px 0 0;padding:4px;list-style:none;background:#1A1024;border:1px solid rgba(255,255,255,.14);border-radius:12px;z-index:20;max-height:220px;overflow:auto;box-shadow:0 12px 30px rgba(0,0,0,.5)}'
  + '.me-pick li{padding:9px 12px;border-radius:8px;cursor:pointer;color:#fff;font:500 15px Geist,system-ui,sans-serif;display:flex;justify-content:space-between;gap:8px}'
  + '.me-pick li small{opacity:.55;font-weight:400}'
  + '.me-pick li[aria-selected=true],.me-pick li:hover{background:rgba(168,85,247,.35)}'
  + '.me-pick .me-none{opacity:.6;cursor:default;background:none!important}'
  + '.me-pick .me-hi{font:600 16px Geist,system-ui,sans-serif;color:#fff;text-align:center}'
  + '.me-pick .me-hi button{margin-left:8px;background:none;border:0;color:#22D3EE;font:500 13px Geist,system-ui,sans-serif;cursor:pointer;text-decoration:underline}'
  + '.me-pick.shake{animation:meShake .4s}@keyframes meShake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}'
  + '#start-walk[aria-disabled=true]{opacity:.45;filter:grayscale(.5)}'
  + '</style><div class="me-ask"><label for="me-name">Who are you? Pick your name 👇</label>'
  + '<input id="me-name" type="text" placeholder="Type your name…" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="me-list">'
  + '<ul id="me-list" role="listbox" hidden></ul></div><div class="me-hi" hidden></div>';
startWalkBtn.before(meBox);
const meInput = meBox.querySelector('input'), meList = meBox.querySelector('ul'), meAsk = meBox.querySelector('.me-ask'), meHi = meBox.querySelector('.me-hi');
let meMatches = [], meIdx = 0;
function meRender(){
  meAsk.hidden = !!me; meHi.hidden = !me;
  if(me){ meHi.innerHTML = ''; meHi.append(`Hi ${me.label} 👋`); const b = document.createElement('button'); b.type = 'button'; b.textContent = 'not you?';
    b.addEventListener('click', e=>{ e.stopPropagation(); me = null; try { localStorage.removeItem(ME_KEY); } catch(_){} meRender(); meInput.value = ''; meInput.focus(); }); meHi.append(b); }
  startWalkBtn.setAttribute('aria-disabled', me || SCREEN ? 'false' : 'true');
  if(SCREEN){ meBox.hidden = true; return; }   // the big screen is everyone's: no name, no player, no PIN
  if(me && Quiz) Quiz.setName(me.label);
}
function meSuggest(){
  const q = meInput.value.trim().toLowerCase();
  meMatches = !q ? [] : PEOPLE.map(p => { const a = p.label.toLowerCase(), b = p.alias.toLowerCase();
    const r = a.startsWith(q) || b.startsWith(q) ? 0 : a.includes(q) || b.split(' ').some(w => w.startsWith(q)) ? 1 : 9; return [r, p]; })
    .filter(x => x[0] < 9).sort((x, y) => x[0] - y[0]).slice(0, 6).map(x => x[1]);
  meIdx = 0; meList.replaceChildren();
  if(q && !meMatches.length){ const li = document.createElement('li'); li.className = 'me-none'; li.textContent = 'No one by that name on the list 🤔'; meList.append(li); }
  meMatches.forEach((p, i) => { const li = document.createElement('li'); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === meIdx);
    li.append(p.label); if(p.alias){ const s = document.createElement('small'); s.textContent = p.alias; li.append(s); }
    li.addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); mePick(p); }); meList.append(li); });
  meList.hidden = !q; meInput.setAttribute('aria-expanded', String(!!q));
}
function mePick(p){
  me = p; try { localStorage.setItem(ME_KEY, JSON.stringify({ name:p.name })); } catch(e){}
  meList.hidden = true; meRender(); startWalkBtn.focus({ preventScroll:true });
}
meInput.addEventListener('input', meSuggest);
meInput.addEventListener('keydown', e=>{
  e.stopPropagation();   // typing W A S D T… must not walk or talk in the map
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); if(!meMatches.length) return; meIdx = (meIdx + (e.key === 'ArrowDown' ? 1 : -1) + meMatches.length) % meMatches.length;
    [...meList.children].forEach((li, i) => li.setAttribute('aria-selected', i === meIdx)); }
  else if(e.key === 'Enter'){ e.preventDefault(); if(meMatches[meIdx]) mePick(meMatches[meIdx]); }
  else if(e.key === 'Escape'){ meList.hidden = true; }
});
meInput.addEventListener('keyup', e=>e.stopPropagation());
meInput.addEventListener('blur', ()=>setTimeout(()=>{ meList.hidden = true; }, 150));
['pointerdown', 'click'].forEach(ev => meBox.addEventListener(ev, e=>e.stopPropagation()));
meRender();
function askName(){ meBox.classList.remove('shake'); void meBox.offsetWidth; meBox.classList.add('shake'); meInput.focus({ preventScroll:true }); }
// the washroom you may not walk into: men stay out of the ladies', ladies out of the men's
const noGoRoom = () => !me ? null : me.gender === 'f' ? 'washM' : 'washF';
let noGoToast = 0;
function noGo(x, z){
  const id = noGoRoom(); if(!id) return false;
  if(z > planZ(PARTITION_Y) && (id === 'washM' ? x < planX(70) : x > planX(400))) return true;   // stopped before the passage to that washroom, not only at its door
  const b = zb(id), m = RADIUS + .05;
  return Math.abs(x - b.c.x) < b.sx/2 + m && Math.abs(z - b.c.z) < b.sz/2 + m;
}

startWalkBtn.addEventListener('click', e=>{
  if(!me && !SCREEN){ e.stopImmediatePropagation(); startEl.classList.remove('hide'); askName(); }   // pick your name first (not on the big screen)
}, true);
document.getElementById('start-walk').addEventListener('click', ()=>{
  startEl.classList.add('hide');
  if(!isFull()) setFull(true);   // the party always opens full screen (phones: overlay, computers: Fullscreen API)
  mapFrame.focus({preventScroll:true});
  youBuild();   // your own body (third person) + your double's state
  if(entered) return;
  sfxReady();
  entered = true; fpsWatch = { t:-1, n:0 };
  quizHud.hidden = !quizMarkers.length;
  setTimeout(()=>mapFrame.classList.add('help-seen'), 12000);   // controls help fades out after a while (comes back on hover)
  let seen = false; try { seen = sessionStorage.getItem('introSeen')==='1'; sessionStorage.setItem('introSeen','1'); } catch(e){}
  if(seen || matchMedia('(prefers-reduced-motion: reduce)').matches){ player.pos.copy(doorShut() ? lobbySpot() : START); setMode('walk'); fpHint(); }
  else startIntro();
});

/* --- graphics quality: auto (device + frame rate) with a manual High / Low switch --- */
const qualityBtn = document.getElementById('quality-btn');
// Phones have no switch: they start on High tuned for phones (small pictures, no shadows, pixel ratio 1.5) and drop to
// Low by themselves if the frame rate is too low (for this visit only, sessionStorage) or the GPU runs out of memory
// (remembered for 12 hours: 'low@<time>' in 'mapQualityPhone2'; the old key kept phones on Low for good, so it is not read).
let quality = null, manualQuality = false, fpsWatch = null;
const QKEY = isTouch ? 'mapQualityPhone2' : 'mapQuality';
if(isTouch){ try {
  const v = localStorage.getItem(QKEY) || '', at = +v.split('@')[1] || 0;
  if(v.startsWith('low') && Date.now() - at < 12 * 3600e3) quality = 'low';
  if(sessionStorage.getItem(QKEY) === 'low') quality = 'low';
} catch(e){} quality = quality || 'high'; }
else try { const q = localStorage.getItem(QKEY); if(q==='high' || q==='low'){ quality = q; manualQuality = true; } } catch(e){}
if(!quality){
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  quality = weak ? 'low' : 'high';
}
function setQuality(q, manual){
  quality = q; const hi = q==='high';
  renderer.setPixelRatio(Math.min(devicePixelRatio, hi ? (isTouch ? 1.5 : 2) : 1.25));   // phones: 1.5 is sharp enough and much lighter
  const shadows = hi && !isTouch; renderer.shadowMap.enabled = shadows; key.castShadow = shadows;   // phones: no shadows
  decorLights.forEach(l=>l.visible = hi);
  buddies.forEach(b=>b.g.visible = b.char ? !b.char.hidden : hi || !b.extra);   // Low: fewer extra people (the named characters always come)
  hemi.intensity = hi ? .85 : 1.7;   // High: a bit dimmer so the club + room lights stand out
  snowGeo.setDrawRange(0, hi ? SNOW : 250);
  if(hi && mapSeen) loadRealPeople();   // real-looking people only on High (Low keeps the light cartoon people)
  scene.traverse(o=>{ if(o.material) [].concat(o.material).forEach(m=>m.needsUpdate = true); });
  qualityBtn.innerHTML = `⚙ <span class="t">Graphics: </span>${hi ? 'High' : 'Low'}`;
  if(manual && !isTouch){ manualQuality = true; try { localStorage.setItem(QKEY, q); } catch(e){} }
  if(isTouch){ try { sessionStorage.setItem(QKEY, q); } catch(e){} }   // phones: an automatic drop to Low lasts this visit only
  resize();
}
// the phone's GPU gave up (out of memory): remember Low and offer a reload instead of a frozen black map
renderer.domElement.addEventListener('webglcontextlost', e=>{
  e.preventDefault();
  try { localStorage.setItem(QKEY, 'low@' + Date.now()); } catch(err){}
  toast('The 3D map was too heavy for this phone 😅 Reloading on Low graphics…');
  setTimeout(()=>location.reload(), 2500);
});
if(isTouch) qualityBtn.style.display = 'none';   // phones: no High / Low switch (automatic)
qualityBtn.addEventListener('click', ()=>{ setQuality(quality==='high' ? 'low' : 'high', true); toast(quality==='high' ? 'Graphics: High ✨' : 'Graphics: Low (smoother) 🚀'); });

/* --- resize (also catches full screen and the phone overlay) --- */
function resize(){
  const w = host.clientWidth, h = host.clientHeight; if(!w || !h) return;
  camera.aspect = w/h; if(mode==='walk') camera.fov = walkFov(); camera.updateProjectionMatrix();
  renderer.setSize(w,h); labelRenderer.setSize(w,h);
  snowMat.uniforms.scale.value = renderer.domElement.height/2;
  applyLabelText();
  if(mode==='map' && lastView==='overview'){ if(fly) flyTo('overview'); else snapOverview(); }
}
new ResizeObserver(resize).observe(host);

/* ================= THE MUSEUM OF THE NIGHT (people/museum.js, 20 Dec) =================
   After the party the office is a museum of the night: an exhibit in every VIP room (VIP 1 = its TV: the flash questions,
   VIP 2 golden notes, VIP 3 the photo puzzles, VIP 4 the quiz facts, VIP 5 = your own room: your Wrapped), the Hall of Fame
   on the dance floor (the top 3 as gold statues), the final leaderboard on the sitting area's TV, the lobby poster = the museum
   guide and the fingerprint machine = the ticket machine (your Wrapped). Tap / click an exhibit = its card (Wrapped.exhibit in
   page.js). The data: Wrapped.museum() (api/museum.js). The party people are visitors: they walk from exhibit to exhibit and
   look (tripFor -> museumTrip). */
const EXH = { list:[], stands:[], statues:null, data:null, st:[] };
const exFont = "system-ui, 'Segoe UI', 'Nirmala UI', 'Noto Sans Sinhala', sans-serif";
function exWrap(x, s, maxW){ const out = []; let line = ''; for(const w of String(s).split(' ')){ const t = line ? line + ' ' + w : w; if(x.measureText(t).width > maxW && line){ out.push(line); line = w; } else line = t; } if(line) out.push(line); return out; }
// one exhibit painting: a dark card with a gold rule, a big title and rows (each row [text, size, colour, weight])
function exPaint(tex, icon, title, rows, foot){
  const cv = tex.image, x = cv.getContext('2d'), w = cv.width, h = cv.height, g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#24103A'); g.addColorStop(1, '#0B0710'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#FFC857'; x.lineWidth = Math.max(4, w/200); x.strokeRect(w*.02, w*.02, w*.96, h - w*.04);
  const pad = w*.06; let y = h*.16; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.font = `900 ${Math.round(w*.058)}px ${exFont}`; x.fillStyle = '#FFC857'; x.fillText(`${icon} ${title}`, pad, y, w - pad*2);
  x.fillStyle = '#FF3B4E'; x.fillRect(pad, y + w*.018, w*.22, Math.max(3, w/260)); y += w*.075;
  for(const [s, size, col, b] of rows){ x.font = `${b || 600} ${Math.round(w*size)}px ${exFont}`; x.fillStyle = col || '#fff';
    for(const l of exWrap(x, s, w - pad*2)){ if(y > h - w*.08) break; x.fillText(l, pad, y); y += w*size*1.3; } y += w*size*.25; }
  if(foot){ x.font = `600 ${Math.round(w*.028)}px ${exFont}`; x.fillStyle = '#C9B7C4'; x.textAlign = 'center'; x.fillText(foot, w/2, h - w*.04, w - pad*2); }
  tex.needsUpdate = true;
}
const TAP = 'Tap කරලා විස්තරේ බලන්න 👆';
const PUZ_IMG = MUS ? ['assets/opt/puzzle-1.jpg', 'assets/opt/puzzle-2.jpg'].map(src=>{ const i = new Image(); i.src = src; return i; }) : [];
function museumPaint(){
  const d = EXH.data, wait = [[EXH.off ? '📡 මේවා live site එකේ පේනවා' : '⏳ Load වෙනවා…', .045, '#fff']];
  const medal = i => ['🥇','🥈','🥉','4.','5.'][i];
  for(const e of EXH.list){
    if(e.id === 'gold') exPaint(e.tex, '🌟', 'GOLDEN NOTES', !d ? wait : d.golden.flatMap(g=>[[`${g.title.replace(/^🌟\s*/, '')}  ·  🔑 ${g.code || 'හැමෝටම වෙනස්'}`, .031, '#FFC857', 800],
      [`විසඳුවේ ${g.solved}යි:  ${g.top.map((n, i)=>`${medal(i)} ${n}`).join('  ') || '–'}`, .027, '#fff']]), TAP);
    if(e.id === 'puzzle'){   // the two photos side by side, who solved them under each
      exPaint(e.tex, '🧩', 'PHOTO PUZZLES', [], TAP);
      const x = e.tex.image.getContext('2d'), W = 1024;
      (d ? d.puzzles : []).forEach((p, i)=>{ const x0 = 60 + i*472, im = PUZ_IMG[i];
        if(im && im.complete && im.naturalWidth){ const h = 300, w = Math.min(430, h*im.naturalWidth/im.naturalHeight); x.drawImage(im, x0 + (430 - w)/2, 150, w, h); }
        else if(im) im.onload = museumPaint;
        x.textAlign = 'center'; x.fillStyle = '#FFC857'; x.font = `800 30px ${exFont}`; x.fillText(`හැදුවේ ${p.solved} දෙනයි`, x0 + 215, 490, 430);
        x.fillStyle = '#fff'; x.font = `600 24px ${exFont}`; x.fillText(`මුලින්ම: ${p.first.join(', ') || '–'}`, x0 + 215, 530, 430); });
      e.tex.needsUpdate = true; }
    if(e.id === 'facts'){ const f = d && d.facts;
      exPaint(e.tex, '📊', 'QUIZ FACTS', !f ? wait : [[`උත්තර ${f.answers}යි · ${f.pctRight}%ක් හරි`, .04, '#fff', 800],
        ...(f.hardest ? [[`😵 අමාරුම එක: හරියට කළේ ${f.hardest.pct}%යි`, .032, '#FFC857', 700], [f.hardest.q, .028, '#E9D5FF']] : []),
        ...(f.trap ? [[`🪤 "${f.trap.wrong}" කියලා ${f.trap.count} දෙනෙක් අහුවුණා`, .03, '#FF7A8A', 700]] : []),
        ...(f.fastest ? [[`🚀 වේගෙන්ම: ${f.fastest.name}, තත්පර ${f.fastest.secs}`, .03, '#39FF88', 700]] : [])], TAP); }
    if(e.id === 'me'){ const w = WR && WR.got() && WR.mine();   // only after BOSS's envelope was opened
      exPaint(e.tex, '🪪', 'ඔයාගේ කාමරේ', w && w.name ? [[`${w.title.icon} ${w.title.name}`, .05, '#FFC857', 900], [`${w.name} · #${w.rank} / ${w.players}`, .04, '#fff', 800],
        [`ලකුණු ${w.pts} · හරි ${w.right}/${w.answered}`, .034, '#39FF88', 700], ...(w.fastest ? [[`🚀 තත්පර ${w.fastest.secs}යි`, .032, '#fff']] : [])]
        : [['ඔයාගේ Party Wrapped එක BOSS ළඟ ✉️', .042, '#fff', 800], ['VIP 1 එකට ගිහින් BOSS ට කතා කරන්න. Envelope එක ඇරියාම මෙතනත් පේනවා.', .032, '#E9D5FF']], w && w.name ? 'Tap = slides + share 📤' : TAP); }
  }
  // VIP 1's TV: the flash questions
  if(tvT) exPaint(tvT, '⚡', 'FLASH ප්‍රශ්න 5', !d ? wait : d.flash.map(f=>[`${f.n}.  ${f.winners[0] ? '🥇 ' + f.winners[0] : 'කවුරුත් හරියට කළේ නෑ'}  ·  ${f.answered} දෙනෙක් ගැහුවා`, .036, f.winners[0] ? '#fff' : '#C9B7C4', 700]), TAP);
  // the sitting area's TV: the final leaderboard
  if(boardTV.tex) exPaint(boardTV.tex, '🏆', 'FINAL · IT BLAST 2026', !d ? wait : d.top.slice(0, 8).map(r=>[`${['🥇','🥈','🥉'][r.rank-1] || '#' + r.rank}  ${r.name}  ·  ${r.pts} pts`, .025, r.rank <= 3 ? '#FFC857' : '#fff', r.rank <= 3 ? 800 : 600]), 'Hall of Fame: dance floor එකේ 🏆');
  // the lobby poster: the guide
  if(POSTER.m) exPaint(POSTER.tex, '🎄', 'PARTY WRAPPED 2026', [['✉️ VIP 1 · BOSS: ඔයාගේ envelope එක', .042, '#FFC857', 800],
    ['⚡ VIP 1 · Flash ප්‍රශ්න', .04], ['🌟 VIP 2 · Golden notes', .04], ['🧩 VIP 3 · Puzzles', .04], ['📊 VIP 4 · Quiz facts', .04], ['🪪 VIP 5 · ඔයාගේ කාමරේ', .04],
    ['🏆 Dance floor · Hall of Fame', .04], ['📺 Sitting area · Final scores', .04]], 'IT Blast · 18 Dec 2026');
}
// a stand-up board: two legs, a gold frame, the painting on the front (facing -z when ry = PI)
function exBoard(id, x, z, ry){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const gold = mat(0xC79A3B, { metalness:.7, roughness:.35 }), dark = mat(0x14121A, { roughness:.5 });
  [-.85, .85].forEach(s=>box(.07, 1.0, .07, dark, s, .5, 0, g));
  box(1.98, 1.3, .07, gold, 0, 1.55, 0, g);
  const tex = canvasTex(1024, 640, ()=>{}), m = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.175), new THREE.MeshBasicMaterial({ map:tex, toneMapped:false }));
  m.position.set(0, 1.55, .04); g.add(m);
  const nrm = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  colliders.push({ x0:x - (Math.abs(nrm.z) > .5 ? 1 : .2), x1:x + (Math.abs(nrm.z) > .5 ? 1 : .2), z0:z - (Math.abs(nrm.z) > .5 ? .2 : 1), z1:z + (Math.abs(nrm.z) > .5 ? .2 : 1) });
  const e = { id, m, tex, at:new THREE.Vector3(x, 1.55, z), nrm }; EXH.list.push(e); return e;
}
const goldStatue = new THREE.MeshStandardMaterial({ color:0xE8B04A, metalness:.75, roughness:.32, emissive:0x5A3500, emissiveIntensity:.55 });
// a gold statue of a party person: their cartoon at once, their real model (High graphics) once the models are loaded (statueReal)
function statueOf(c){
  const b = makeBuddy(c.i, { ch:c.def }); buddies.splice(buddies.indexOf(b), 1); scene.remove(b.g);
  pose(b, { hip:[0, 0], knee:[0, 0], arm:[-2.6, .15], out:[.25, .1], elbow:[.3, .2] });   // cartoon: one fist up
  b.g.traverse(o=>{ if(o.isMesh){ o.material = goldStatue; o.castShadow = true; } });
  const e = { c, b }; EXH.st.push(e); statueReal(e); return b.g;
}
async function statueReal(e){
  if(e.real || !realKit || !REAL_MODELS.has(e.c.name)) return; e.real = true;
  const gl = await realKit.load(e.c.name); if(!gl) return;
  const m = gl.scene, g = e.b.g; prepReal(m); for(const ch of g.children) ch.visible = false; g.scale.set(1, 1, 1); g.add(m);
  const real = realMixer(m, realKit.clips, restHip(m) / realKit.bossHip); realPlay({ real }, 'idle', 0); real.mix.update(.7);
  m.traverse(o=>{ if(o.isMesh){ o.material = goldStatue; o.castShadow = true; } });
}
async function hallOfFame(){
  const d = EXH.data; if(!d || EXH.statues || !d.top.length) return; EXH.statues = true;
  const c = zb('dance').c, g = new THREE.Group(); g.position.set(c.x + .6, 0, c.z); scene.add(g);
  const marble = mat(0xEDE6DA, { roughness:.35 }), top3 = d.top.slice(0, 3);
  [[2, -1.6, .6], [1, 0, .95], [3, 1.6, .4]].forEach(([n, z, h])=>{
    const r = top3[n - 1]; if(!r) return;
    box(1.2, h, 1.4, marble, 0, h/2, z, g);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .34), new THREE.MeshBasicMaterial({ toneMapped:false, map:canvasTex(512, 160, (x, w, hh)=>{
      x.fillStyle = '#1B0A18'; x.fillRect(0, 0, w, hh); x.strokeStyle = '#FFC857'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, hh - 8); x.textAlign = 'center';
      x.fillStyle = '#FFC857'; x.font = `900 58px ${exFont}`; x.fillText(`${['','🥇','🥈','🥉'][n]} ${r.name}`, w/2, 76, w - 30); x.fillStyle = '#fff'; x.font = `700 38px ${exFont}`; x.fillText(`${r.pts} pts`, w/2, 128); }) }));
    f.position.set(-.601, Math.max(.2, h - .2), z); f.rotation.y = -Math.PI/2; g.add(f);
    const who = chars.find(ch=>nameLabel(ch.name) === r.name || ch.name === r.name);
    if(who){ const s = statueOf(who); s.position.set(0, h, z); s.rotation.y = Math.PI/2; g.add(s); if(!EXH.data.lines){ who.lines = [...MUSEUM_LINES.statue, ...MUSEUM_LINES.hint]; who.lineAt = 0; } }
    const wp = g.localToWorld(new THREE.Vector3(0, 0, z)); colliders.push({ x0:wp.x - .65, x1:wp.x + .65, z0:wp.z - .75, z1:wp.z + .75 });
  });
  EXH.list.push({ id:'fame', m:g, at:new THREE.Vector3(c.x + .6, 1.4, c.z), nrm:new THREE.Vector3(-1, 0, 0), group:true });
  buildNav(); museumStands();
}
// spots to stand and look at each exhibit (free floor only)
function museumStands(){
  EXH.stands = [];
  const free = (x, z) => !nav.solid[navIx(x) + navIz(z)*nav.nx];
  for(const e of EXH.list){ if(e.id === 'me') continue;
    const side = new THREE.Vector3(e.nrm.z, 0, -e.nrm.x);
    for(const [f, s] of [[1.5, -.7], [1.6, .6], [2.2, 0], [2.1, -1.2], [2.0, 1.2]]){
      const p = new THREE.Vector3(e.at.x + e.nrm.x*f + side.x*s, 0, e.at.z + e.nrm.z*f + side.z*s);
      if(free(p.x, p.z)) EXH.stands.push({ pos:p, yaw:faceYaw(p, e.at), ex:e.id }); }
  }
}
function museumTrip(c){
  const s = pickOne(EXH.stands.filter(s=>!chars.some(o=>o !== c && o.dest && o.dest.pos === s.pos))); if(!s) return null;
  return { pos:s.pos.clone().add(new THREE.Vector3(rnd(-.15, .15), 0, rnd(-.15, .15))), yaw:s.yaw, act:'look', dur:rnd(10, 22), where:'museum' };
}
function museum(){
  if(!MUS) return;
  const v = id => zb(id);
  // VIP 2-5: a board by the front wall, facing into the room (VIP 2's door is in the middle of its front wall: the board goes right of it)
  for(const [id, room, dx] of [['gold', 'vip2', 1.95], ['puzzle', 'vip3', .9], ['facts', 'vip4', .9], ['me', 'vip5', .6]]){ const z = v(room); exBoard(id, z.c.x + dx, z.c.z + z.sz/2 - .5, Math.PI); }
  { const z = v('vip1'); EXH.list.push({ id:'flash', m:null, at:new THREE.Vector3(z.c.x + .4, 1.55, z.c.z - z.sz/2 + .5), nrm:new THREE.Vector3(0, 0, 1) }); }
  if(boardTV.g) EXH.list.push({ id:'top', m:boardTV.g, at:boardTV.g.position.clone(), nrm:new THREE.Vector3(1, 0, 0), group:true });
  if(TAB.m) TAB.m.parent.parent.visible = false;   // BOSS's tablet (the cheaters) stays a secret
  buildNav(); museumStands();
  // everybody is a visitor now (T-Aunty still brings tea: the museum café)
  for(const c of chars){
    if(c.def.does === 'tea') continue;
    if(c.name === 'BOSS'){   // BOSS stands inside VIP 1's door with the envelopes (openTalk), a small ✉️ over his head
      const z = zb('vip1'), pos = new THREE.Vector3(z.c.x + 1.3, 0, z.c.z + z.sz/2 - 1.3);
      c.home = { pos, yaw:faceYaw(pos, new THREE.Vector3(z.c.x, 0, z.c.z + z.sz/2 + 1)), sit:false, desk:false, lie:false, y:0, act:'look' }; c.at = c.home;
      c.b.g.position.copy(pos); c.b.g.rotation.y = c.home.yaw; c.state = 'home'; c.nextTrip = Infinity; c.goes = null; c.sitK = 0;
      const d = document.createElement('div'); d.className = 'zlabel env-tag'; d.textContent = '✉️'; const o = new CSS2DObject(d); o.position.set(0, 2.25, 0); c.b.g.add(o);
      continue; }
    const s = EXH.stands[c.i % Math.max(1, EXH.stands.length)];
    c.lines = (MUSEUM_LINES.noPin || []).includes(c.name) ? MUSEUM_LINES.forgot : MUSEUM_LINES.hint; c.lineAt = 0; c.museum = true; c.goes = null;   // a hint until their own lines come (ownLines)
    c.lieK = c.sitK = 0; c.b.g.rotation.x = 0; c.mic && (c.mic.visible = false);
    const seat = c.def.stay && c.home.sit && c.def.home === 'sitting';   // the sitting-area regulars rest on the sofas between exhibits
    if(!seat){ c.home = { pos:s ? s.pos.clone().add(new THREE.Vector3(rnd(-.3, .3), 0, rnd(-.3, .3))) : c.home.pos, yaw:s ? s.yaw : c.home.yaw, sit:false, desk:false, lie:false, y:0, act:'look' }; c.at = c.home;
      c.b.g.position.copy(c.home.pos); c.b.g.rotation.y = c.home.yaw; c.state = 'home'; }
    c.nextTrip = rnd(4, 30);
  }
  museumPaint();
  WR && WR.museum().then(d=>{ EXH.data = d; EXH.off = !d; museumPaint(); hallOfFame(); ownLines(d); });
  WR && WR.onChange(()=>{ EXH.data = WR.data(); museumPaint(); hallOfFame(); });
}
// their own lines (api/_wrap.js linesOf: title, flash, golden notes, fastest answer, X2…): said one by one in turn, so a second talk
// says something new; the top 3 have a statue line in them. No data (didn't play) = the generic visitor lines.
function ownLines(d){
  if(!d || !d.lines) return;
  for(const c of chars){ if(!c.museum) continue; const L = d.lines[nameLabel(c.name)]; if(!L || !L.length) continue;
    c.lines = L; c.lineAt = 0; }   // the top 3 have their statue line in it already
}
// tap / click: which exhibit (or the ticket machine) is under the ray, near enough
function exhibitHit(){
  if(!MUS || mode !== 'walk') return null;
  for(const e of EXH.list){ const o = e.m || (e.id === 'flash' && tvMesh()); if(!o) continue; const h = ray.intersectObject(o, true)[0]; if(h && h.distance < 8) return e.id; }
  if(POSTER.m){ const p = ray.intersectObject(POSTER.m, false)[0]; if(p && p.distance < 7) return 'guide'; }
  return null;
}
let _tvMesh = null;
const tvMesh = () => _tvMesh ||= (()=>{ let m = null; scene.traverse(o=>{ if(!m && o.isMesh && o.material && o.material.map === tvT) m = o; }); return m; })();

buildColliders();
afterParty();
museum();
if(Quiz) Quiz.ready.then(buildQuizMarkers);   // questions come from the API (or api/_quiz.js offline)
player.pos.copy(START);
setQuality(quality);
setMode('map'); snapOverview();

/* ---- animate ---- */
const clock = new THREE.Clock();
let mapVisible = true, frameN = 0;
new IntersectionObserver(([e])=>{ mapVisible = window.mapOnScreen = e.isIntersecting; }).observe(mapFrame);
// DJ music: walking on (or up to) the dance floor / DJ booth fades in the DJ set (page script: Music.setDJ)
const DJ_AREA = (()=>{ const a = PLAN.find(p=>p.id==='dance'), d = PLAN.find(p=>p.id==='dj');
  return { x0:Math.min(a.x,d.x), x1:Math.max(a.x+a.w,d.x+d.w), y0:Math.min(a.y,d.y), y1:Math.max(a.y+a.h,d.y+d.h) }; })();
function djFeed(){
  if(!window.Music || AFTERP || MUS) return;   // the morning after: the DJ is asleep too; the museum: no DJ
  let lv = 0;
  if(mapVisible && mode === 'walk' && startEl.classList.contains('hide')){
    const px = player.pos.x/K + PW/2, py = player.pos.z/K + PH/2;
    const dx = Math.max(DJ_AREA.x0 - px, 0, px - DJ_AREA.x1), dy = Math.max(DJ_AREA.y0 - py, 0, py - DJ_AREA.y1);
    const m = Math.hypot(dx, dy) * K;                     // metres from the dance floor (0 = on it)
    lv = Math.max(0, 1 - m/7); lv *= lv;                   // full on the floor, gone ~7 m away
  }
  window.Music.setDJ(lv);
}
function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .1);       // no big jumps after scrolling away or switching tabs
  if(!mapVisible){ if(frameN % 30 === 0) djFeed(); frameN++; return; }
  frameN++;
  if(frameN % 3 === 0){ djFeed(); if(entered){ placeSounds(clock.elapsedTime); boardUpdate(clock.elapsedTime); } }
  if(!entered && frameN % 3) return;               // behind the start card: ~20 fps is plenty
  const t = clock.elapsedTime;
  const beat = (Math.sin(t*8)+1)/2;
  speakers.forEach(s=>{ s.scale.setScalar(1+beat*.25); s.material.emissiveIntensity=.6+beat*2; });
  beams.forEach((b,i)=>{ b.rotation.z=Math.sin(t*1.2+i)*.6; b.rotation.x=Math.cos(t*.9+i)*.4; });
  decks.forEach(d=>d.rotation.y+=dt*4);
  const dp = DECK_LIGHTS[deckLight], hue = (v, o) => dp ? dp[Math.floor(v*4 + o*2) % 2] : (v + o)%1;   // the DJ console's light colours
  const dropK = deckDropAt >= 0 && t > deckDropAt && t < deckDropAt + 4 ? (1 - (t - deckDropAt)/4) * (.5 + .5*Math.cos((t - deckDropAt)*Math.PI*2*124/60)) : 0;   // after a bass drop: everything pulses on the beat (2 a second, no strobe)
  if(djFront) djFront.material.emissive.setHSL(hue(t*.1, 0),.9,.5 + dropK*.4);
  if(djLed) djLed.material.color.setHSL(hue(t*.1, .5), 1, .62 + beat*.12 + dropK*.25);
  djLight.color.setHSL(hue(t*.15, 0),1,.6); djLight.intensity = 30 + dropK*90;
  // dance floor: calm pulsing glow, a quarter of the tiles change colour twice a second
  tileMats.forEach((m,i)=>{ m.emissiveIntensity = .18 + .32*(.5+.5*Math.sin(t*2.2+i*1.3)) + dropK*1.2; });
  if(Math.floor(t*2)!==animate._lt){ animate._lt=Math.floor(t*2); tiles.forEach(tl=>{ if(Math.random()<.25) tl.material = rand(tileMats); }); }
  bulbs.forEach((b,i)=>b.material.emissiveIntensity = 1.5+Math.sin(t*3+i)*1.5);
  star.rotation.y += dt;
  spinners.forEach(b=>b.rotation.y += dt*.8);
  chevrons.forEach(o=>{ const f=(o.off + t*.12)%1; o.c.position.x=o.a.x+(o.b.x-o.a.x)*f; o.c.position.z=o.a.z+(o.b.z-o.a.z)*f; o.c.material.opacity = Math.sin(f*Math.PI); });
  snowMat.uniforms.t.value = t;
  clubUpdate(t);
  buddiesUpdate(t, dt);
  charsUpdate(t, dt);
  talkUpdate(t, dt); doorUpdate(dt);
  realUpdate(t, dt); extrasRealUpdate(t, dt); youUpdate(t, dt); podiumUpdate(dt);
  quizMarkers.forEach(m=>{ if(m.gold){ if(m.g.visible) m.top.emissiveIntensity = .9 + .7*Math.abs(Math.sin(t*3)); } else if(m.g.visible) m.top.emissiveIntensity = .45 + .9*Math.pow(Math.max(0, Math.sin(t*1.6 + m.phase)), 12); });   // now and then a card glints
  if(mode==='walk') walkUpdate(dt); else if(mode==='intro') introUpdate(dt); else mapUpdate(dt);
  if(frameN % (mode==='intro' ? 2 : 5) === 0){ updateLabels(); charLabels(); }
  // first seconds after entering: drop to Low graphics if this device can't keep up
  // (not while the people's models are downloading and unpacking: that slows every device for a while)
  if(fpsWatch && (realState === 'loading' || intro)){ fpsWatch.t = -1; fpsWatch.n = 0; }   // judge the speed only once things are calm
  if(fpsWatch && !manualQuality){ fpsWatch.t += dt; if(fpsWatch.t > 0) fpsWatch.n++;
    if(fpsWatch.t > 4){ const fps = fpsWatch.n/fpsWatch.t; fpsWatch = null;
      if(fps < (isTouch ? 24 : 40) && quality==='high'){ setQuality('low'); toast('Switched to Low graphics for a smoother party 🎄'); } } }   // phones: a lower bar, they run fine at 30
  screenFrame(dt);
  renderer.render(scene,camera);
  labelRenderer.render(scene,camera);
}
animate();
window.mapReady = true;   // tells the page script the 3D map started fine
