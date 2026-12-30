// Sonido y música generados en el momento, sin archivos.
let ac, master, music, noise, on = true, song = null, step = 0, next = 0, heat = 0;
export function unlock() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .8;
    master.connect(g).connect(ac.destination); music = ac.createGain(); music.gain.value = .5; music.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 60);
  }
  if (on) ac.resume();
}
export function setOn(v) { on = v; if (ac) v ? ac.resume() : ac.suspend(); }
export function hold(v) { if (ac && on) v ? ac.suspend() : ac.resume(); }
export function setSong(m, h) { heat = h; if (song !== m) { song = m; step = 0; } }
function tone(t, f0, f1, d, type, v, out = master, cut) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.012, d / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  let n = o; if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n = o.connect(f); }
  n.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
}
function hiss(t, d, v, f0, f1, type = 'lowpass', out = master) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + d);
}
const hz = n => 220 * 2 ** (n / 12);
function tick() {
  if (!song || ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + .05;
  const [root, ch, bpm] = song, dt = 15 / bpm;
  while (next < ac.currentTime + .2) {
    const c = ch[(step >> 5) % 4], s = step % 16;
    if (step % 32 === 0) c.forEach(n => tone(next, hz(root + n), hz(root + n), dt * 31, 'sawtooth', .045, music, 700 + heat * 500));
    if (heat) {
      if (s % 2 === 0) tone(next, hz(root + c[0] - 24), hz(root + c[0] - 24), dt * 1.8, 'sawtooth', .16, music, 380 + heat * 180);
      if (s % 4 === 0) { tone(next, 130, 42, .16, 'sine', .5, music); }
      if (s % 8 === 4) hiss(next, .14, .2, 5000, 1400, 'bandpass', music);
      if (heat > 1 || s % 2) hiss(next, .04, .06, 9000, 8000, 'highpass', music);
    }
    if (heat || s % 4 === 0) tone(next, hz(root + 12 + c[[0, 2, 1, 3, 2, 1, 3, 2][(step + (step >> 4)) % 8]]), hz(root + 12 + c[[0, 2, 1, 3, 2, 1, 3, 2][(step + (step >> 4)) % 8]]), heat ? .2 : .9, 'triangle', .09, music);
    step++; next += dt;
  }
}
const last = {};
export function sfx(k) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
  if (t - (last[k] || 0) < .045) return; last[k] = t;
  ({
    shot: () => tone(t, 1500, 520, .07, 'triangle', .045), hit: () => tone(t, 700, 300, .05, 'square', .03),
    boom: () => { hiss(t, .5, .4, 1800, 90); tone(t, 150, 35, .4, 'sine', .4); },
    big: () => { hiss(t, 1.8, .7, 2600, 50); tone(t, 110, 24, 1.5, 'sine', .7); },
    hurt: () => { tone(t, 260, 70, .3, 'sawtooth', .22, master, 900); hiss(t, .2, .3, 900, 200); },
    dodge: () => hiss(t, .35, .35, 600, 4500, 'bandpass'), spark: () => tone(t, 1050, 1580, .12, 'sine', .08),
    ring: () => [0, 7, 12].forEach((n, i) => tone(t + i * .06, hz(24 + n), hz(24 + n), .3, 'sine', .12)),
    bolt: () => { hiss(t, 1.1, .8, 7000, 80); tone(t, 1800, 45, .5, 'sawtooth', .22); },
    full: () => [0, 5, 12].forEach((n, i) => tone(t + i * .08, hz(12 + n), hz(12 + n), .25, 'triangle', .16)), ui: () => tone(t, 620, 820, .08, 'triangle', .1),
  })[k]();
}
