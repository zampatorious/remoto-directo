import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WHO, CH, UPS } from './story.js';
import * as W from './world.js';
import { unlock, setOn, hold, setSong, sfx } from './audio.js';
const { rnd, pick, U } = W, $ = i => document.getElementById(i), V = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- Escena ----------
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, .1, 1200); scene.fog = new THREE.Fog('#fff', 130, 520);
const sky = W.makeSky(), sea = W.makeSea(), hero = W.makeHero(), H = hero.userData; scene.add(sky, sea, hero, H.scarf);
const sun = new THREE.DirectionalLight('#fff', 3), fill = new THREE.DirectionalLight('#eaf6ff', 1.5), hemi = new THREE.HemisphereLight('#fff', '#888', 1); fill.position.set(-4, 7, 12); scene.add(sun, fill, hemi);
const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .6, .5, 1.45);
comp.addPass(new RenderPass(scene, cam)); comp.addPass(bloom); comp.addPass(new OutputPass());
let pr = Math.min(devicePixelRatio || 1, 1.6), portrait = false, BX = 13;
function size() {
  const w = innerWidth, h = innerHeight; R.setPixelRatio(pr); R.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); bloom.setSize(w * pr / 2, h * pr / 2);
  cam.aspect = w / h; portrait = w < h; cam.fov = portrait ? 72 : 55; cam.updateProjectionMatrix(); BX = clamp(9.5 * cam.aspect * (portrait ? 1.35 : 1), 5, 15);
}
addEventListener('resize', size); size();

const pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene(), envSky = new THREE.Mesh(sky.geometry, sky.material); envS.add(envSky); let env, scen, theme = -1;
function setTheme(n) {
  if (theme === n) return; theme = n; const c = CH[n], s = c.sky, k = sky.material.uniforms, q = sea.material.uniforms;
  k.zenith.value.set(s.zenith); k.horizon.value.set(s.horizon); k.sunC.value.set(s.sun); k.cloud.value.set(s.cloud); k.shade.value.set(s.shade); k.sun.value.set(...s.dir).normalize(); k.cover.value = s.cover; k.aurora.value = s.aurora; k.stars.value = s.stars;
  q.hi.value.set(c.sea.hi); q.lo.value.set(c.sea.lo); q.horizon.value.set(s.horizon); q.sunC.value.set(s.sun); q.sun.value.copy(k.sun.value); q.amp.value = c.sea.amp; q.scale.value = c.sea.scale; q.glint.value = c.sea.glint; sea.position.y = c.sea.y;
  scene.fog.color.set(s.horizon); sun.color.set(c.light[0]); sun.intensity = c.light[1]; sun.position.copy(k.sun.value).multiplyScalar(50).add(new V(10, 22, 0)); hemi.color.set(c.light[2]); hemi.groundColor.set(c.light[3]); hemi.intensity = c.light[4];
  env?.dispose(); env = pm.fromScene(envS, 0, .1, 1000); scene.environment = env.texture; scene.environmentIntensity = .7;
  if (scen) { scene.remove(scen); scen.userData.free() } scen = W.makeScenery(c.scen); scene.add(scen); rain.visible = !!c.rain;
}

// ---------- Partículas, balas, rayos ----------
const PN = 1400, pg = new THREE.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN), pv = new Float32Array(PN * 3), pl = new Float32Array(PN), pm0 = new Float32Array(PN), pz = new Float32Array(PN); let pi = 0;
pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pg.setAttribute('s', new THREE.BufferAttribute(ps, 1));
const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 400 } }, vertexShader: 'attribute vec3 color;attribute float s;uniform float k;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=s*k/max(-p.z,.5);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(1.-d,0.);gl_FragColor=vec4(c*a*a,1.);}' })); pts.frustumCulled = false; scene.add(pts);
const tc = new THREE.Color();
function part(x, y, z, vx, vy, vz, c, s, l) { const i = pi++ % PN; pp.set([x, y, z], i * 3); pv.set([vx, vy, vz], i * 3); tc.set(c).multiplyScalar(2); tc.toArray(pc, i * 3); pz[i] = s; pl[i] = pm0[i] = l }
function burst(p, n, sp, cs, s = .7, l = .7) { for (let i = 0; i < n; i++) { const a = rnd(6.28), b = Math.acos(rnd(-1, 1)), q = sp * rnd(.2, 1); part(p.x, p.y, p.z, Math.sin(b) * Math.cos(a) * q, Math.sin(b) * Math.sin(a) * q, Math.cos(b) * q + 8, pick(cs), s * rnd(.5, 1.5), l * rnd(.5, 1.2)) } }
const rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), W.addGlow('#fff', 1)); m.visible = false; m.material.side = THREE.DoubleSide; scene.add(m); return { m, l: 0 } }); let ri = 0;
function wave(p, r, c) { const o = rings[ri++ % 10]; o.m.position.copy(p); o.m.material.color.set(c).multiplyScalar(2); o.r = r; o.l = 1; o.m.visible = true }
function boom(p, big) { burst(p, big ? 130 : 26, big ? 42 : 17, ['#ffb14a', '#ff6b4a', '#ffe9b8', '#ff3d8b'], big ? 2.6 : 1.5, big ? 1.5 : .7); wave(p, big ? 26 : 6, '#ffcf8a'); sfx(big ? 'big' : 'boom'); shake = Math.max(shake, big ? 1.4 : .16) }

const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), ONE = new V(1, 1, 1), Z = new V(0, 0, 1), tv = new V(), tv2 = new V();
function pool(n, geo, mat) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return { m, a: [], n } }
const shots = pool(90, new THREE.CapsuleGeometry(.07, 2, 3, 8).rotateX(Math.PI / 2), W.glow('#9dffe2', 2.6)), foe = pool(260, new THREE.IcosahedronGeometry(.42, 2), W.glow('#ff4a8d', 2.6)), foeH = pool(260, new THREE.IcosahedronGeometry(.7, 1), W.addGlow('#ff2a6d', .9, .4)), bolts = pool(260, new THREE.BoxGeometry(1, 1, 1), W.glow('#c8fff0', 4)), sparks = pool(60, new THREE.OctahedronGeometry(.34), W.glow('#ffe08a', 2.4)), meds = pool(8, new THREE.TorusKnotGeometry(.4, .13, 48, 8), W.glow('#7dffd8', 2.2));
function draw(p, fn) { p.m.count = Math.min(p.a.length, p.n); for (let i = 0; i < p.m.count; i++) { fn(p.a[i]); p.m.setMatrixAt(i, mtx) } p.m.instanceMatrix.needsUpdate = true }
const aimM = o => mtx.compose(o.p, quat.setFromUnitVectors(Z, tv.copy(o.v).normalize()), ONE);
function bolt(a, b, w = .16, l = .28) {
  const n = 9; let q = a.clone(); const L = a.distanceTo(b); for (let i = 1; i <= n; i++) {
    const e = a.clone().lerp(b, i / n); if (i < n) e.add(new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(L * .06));
    if (bolts.a.length < 260) bolts.a.push({ p: q.clone().lerp(e, .5), v: e.clone().sub(q), w: w * rnd(.6, 1.3), l, m: l }); q = e
  }
}
const RN = 500, rg = new THREE.BufferGeometry(), rp = new Float32Array(RN * 6); for (let i = 0; i < RN; i++) { const x = rnd(-34, 34), y = rnd(-22, 26), z = rnd(-60, 12); rp.set([x, y, z, x + .1, y + 1.3, z - 2.2], i * 6) } rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#a8dcea', transparent: true, opacity: .32, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);

// ---------- Estado ----------
let S = { ch: 0, open: 0, ups: [], best: 0 }; try { S = { ...S, ...JSON.parse(localStorage.getItem('vencejo') || '{}') } } catch { }
const save = () => { try { localStorage.setItem('vencejo', JSON.stringify(S)) } catch { } };
let mode = 'title', paused = false, T = 0, lt = 0, shake = 0, slow = 0, snd = true;
const me = { p: new V(0, 0, 0), t: new V(0, 0, 0), v: new V(), hp: 100, max: 100, ch: 0, inv: 0, dg: 0, cd: 0, side: 1, fire: 0, score: 0, combo: 0, ct: 0 };
let foes = [], gates = [], waves = [], wi = 0, ri2 = 0, boss = null, startScore = 0, bossPhase = false, dying = 0, lastFull = false;
const has = u => S.ups.includes(u);
function clearAll() { foes.forEach(e => scene.remove(e.g)); gates.forEach(e => scene.remove(e.g)); if (boss) { scene.remove(boss.g); boss.g.traverse(m => m.geometry?.dispose()) } foes = []; gates = []; boss = null; for (const p of [shots, foe, bolts, sparks, meds]) p.a.length = 0; $('boss').hidden = true; $('radio').hidden = true }

function script(n) { // oleadas del capítulo: [segundo, tipo, forma, cantidad]
  const L = CH[n].len, w = []; let t = 4, i = 0; const f = ['v', 'fila', 'circulo', 'olas'];
  while (t < L - 5) {
    const k = i % 6; if (k === 0) w.push([t, 'anillos']); else if (k === 3) w.push([t, 'farol', 'fila', 2 + (n > 0) + (n > 1 && i > 6)]); else if (k === 5) w.push([t, 'lanza', 'olas', 3 + n + (i > 8)]); else w.push([t, 'zangano', f[(i + n) % 4], 4 + n + (i > 8)]);
    if (n && k === 2) w.push([t + 2, 'lanza', 'olas', 2 + n]); t += 5.4 - n * .45; i++
  } w.push([L * .5, 'nacar'], [L - 4, 'nacar']); return w.sort((a, b) => a[0] - b[0]);
}
const HP = { zangano: 3, farol: 10, lanza: 2 }, RAD = { zangano: 2.2, farol: 3.1, lanza: 1.8 }, PTS = { zangano: 100, farol: 250, lanza: 150 };
function spawn([, k, form, n]) {
  if (k === 'nacar') { meds.a.push({ p: new V(rnd(-6, 6), rnd(-3, 5), -130) }); return }
  if (k === 'anillos') { const a = rnd(6.28); for (let i = 0; i < 4; i++) { const g = W.makeRing(); g.position.set(Math.cos(a + i * .6) * BX * .55, 1 + Math.sin(a + i * .6) * 4, -170 - i * 24); scene.add(g); gates.push({ g }) } return }
  for (let i = 0; i < n; i++) {
    const g = W.makeEnemy(k), u = n > 1 ? i / (n - 1) * 2 - 1 : 0; let x = u * BX * .8, y = 2, d = 0;
    if (form === 'v') { y = 5 - Math.abs(u) * 6; d = Math.abs(u) * 14 } if (form === 'circulo') { x = Math.cos(i / n * 6.28) * 6; y = 1 + Math.sin(i / n * 6.28) * 5 } if (form === 'olas') { x = rnd(-.9, .9) * BX; y = rnd(-5, 7); d = i * 16 } if (form === 'fila') y = rnd(-2, 6);
    g.position.set(x, y, -190 - d); scene.add(g); foes.push({ g, k, hp: HP[k] * (1 + S.ch * .35), r: RAD[k], x, y, t: rnd(6), f: rnd(1, 2.4), hold: k === 'farol' ? rnd(-46, -34) : k === 'zangano' ? rnd(-58, -40) : 99, stay: 0 })
  }
}
function shoot(from, to, sp, spread = 0) { if (foe.a.length >= 255) return; const v = tv2.copy(to).sub(from).normalize().multiplyScalar(sp); if (spread) v.x += rnd(-spread, spread), v.y += rnd(-spread, spread); foe.a.push({ p: from.clone(), v: v.clone() }) }

function radio(w, t) { $('rp').innerHTML = WHO[w].pic; $('rt').textContent = t; $('radio').hidden = false; radio.t = 5.2 }
function card(a, b, s = 2.6) { $('ch').textContent = a; $('cp').textContent = b; $('card').className = 'on'; card.t = s }
let lines = [], li = 0, done = null, typed = 0;
function talk(l, cb) { mode = 'cut'; lines = l; li = 0; done = cb; $('hud').hidden = true; $('say').hidden = false; line() }
function line() { const [w] = lines[li]; $('sp').innerHTML = WHO[w].pic; $('sn').textContent = WHO[w].name; $('st').textContent = ''; typed = 0 }
function advance() { const s = lines[li][1]; if (typed < s.length) { typed = s.length; $('st').textContent = s; return } sfx('ui'); if (++li < lines.length) line(); else endTalk() }
function endTalk() { $('say').hidden = true; const d = done; done = null; d?.() }
$('say').addEventListener('click', e => { if (e.target.id === 'skip') endTalk(); else advance() });

function show(id) { for (const i of ['title', 'up', 'menu', 'say']) $(i).hidden = i !== id }
function chapter(n) { S.ch = n; S.open = Math.max(S.open, n); save(); clearAll(); setTheme(n); reset(); show(''); setSong(CH[n].music, 0); talk(CH[n].intro, () => play(false)) }
function reset() { me.max = has('hp') ? 150 : 100; me.hp = me.max; me.ch = 0; me.combo = 0; me.inv = 1.5; me.dg = me.cd = 0; dying = 0; slow = 0; me.p.set(0, 0, 0); me.t.set(0, 0, 0); me.v.set(0, 0, 0); H.body.visible = H.scarf.visible = true }
function play(atBoss) {
  clearAll(); reset(); show(''); mode = 'play'; paused = false; lt = 0; wi = ri2 = 0; bossPhase = false; waves = script(S.ch); $('hud').hidden = false; const c = CH[S.ch]; setSong(c.music, 1); startScore = atBoss ? me.score : (S.ch ? me.score : 0); me.score = startScore;
  if (atBoss) { lt = c.len; wi = waves.length; ri2 = 99; me.ch = 60 } else card(c.name, c.sub)
}
function startBoss() {
  bossPhase = true; const b = W.makeBoss(S.ch), c = CH[S.ch]; boss = b; scene.add(b.g); b.g.position.set(0, 3, -330); b.t = 0; b.f = 2.5; b.f2 = 5; b.n = 0; b.out = 0; b.reached = false;
  const nh = [50, 72, 90][S.ch]; b.list = b.nodes.map(g => ({ g, boss: true, hp: nh, r: 2.6, w: new V() })); b.coreE = { g: b.core, boss: true, core: true, hp: [320, 520, 760][S.ch], r: S.ch === 2 ? 5 : 3.4, w: new V() }; b.max = nh * b.list.length + b.coreE.hp;
  $('bn').textContent = c.boss; $('boss').hidden = false; card(c.boss, 'Rompe los sellos y ataca al ojo'); radio('T', c.bossTalk); setSong(c.music, 2); S.boss = S.ch; save()
}
function win() {
  const n = S.ch; S.best = Math.max(S.best, me.score); S.boss = -1; S.open = Math.max(S.open, Math.min(2, n + 1)); save(); clearAll(); setSong(CH[n].music, 0); reset();
  talk(CH[n].outro, () => { if (n < 2) upgrade(n + 1); else finale() })
}
function upgrade(next) {
  mode = 'menu'; show('up'); $('cards').innerHTML = ''; for (const u of UPS.filter(u => !has(u.id))) { const b = document.createElement('button'); b.textContent = u.name; const s = document.createElement('span'); s.textContent = u.txt; b.append(s); b.onclick = () => { sfx('full'); S.ups.push(u.id); chapter(next) }; $('cards').append(b) }
}
function menu(h, p, bs) { show('menu'); $('hud').hidden = true; $('mh').textContent = h; $('mp').textContent = p; $('mb').innerHTML = ''; bs.forEach(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'main'; b.onclick = () => { sfx('ui'); f() }; $('mb').append(b) }) }
function finale() { mode = 'end'; menu('El viento ha vuelto', `Candela aterriza en Alba Alta con ${me.score.toLocaleString('es')} puntos. Tu mejor vuelo: ${S.best.toLocaleString('es')}. Cada noche, tres aros de luz señalan el camino a casa.`, [['Volar otra vez', () => { S.ups = []; me.score = 0; chapter(0) }], ['Al inicio', home]]) }
function dead() { mode = 'menu'; S.best = Math.max(S.best, me.score); save(); const b = bossPhase; menu('Alas rotas', b ? 'Tecla te ha recogido a tiempo. El jefe sigue ahí: puedes volver directamente a por él.' : 'Tecla te ha recogido a tiempo. Las alas ya están listas para otro intento.', [['Reintentar', () => { me.score = startScore; play(b) }], ['Al inicio', home]]) }
function pause(v) { if (mode !== 'play' || dying) return; paused = v; hold(v); if (v) menu('Pausa', 'Arrastra para volar. El rayo lanza la descarga cuando está lleno; la flecha hace un quiebro que atraviesa los disparos.', [['Seguir', () => pause(false)], ['Repetir capítulo', () => { hold(false); chapter(S.ch) }], ['Al inicio', () => { hold(false); home() }]]); else { show(''); $('hud').hidden = false } }
function home() { clearAll(); paused = false; mode = 'title'; reset(); show('title'); $('hud').hidden = true; setTheme(S.open); setSong(CH[S.open].music, 0); $('go').textContent = S.open ? 'Continuar' : 'Despegar'; $('go').disabled = false; $('chaps').innerHTML = ''; if (S.open) CH.slice(0, S.open + 1).forEach((c, i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${c.name}`; b.onclick = () => begin(i); $('chaps').append(b) }) }
function begin(n) { unlock(); sfx('ui'); me.score = 0; S.ups = S.ups.slice(0, n); for (const u of UPS) if (S.ups.length < n && !has(u.id)) S.ups.push(u.id); chapter(n) }
$('go').onclick = () => begin(S.open);
$('snd').onclick = () => { snd = !snd; setOn(snd); if (snd) unlock(); $('snd').textContent = 'Sonido: ' + (snd ? 'sí' : 'no') };

// ---------- Controles ----------
const ptr = new Map(), keys = {};
$('c').addEventListener('pointerdown', e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); try { $('c').setPointerCapture(e.pointerId) } catch { } });
$('c').addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const k = 38 / Math.min(innerWidth, innerHeight * 1.5); me.t.x += (e.clientX - p[0]) * k; me.t.y -= (e.clientY - p[1]) * k; p[0] = e.clientX; p[1] = e.clientY });
for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, e => ptr.delete(e.pointerId));
const live = () => mode === 'play' && !paused && !dying;
function dodge() { if (!live() || me.cd > 0) return; me.dg = .5; me.cd = 1.3; me.side = Math.abs(me.v.x) > 1 ? Math.sign(me.v.x) : me.p.x > 0 ? -1 : 1; me.t.x += me.side * 4.5; me.inv = Math.max(me.inv, .55); sfx('dodge') }
function storm() {
  if (!live() || me.ch < 100) return; me.ch = 0; lastFull = false; sfx('bolt'); shake = .8; U.flash.value = .5; wave(me.p, 11, '#1f8f78');
  for (const b of foe.a) if (Math.random() < .5) sparks.a.push({ p: b.p.clone(), t: 0 }); foe.a.length = 0; const dm = has('cap') ? 75 : 48; let from = me.p.clone();
  const tg = targets().slice().sort((a, b) => pos(b).z - pos(a).z).slice(0, 10); if (!tg.length) for (let i = 0; i < 5; i++) bolt(me.p, new V(rnd(-20, 20), rnd(-10, 16), -70), .25);
  for (const e of tg) { const q = pos(e).clone(); bolt(me.p, q, .3); bolt(from, q, .18); from = q; burst(q, 14, 14, ['#c8fff0', '#7dffd8'], 1.2); hurt(e, dm) }
}
const press = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); f() });
press('bolt', storm); press('dodge', dodge); $('pause').onclick = () => pause(true);
addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = 1; if (mode === 'play') { if (e.code === 'Space') { e.preventDefault(); storm() } if (e.key === 'Shift') dodge(); if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused) } else if (mode === 'cut' && (e.code === 'Space' || e.code === 'Enter') && e.target.tagName !== 'BUTTON') advance() });
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0 }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (live()) pause(true); else hold(true) } else if (!paused) hold(false) });
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------- Combate ----------
const pos = e => e.boss ? e.w : e.g.position;
function targets() { const l = foes.filter(e => e.g.position.z < -4 && e.g.position.z > -120); if (boss?.reached && !boss.out) l.push(...(boss.list.length ? boss.list : [boss.coreE])); return l }
function charge(n) { me.ch = Math.min(100, me.ch + n * (has('cap') ? 1.6 : 1)); if (me.ch >= 100 && !lastFull) { lastFull = true; sfx('full') } }
function hurt(e, d) {
  if (e.hp <= 0) return; e.hp -= d; e.hit = 1; if (e.hp > 0) return; const p = pos(e).clone();
  if (!e.boss) { boom(p); scene.remove(e.g); me.combo++; me.ct = 3; me.score += PTS[e.k] * mult(); charge(3); for (let i = 0; i < (e.k === 'farol' ? 4 : 2); i++) sparks.a.push({ p: p.clone().add(new V(rnd(-2, 2), rnd(-2, 2), 0)), t: 0 }) }
  else if (!e.core) { boom(p, 1); e.g.visible = false; boss.list = boss.list.filter(x => x !== e); me.score += 1000; charge(25); if (!boss.list.length) { radio('C', '¡El ojo está al descubierto!'); boss.f = 1.5 } }
  else { boss.out = .01; foe.a.length = 0; slow = 1.2; me.score += 5000; boom(p, 1) }
}
const mult = () => 1 + Math.min(4, Math.floor(me.combo / 8));
function wound(d) { if (me.inv > 0 || dying || boss?.out) return; me.hp -= d; me.inv = 1.1; me.combo = 0; shake = .7; sfx('hurt'); $('flash').animate([{ opacity: .8 }, { opacity: 0 }], 450); burst(me.p, 18, 12, ['#ff6b4a', '#fff'], .8); if (me.hp <= 0) { me.hp = 0; dying = .01; boom(me.p, 1); H.body.visible = H.scarf.visible = false } }

function stepPlay(dt) {
  const c = CH[S.ch]; lt += dt; me.inv -= dt; me.dg = Math.max(0, me.dg - dt); me.cd -= dt; me.ct -= dt; if (me.ct < 0) me.combo = 0; if (has('hp') && !dying) me.hp = Math.min(me.max, me.hp + dt * .8);
  if (dying) { dying += dt; if (dying > 1.7) { dead(); return } }
  const k = 22 * dt; if (keys.ArrowLeft || keys.KeyA) me.t.x -= k; if (keys.ArrowRight || keys.KeyD) me.t.x += k; if (keys.ArrowUp || keys.KeyW) me.t.y += k; if (keys.ArrowDown || keys.KeyS) me.t.y -= k;
  me.t.x = clamp(me.t.x, -BX, BX); me.t.y = clamp(me.t.y, -6.5, 8.5); const ox = me.p.x, oy = me.p.y; me.p.lerp(me.t, 1 - Math.exp(-dt * 11)); me.v.x += ((me.p.x - ox) / dt - me.v.x) * .25; me.v.y += ((me.p.y - oy) / dt - me.v.y) * .25;
  while (wi < waves.length && waves[wi][0] <= lt) spawn(waves[wi++]); while (ri2 < c.radio.length && c.radio[ri2][0] <= lt) { radio(c.radio[ri2][1], c.radio[ri2][2]); ri2++ }
  if (!bossPhase && lt > c.len && !foes.length) startBoss();
  // disparo con ayuda de puntería
  me.fire -= dt; if (me.fire <= 0 && !dying && !boss?.out) {
    const tg = targets(); let best = null, bd = 1e9; for (const e of tg) { const p = pos(e), d = Math.hypot(p.x - me.p.x, p.y - me.p.y) + Math.abs(p.z) * .06; if (d < bd && d < 17) bd = d, best = e }
    if (best || foes.length || boss) { me.fire = .11; const arr = has('gun') ? [-1.5, -.6, .6, 1.5] : [-.7, .7]; for (const x of arr) if (shots.a.length < 90) { const p = me.p.clone().add(new V(x, .1, -1.4)), v = best ? pos(best).clone().add(new V(x * .3, 0, best.boss ? 0 : 6)).sub(p).normalize().multiplyScalar(150) : new V(0, 0, -150); shots.a.push({ p, v }) } sfx('shot') }
  }
  for (const b of shots.a) {
    b.p.addScaledVector(b.v, dt); if (b.p.z < -130) { b.x = 1; continue } const h = 75 * dt;
    for (const e of targets()) { const p = pos(e); if (Math.abs(b.p.z - p.z) < e.r + h && Math.hypot(b.p.x - p.x, b.p.y - p.y) < e.r) { b.x = 1; hurt(e, 1); burst(b.p, 3, 9, ['#c8fff0', '#ffd98a'], .6, .25); sfx('hit'); break } }
  } shots.a = shots.a.filter(b => !b.x);
  for (const e of foes) {
    e.t += dt; const p = e.g.position; if (e.k === 'lanza') { p.z += dt * (p.z < -75 ? 60 : 46 + S.ch * 6); if (p.z < -12) { p.x += clamp(me.p.x - p.x, -1, 1) * dt * 7; p.y += clamp(me.p.y - p.y, -1, 1) * dt * 7 } e.g.rotation.z += dt * 6; if (p.z > -90) part(p.x, p.y, p.z - 2, 0, 0, -6, '#ff9a3d', .9, .35) }
    else {
      if (p.z < e.hold && e.stay < 9) p.z += dt * Math.max(8, Math.min(95, (e.hold - p.z) * 2)); else { e.stay += dt; if (e.stay > 9) p.z += dt * 46 }
      p.x = e.x + Math.sin(e.t * 1.1) * 2.6; p.y = e.y + Math.cos(e.t * 1.5) * 1.4; e.g.rotation.set(0, Math.sin(e.t) * .3, -Math.cos(e.t * 1.1) * .35); if (e.k === 'farol') e.g.rotation.y = 0;
      e.f -= dt; if (e.f < 0 && p.z > -75 && p.z < -18 && !dying) { if (e.k === 'farol') { e.f = 2.7 - S.ch * .25; for (const a of [-1, 0, 1]) shoot(p, tv.set(me.p.x + a * 4.5, me.p.y, 0), 27 + S.ch * 3) } else { e.f = rnd(2.4, 4) - S.ch * .3; shoot(p, me.p, 28 + S.ch * 3) } }
    }
    e.hit = Math.max(0, (e.hit || 0) - dt * 9); e.g.scale.setScalar(1.4 + e.hit * .2); if (e.hp > 0 && p.distanceTo(me.p) < e.r + .7) { wound(18); hurt(e, 99) } if (p.z > 14) { e.hp = 0; scene.remove(e.g) }
  } foes = foes.filter(e => e.hp > 0);
  for (const b of foe.a) { const z = b.p.z; b.p.addScaledVector(b.v, dt); if (z < .5 && b.p.z > -.6) { const d = Math.hypot(b.p.x - me.p.x, b.p.y - me.p.y); if (d < 1 && me.dg <= 0 && me.inv <= 0) { wound(12); b.x = 1 } else if (d < 3 && me.dg > 0 && !b.g) { b.g = 1; charge(7); me.score += 50; bolt(b.p, me.p, .06, .15) } } if (b.p.z > 12) b.x = 1 } foe.a = foe.a.filter(b => !b.x);
  for (const s of sparks.a) { s.t += dt; tv.copy(me.p).sub(s.p); const d = tv.length(); s.p.addScaledVector(tv.normalize(), dt * (14 + s.t * 60)); if (d < 1.8 || d < dt * 80) { s.x = 1; charge(2.2); me.score += 10; sfx('spark') } } sparks.a = sparks.a.filter(s => !s.x);
  for (const m of meds.a) { m.p.z += dt * 32; if (Math.abs(m.p.z) < 2 && Math.hypot(m.p.x - me.p.x, m.p.y - me.p.y) < 3) { m.x = 1; me.hp = Math.min(me.max, me.hp + 40); sfx('ring'); wave(me.p, 5, '#7dffd8') } if (m.p.z > 12) m.x = 1 } meds.a = meds.a.filter(m => !m.x);
  for (const g of gates) { const p = g.g.position, z = p.z; p.z += dt * 52; g.g.rotation.z += dt; if (z < 0 && p.z >= 0 && Math.hypot(p.x - me.p.x, p.y - me.p.y) < 4.1) { charge(12); me.score += 200 * mult(); sfx('ring'); wave(me.p, 8, '#7dffd8'); burst(me.p, 20, 12, ['#7dffd8', '#fff6e6'], .8); slow = -.5 } if (p.z > 12) { g.x = 1; scene.remove(g.g) } } gates = gates.filter(g => !g.x);
  if (boss) stepBoss(dt);
  // interfaz
  $('hp').style.transform = `scaleX(${me.hp / me.max})`; $('hp').style.background = me.hp / me.max < .3 ? '#ff4b4b' : ''; $('pg').style.transform = `scaleX(${Math.min(1, lt / c.len)})`; $('sc').textContent = me.score.toLocaleString('es'); $('combo').textContent = mult() > 1 ? `Racha ×${mult()}` : ''; $('bolt').style.setProperty('--c', me.ch); $('bolt').className = me.ch >= 100 ? 'full' : ''; $('dodge').className = me.cd > 0 ? 'cd' : '';
}
function stepBoss(dt) {
  const b = boss, g = b.g, n = S.ch; b.t += dt; b.anim(b.t); const hz = n === 2 ? -60 : -52;
  if (!b.reached) { g.position.z += dt * Math.max(10, (hz - g.position.z) * 1.1); if (g.position.z > hz - 1) b.reached = true }
  if (!b.out) { g.position.x = Math.sin(b.t * .5) * (n === 2 ? 3 : 6); g.position.y = 3 + Math.sin(b.t * .8) * 2; g.rotation.set(0, Math.sin(b.t * .4) * .12, Math.sin(b.t * .5) * .05) }
  g.updateMatrixWorld(true); for (const e of [...b.list, b.coreE]) { e.g.getWorldPosition(e.w); e.hit = Math.max(0, (e.hit || 0) - dt * 9) }
  const open = !b.list.length, ir = b.core.userData.iris; ir.position.x = clamp(me.p.x * .05, -.5, .5); b.core.scale.setScalar(1 + b.coreE.hit * .05 + (open ? Math.sin(b.t * 8) * .03 : 0));
  $('bh').style.transform = `scaleX(${Math.max(0, (b.list.reduce((s, e) => s + e.hp, 0) + Math.max(0, b.coreE.hp)) / b.max)})`;
  if (b.out) { b.out += dt; g.position.y -= dt * b.out * 4; g.rotation.z += dt * .25; if (Math.random() < dt * 9) boom(tv2.copy(g.position).add(new V(rnd(-12, 12), rnd(-6, 8), 6)).clone()); if (b.out > 3.2) { boom(g.position.clone(), 1); U.flash.value = 1.5; win() } return }
  if (!b.reached || dying) return; const src = open ? b.coreE.w : pick(b.list).w, sp = 26 + n * 3;
  if ((b.f -= dt) < 0) { b.f = (open ? 1.05 : 1.5) - n * .12; for (let i = -1; i <= 1; i++) shoot(src, tv.set(me.p.x + i * 5, me.p.y + rnd(-1, 1), 0), sp + 3) }
  if ((b.f2 -= dt) < 0) {
    const k = b.n++ % 3; b.f2 = open ? 3.2 : 4.4; const o = b.coreE.w;
    if (k === 0) { const m = 14 + n * 3; for (let r = 0; r < 2; r++) for (let i = 0; i < m; i++) { const a = (i + r * .5) / m * 6.283; shoot(o, tv.set(me.p.x + Math.cos(a) * (3.5 + r * 4.5), me.p.y + Math.sin(a) * (3.5 + r * 4.5), 0), sp - r * 3) } }
    if (k === 1) { const gx = clamp(me.p.x + pick([-6, 6]), -BX + 2, BX - 2); for (let x = -16; x <= 16; x += 2.6) if (Math.abs(x - gx) > 3.2) for (const y of [-4, 0, 4, 8]) shoot(o, tv.set(x, y, 0), sp - 4) }
    if (k === 2) { if (n) for (let i = 0; i < 2 + n; i++) { const q = W.makeEnemy('lanza'); q.position.set(o.x + rnd(-9, 9), o.y + rnd(-5, 6), o.z); scene.add(q); foes.push({ g: q, k: 'lanza', hp: 2, r: 1.4, t: 0 }) } for (let i = 0; i < 26; i++) { const a = i * .55; shoot(o, tv.set(Math.cos(a) * (2 + i * .5), 1 + Math.sin(a) * (2 + i * .4), 0), sp - 6 + i * .35) } }
    if (n === 2) U.flash.value = .8;
  }
  if (open && Math.random() < dt * .09) meds.a.push({ p: new V(rnd(-6, 6), rnd(-3, 5), -60) });
}

// ---------- Bucle ----------
let prev = performance.now(), ema = 16, seen = 0, nextFlash = 2; const cp = new V(0, 2, 13), cl = new V(0, 0, -20), look = new V();
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (now - prev) / 1000); prev = now; if (document.hidden) return; tick(raw);
  ema += (raw * 1000 - ema) * .05; if (++seen > 90 && ema > 23 && pr > .7 && !window.__hi) { pr = Math.max(.7, pr * .84); if (pr < .85) bloom.enabled = pr > .71 || ema < 40; size(); seen = 0; ema = 16 }
}
function tick(raw, skip) {
  let dt = Math.min(raw, .034); if (paused) dt = 0; if (slow > 0) { slow -= dt; dt *= .3 } if (slow < 0) slow = Math.min(0, slow + dt); const rush = slow < 0 ? 1.7 : 1;
  T += dt; U.t.value = T; const sp = (mode === 'play' ? 48 : 20) * rush * dt; U.scroll.value += sp; scen?.userData.step(sp, dt); U.flash.value = Math.max(0, U.flash.value - dt * 3.2);
  if (dt > 0) {
    if (mode === 'play') stepPlay(dt); if (radio.t > 0 && (radio.t -= dt) <= 0) $('radio').hidden = true; if (card.t > 0 && (card.t -= dt) <= 0) $('card').className = '';
    if (mode === 'cut' && lines[li]) { const s = lines[li][1]; if (typed < s.length) { typed = Math.min(s.length, typed + dt * 55); $('st').textContent = s.slice(0, typed | 0) } }
    if (CH[theme]?.rain) { rain.position.y = -((T * 40) % 12); rain.position.z = (T * 60) % 20; if ((nextFlash -= dt) < 0) { nextFlash = rnd(1.5, 4.5); if (!calm) U.flash.value = rnd(.35, .7); if (live()) charge(4); const x = rnd(-120, 120), z = rnd(-260, -170); bolt(new V(x, 85, z), new V(x + rnd(-20, 20), -20, z), .9, .35) } }
    for (let i = 0; i < PN; i++) if (pl[i] > 0) { pl[i] -= dt; const k = i * 3, q = Math.max(0, pl[i] / pm0[i]); pp[k] += pv[k] * dt; pp[k + 1] += pv[k + 1] * dt; pp[k + 2] += pv[k + 2] * dt; pv[k] *= .97; pv[k + 1] *= .97; ps[i] = pz[i] * q } else ps[i] = 0;
    pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.s.needsUpdate = true;
    for (const o of rings) if (o.l > 0) { o.l -= dt * 1.9; const k = 1 - Math.max(0, o.l); o.m.scale.setScalar(.3 + o.r * (1 - (1 - k) ** 3)); o.m.material.opacity = Math.max(0, o.l) * .7; if (o.l <= 0) o.m.visible = false }
    for (const b of bolts.a) b.l -= dt; bolts.a = bolts.a.filter(b => b.l > 0); shake = Math.max(0, shake - dt * 2);
  }
  draw(shots, aimM); const fo = o => mtx.makeTranslation(o.p.x, o.p.y, o.p.z); draw(foe, fo); foeH.a = foe.a; draw(foeH, fo); draw(sparks, o => mtx.makeRotationY(T * 5).setPosition(o.p)); draw(meds, o => mtx.makeRotationY(T * 2).setPosition(o.p));
  draw(bolts, o => { const L = o.v.length(), w = o.w * (o.l / o.m); mtx.compose(o.p, quat.setFromUnitVectors(Z, tv.copy(o.v).divideScalar(L || 1)), tv2.set(w, w, L * 1.03)) });
  // heroína y cámara
  const play_ = mode === 'play'; if (!play_) { me.p.set(0, Math.sin(T * .9) * .25, 0); me.v.set(Math.sin(T * .7) * 1.5, 0, 0) } hero.position.copy(me.p);
  const q = me.dg / .5, roll = -me.v.x * .042 - (me.dg > 0 ? me.side * (1 - (1 - (1 - q)) ** 2) * 6.283 : 0);
  if (dt > 0) H.pose(T, play_ ? 1.12 - clamp(me.v.y * .025, -.35, .45) : .62, clamp(roll, -7, 7), play_ ? -clamp(me.v.x * .015, -.3, .3) : 0, me.v.x, me.v.y, dt, me.dg > 0 ? .6 : 0);
  if (!dying) H.body.visible = !(play_ && me.inv > 0 && me.dg <= 0 && lt > 1.5 && (T * 14 | 0) % 2), H.scarf.visible = H.body.visible;
  if (play_ && dt > 0 && !dying) for (const f of H.fl) { f.getWorldPosition(tv); part(tv.x, tv.y, tv.z + .6, rnd(-.6, .6), rnd(-.6, .6), 16, '#3fd9b4', .42, .28) }
  sky.position.copy(cam.position);
  if (play_) { cp.set(me.p.x * .62, me.p.y * .6 + 2.5, portrait ? 15 : 12); cl.set(me.p.x * .5, me.p.y * .45 + .9, -22) }
  else if (mode === 'title' || mode === 'end' || mode === 'menu') { const w = portrait ? 0 : 2.7; cp.set(Math.sin(T * .12) * 1.6 + 3.2, .3, -6.2); cl.set(portrait ? 0 : w * 1, portrait ? -1.2 : .1, 0) }
  else { const a = T * .1 + li * .9, w = Math.sin(a) * .9 + Math.PI; cp.set(Math.sin(w) * 6, .8 + Math.sin(a * .7) * .9, Math.cos(w) * 6); cl.set(0, -.9, 0) }
  const e = play_ && lt > .02 ? 1 - Math.exp(-raw * (lt < 1.2 ? 3.4 : 9)) : mode === 'cut' ? 1 - Math.exp(-raw * 3) : 1; if (!paused) { cam.position.sub(sh).lerp(cp, e); look.lerp(cl, e) }
  sh.set(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(calm ? 0 : shake * .45); cam.position.add(sh); cam.lookAt(look); if (play_) cam.rotateZ(-me.v.x * .0035); pts.material.uniforms.k.value = innerHeight * pr / (2 * Math.tan(cam.fov * .00873));
  if (!skip) comp.render(raw);
}
const sh = new V();
home(); window.juego = { me, S, play, chapter, startBoss, get boss() { return boss }, get foes() { return foes }, get mode() { return mode }, hurt, win, tick, storm, setLt: v => { lt = v; wi = waves.length }, get lt() { return lt }, foe };
requestAnimationFrame(frame);
