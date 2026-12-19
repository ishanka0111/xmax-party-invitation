/* Sound effects of the 3D map, made live with Web Audio (no sound files), and the player for the characters' voices.
   Effects are silent when the guest has the music switched off (the 🎵 button); voices always play. */
let ctx = null, bus = null, noiseBuf = null;

// browsers only allow sound after a click: call this in one
export function sfxReady(){
  try {
    if(!ctx){
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      bus = ctx.createGain(); bus.gain.value = .7; bus.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
    }
    if(ctx.state === 'suspended') ctx.resume();
  } catch(e){}
}

// volume curve: up to v in `up` seconds, then down to nothing at `len`
function env(v, t, up, len, to = bus){
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + up); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(to); return g;
}
// a tone sliding from f0 to f1
function tone(t, f0, f1, len, v, type = 'sine', up = .006){
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if(f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
  o.connect(env(v, t, up, len)); o.start(t); o.stop(t + len + .03); return o;
}
// filtered noise sliding from f0 to f1 (wind, water, paper, steps)
function hiss(t, f0, f1, len, v, up = .01, type = 'bandpass', q = .9){
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = noiseBuf; n.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  n.connect(f); f.connect(env(v, t, up, len)); n.start(t, Math.random()); n.stop(t + len + .03);
}
const sparkle = (t, v = .13) => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(t + i*.085, f, f, .8, v, 'triangle'));
const rnd = (a, b) => a + Math.random()*(b - a);

const SOUNDS = {
  // fly-through: the wind on the way down, sleigh bells at the tree, then the title (.5 s before the camera is in the letters)
  wind(t){ hiss(t, 300, 1500, 2.2, .55, 1.5); },
  bells(t){ for(let i = 0; i < 6; i++){ const at = t + i*.13, v = .07*(1 - i*.1); [2490, 3320, 4180, 5270].forEach(f => tone(at, f*rnd(.99, 1.01), f, .22, v, 'triangle', .003)); } },
  title(t){ const hit = t + .5; hiss(t, 250, 3200, .92, .9, .5); tone(hit, 120, 42, .5, .7); sparkle(hit + .15); },
  // walking and talking
  step(t, k){ hiss(t, 420*rnd(.85, 1.15), 160, .09, .34*k, .004, 'lowpass'); tone(t, 95*rnd(.9, 1.1), 55, .08, .22*k); },
  // the morning after: someone being sick (cartoon gurgle, then a splash) and a sleepy groan
  puke(t, k){ const o = tone(t, 150, 78, .75, .34*k, 'sawtooth', .12), l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 17; d.gain.value = 38; l.connect(d); d.connect(o.frequency); l.start(t); l.stop(t + .8);
    hiss(t + .1, 500, 900, .7, .3*k, .15); hiss(t + .75, 1400, 380, .6, .4*k, .02); },
  groan(t, k){ tone(t, 128, 92, .9, .2*k, 'triangle', .2); tone(t + .05, 190, 140, .8, .08*k, 'triangle', .2); },
  pop(t){ tone(t, 320, 920, .09, .4); },
  scan(t){ hiss(t, 900, 2600, .8, .1, .3); [0, .28, .56].forEach(d => tone(t + d, 1480, 1480, .07, .12, 'square', .004)); tone(t + .95, 1760, 1760, .12, .2, 'triangle'); tone(t + 1.08, 2349, 2349, .4, .22, 'triangle'); hiss(t + 1.5, 500, 180, .7, .25, .15); },   // the fingerprint machine says yes, the door opens
  drum(t){ for(let i = 0; i < 44; i++) hiss(t + i*.05, 260, 140, .06, .1 + i*.006, .002, 'lowpass'); hiss(t + 2.25, 3000, 7000, 1.4, .45, .004, 'highpass'); tone(t + 2.25, 110, 40, .6, .7); },   // the podium: a drum roll + a crash
  fanfare(t){ [523, 659, 784].forEach((f, i) => tone(t + i*.16, f, f, .18, .22, 'triangle')); [523, 659, 784, 1047].forEach(f => tone(t + .5, f, f, 1.6, .14, 'triangle')); sparkle(t + .6, .08); },
  ding(t){ tone(t, 1175, 1175, .9, .2, 'sine', .005); tone(t + .3, 932, 932, 1.2, .18, 'sine', .005); },   // the lift arrives (your double leaves)
  // the quiz
  paper(t){ [0, .07, .16].forEach(d => hiss(t + d, rnd(2500, 4500), rnd(4500, 7000), .1, .3, .02, 'highpass', .5)); },
  right(t){ tone(t, 988, 988, .25, .28, 'triangle'); tone(t + .12, 1319, 1319, .7, .3, 'triangle'); sparkle(t + .3, .06); },
  wrong(t){ tone(t, 160, 150, .22, .16, 'square'); tone(t + .26, 120, 105, .42, .16, 'square'); },
  // places
  clink(t, k){ const f = rnd(2300, 3100); [1, 1.52, 2.31].forEach((m, i) => tone(t, f*m, f*m, .55 - i*.12, (.11 - i*.03)*k, 'sine', .002)); },
  water(t, k){ hiss(t, 1600, 1900, 2.4, .13*k, .4, 'bandpass', .5); for(let i = 0; i < 5; i++){ const at = t + rnd(.2, 2), f = rnd(500, 1100); tone(at, f, f*1.6, .07, .05*k); } },
  flush(t){ hiss(t, 900, 2200, .7, .5, .2); hiss(t + .45, 2200, 220, 2, .55, .25); [2.1, 2.3, 2.45].forEach(d => tone(t + d, 190, 90, .14, .25)); },
  snore(t, k){   // in: a low rattle; out: a soft whistle
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(88, t + 1); f.type = 'lowpass'; f.frequency.value = 520;
    am.gain.value = .5; lfo.frequency.value = 24; depth.gain.value = .5; lfo.connect(depth); depth.connect(am.gain);
    o.connect(f); f.connect(am); am.connect(env(.5*k, t, .7, 1.15)); o.start(t); lfo.start(t); o.stop(t + 1.2); lfo.stop(t + 1.2);
    hiss(t + 1.5, 900, 500, 1.1, .12*k, .3); tone(t + 1.5, 1150, 720, 1, .03*k, 'sine', .25); },
  feedback(t){   // the mic says no: eeeeek
    const o = tone(t, 1900, 2750, .85, .13, 'sine', .25), l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 11; d.gain.value = 45;
    l.connect(d); d.connect(o.frequency); l.start(t); l.stop(t + .9); hiss(t, 90, 60, .12, .5, .005, 'lowpass'); }
};
// k = how loud (0-1, for things further away)
export function sfx(name, k = 1){
  if(!ctx || ctx.state !== 'running' || k <= 0 || !(window.Music && window.Music.isOn())) return;
  SOUNDS[name](ctx.currentTime + .01, k);
}

/* A voice recording. All come out about equally loud (a whisper is turned up), so the music doesn't cover them. */
let voice = null, voiceNo = 0, voiceEnd = 0;
export const voiceBusy = () => performance.now() < voiceEnd;   // a recording is loading or still playing (the talk box waits for it)
export function stopVoice(){ voiceNo++; voiceEnd = 0; if(voice){ try { voice.stop(); } catch(e){} voice = null; } }
export async function playVoice(url, k = 1){   // k = softer (the river painting)
  stopVoice(); if(!ctx) return; const no = voiceNo; voiceEnd = performance.now() + 4000;   // loading: wait 4 s at most
  try {
    const data = await (await fetch(url)).arrayBuffer(), buf = await new Promise((ok, no) => ctx.decodeAudioData(data, ok, no));
    if(no !== voiceNo) return;   // they already say something else
    const d = buf.getChannelData(0); let sum = 0, n = 0; for(let i = 0; i < d.length; i += 4) if(Math.abs(d[i]) > .004){ sum += d[i]*d[i]; n++; }
    const g = ctx.createGain(), c = ctx.createDynamicsCompressor(); g.gain.value = k * Math.min(7, .2 / Math.max(.01, Math.sqrt(sum / Math.max(1, n))));
    voice = ctx.createBufferSource(); voice.buffer = buf; voice.connect(g); g.connect(c); c.connect(ctx.destination); voice.start(); voiceEnd = performance.now() + buf.duration*1000;
  } catch(e){ if(no === voiceNo) voiceEnd = 0; }
}
