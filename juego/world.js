// Cielo, mar de nubes, escenario y modelos 3D: todo construido por código.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = THREE.Vector3, M = THREE.Matrix4, E = THREE.Euler, Q = THREE.Quaternion;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];

const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
export const U = { t: { value: 0 }, scroll: { value: 0 }, flash: { value: 0 } };
const col = c => ({ value: new THREE.Color(c) });

export function makeSky() {
  const u = { t: U.t, flash: U.flash, zenith: col('#fff'), horizon: col('#fff'), sunC: col('#fff'), cloud: col('#fff'), shade: col('#fff'), sun: { value: new V() }, cover: { value: .5 }, aurora: { value: 0 }, stars: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;uniform float t,flash,cover,aurora,stars;uniform vec3 zenith,horizon,sunC,cloud,shade,sun;${NOISE}
    void main(){vec3 r=normalize(d);float h=max(r.y,0.),s=max(dot(r,sun),0.);
      vec3 c=mix(horizon,zenith,pow(smoothstep(0.,.75,h),.62));
      if(stars>0.&&h>.03){vec2 g=vec2(atan(r.x,-r.z)*90.,r.y*110.);vec2 i=floor(g);float k=hash(i);vec2 q=fract(g)-.5;c+=stars*step(.965,k)*smoothstep(.22,0.,length(q))*(1.1+sin(t*2.+k*900.))*smoothstep(.05,.35,h);}
      if(aurora>0.){float w=r.x*3.+fbm(vec2(r.x*4.,t*.05))*1.6;float b=.34+.12*sin(w*1.7+t*.12);float q=h-b;float a=smoothstep(0.,.02,q)*exp(-q*6.)*(.45+.55*vn(vec2(w*14.,t*.5)));c+=aurora*a*mix(vec3(.12,1.,.66),vec3(.5,.2,1.),smoothstep(0.,.35,q))*1.1;}
      c+=sunC*(smoothstep(.9988,.9994,s)*5.+pow(s,90.)*.8+pow(s,8.)*.35);
      vec2 p=r.xz/(h+.16)*.85+vec2(t*.006,-t*.012);float n=fbm(p*1.5),n2=fbm(p*1.5+sun.xz*.22);
      float a=smoothstep(cover,cover+.24,n)*smoothstep(.02,.2,h);
      vec3 cl=mix(shade,cloud,clamp(.55+(n-n2)*4.,0.,1.));cl+=sunC*pow(s,14.)*.7;cl+=flash*vec3(.6,.8,1.)*n*1.6;
      gl_FragColor=vec4(mix(c,cl,a*.9)+flash*.06,1.);}`
  }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}

export function makeSea() {
  const g = new THREE.PlaneGeometry(1300, 900, 130, 110); g.rotateX(-Math.PI / 2); g.translate(0, 0, -390);
  const u = { t: U.t, scroll: U.scroll, flash: U.flash, hi: col('#fff'), lo: col('#fff'), horizon: col('#fff'), sunC: col('#fff'), sun: { value: new V() }, amp: { value: 7 }, scale: { value: .02 }, glint: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `uniform float t,scroll,amp,scale;varying vec3 w;varying vec2 n;${NOISE}
    void main(){vec3 p=position;n=vec2(p.x,p.z-scroll)*scale;float f=fbm(n+t*.02);p.y+=(f*f*2.4-.5)*amp;vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `uniform float t,flash,glint,amp,scale;uniform vec3 hi,lo,horizon,sunC,sun;varying vec3 w;varying vec2 n;${NOISE}
    void main(){vec2 p=n+t*.02;float e=.09,a=fbm(p),b=fbm(p+vec2(e,0.)),c=fbm(p+vec2(0.,e));
      vec3 N=normalize(vec3((a-b)*amp*2.2*a,e/scale*.55,(a-c)*amp*2.2*a));vec3 L=normalize(sun+vec3(0.,.25,0.));vec3 E2=normalize(cameraPosition-w);
      float d=dot(N,L)*.5+.5;vec3 k=mix(lo,hi,clamp(d*.75+a*a*.9-.12,0.,1.));
      k+=sunC*glint*pow(max(dot(reflect(-L,N),E2),0.),26.)*1.6;k+=sunC*pow(1.-max(dot(N,E2),0.),3.)*.16;
      k+=flash*vec3(.4,.8,1.)*smoothstep(.35,.8,a)*1.3;
      float z=length(w-cameraPosition);gl_FragColor=vec4(mix(k,horizon,smoothstep(120.,620.,z)),1.);}`
  }));
  m.frustumCulled = false; return m;
}

// Pieza con color por vértice, lista para fusionar.
export function P(g, c, pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) {
  g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (typeof sc === 'number') sc = [sc, sc, sc];
  g.applyMatrix4(new M().compose(new V(...pos), new Q().setFromEuler(new E(...rot)), new V(...sc)));
  const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const merge = l => mergeGeometries(l);
const Sph = (d = 24) => new THREE.SphereGeometry(1, d, d * .7 | 0), Cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), Cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n), Box = (x, y, z) => new THREE.BoxGeometry(x, y, z), Tor = (r, t, n = 48) => new THREE.TorusGeometry(r, t, 10, n);
const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true, envMapIntensity: .55 });
const armor = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .45, envMapIntensity: 1.1 });
const glassy = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .12, metalness: .2, clearcoat: 1, flatShading: true, envMapIntensity: 1.8, emissive: '#5a1d58', emissiveIntensity: .35 });
export const glow = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false });
export const addGlow = (c, k = 1, o = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

function island() {
  const s = rnd(100), g = new THREE.IcosahedronGeometry(1, 12), p = g.attributes.position, R = rnd(13, 22), v = new V();
  const nz = (x, y, z) => Math.sin(x * 2.1 + s) * Math.cos(z * 2.4 - s) * .5 + Math.sin(x * 5 + z * 4 + s * 2 + y * 3) * .25 + Math.sin(z * 9 - x * 7 + s + y * 8) * .12;
  const top = (x, z) => (1 - (x * x + z * z)) * .2 + nz(x, 0, z) * .1;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = nz(v.x, v.y, v.z), k = 1 + n * .16;
    if (v.y > 0) { v.x *= k; v.z *= k; v.y = Math.min(v.y, Math.max(.02, top(v.x, v.z))) } else { const w = Math.pow(1 + v.y, .55) * .8 + .2 * (1 + v.y); v.x *= k * (w + .06); v.z *= k * (w + .06); v.y = v.y * 1.25 + n * .3 * -v.y }
    p.setXYZ(i, v.x * R, v.y * R, v.z * R);
  }
  g.computeVertexNormals(); const b = P(g, '#fff'), c = b.attributes.color, N = b.attributes.normal, q = b.attributes.position, K = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) {
    const up = N.getY(i), y = q.getY(i) / R; K.set(up > .62 && y > -.03 ? pick(['#7fb04d', '#8bbb52', '#74a548']) : y > -.12 ? '#d6a271' : pick(['#a56d5d', '#96604f', '#b27a63']));
    for (let j = 0; j < 3; j++) K.toArray(c.array, (i + j) * 3);
  }
  const L = [b], at = () => { const a = rnd(6.28), r = Math.sqrt(rnd(.02, .5)); const x = Math.cos(a) * r, z = Math.sin(a) * r; return [x * R, top(x, z) * R, z * R] };
  for (let i = 0; i < 26; i++) { const [x, y, z] = at(), h = rnd(1.6, 3.6); if (i % 3) L.push(P(Cone(.55, h, 7), pick(['#2f6b4a', '#3c7a4b', '#28604b']), [x, y + h / 2, z])); else L.push(P(new THREE.IcosahedronGeometry(1, 1), pick(['#e9905a', '#d9b44a', '#5f9a4c']), [x, y + 1.3, z], [0, x, 0], rnd(.8, 1.3))) }
  for (let i = 0; i < 9; i++) { const [x, y, z] = at(), a = rnd(3), h = rnd(1.4, 2.6); L.push(P(Box(1.8, h, 1.6), '#fff3e0', [x, y + h / 2, z], [0, a, 0]), P(Cone(1.6, 1.1, 4), pick(['#e8603f', '#d64f3a', '#2f8d92']), [x, y + h + .5, z], [0, a + .785, 0])) }
  const o = new THREE.Group(); o.add(new THREE.Mesh(merge([...L, P(Cyl(.7, 1.2, 7, 10), '#fff3e0', [0, top(0, 0) * R + 3, 0]), P(Cone(1.1, 1.6, 10), '#d64f3a', [0, top(0, 0) * R + 7.2, 0])]), matte));
  const bl = new THREE.Mesh(merge([0, 1, 2, 3].map(i => P(Box(.7, 5, .12), '#ffe3bd', [Math.sin(i * 1.571) * 2.8, Math.cos(i * 1.571) * 2.8, 0], [0, 0, -i * 1.571]))), matte);
  bl.position.set(0, top(0, 0) * R + 6.1, 1.2); o.add(bl); o.userData.spin = bl; return o;
}
function crystals() {
  const L = [], n = 9; for (let i = 0; i < n; i++) {
    const a = rnd(6.28), r = i ? rnd(2, 9) : 0, h = i ? rnd(12, 34) : rnd(38, 60), w = h * rnd(.07, .1), t = [Math.cos(a) * r * .035, a, -Math.sin(a) * r * .035].map((v, k) => k === 1 ? v : v + rnd(-.1, .1)), c = pick(['#ffb199', '#ff7f96', '#c86ad0', '#8a6cf0', '#ffd7a8']);
    const m = new M().makeRotationFromEuler(new E(...t)), tip = new V(0, h / 2 + w * 1.5, 0).applyMatrix4(m);
    L.push(P(Cyl(w, w * .75, h, 6), c, [Math.cos(a) * r, h / 2, Math.sin(a) * r], t), P(Cone(w, w * 3, 6), '#ffe6dc', [Math.cos(a) * r + tip.x, h / 2 + tip.y, Math.sin(a) * r + tip.z], t));
  }
  const o = new THREE.Group(); o.add(new THREE.Mesh(merge(L), glassy)); return o;
}
const towGlow = glow('#6fe8ff', 2.2);
function tower() {
  const o = new THREE.Group(), h = rnd(38, 62), L = [], G = [];
  L.push(P(Cyl(1.6, 4.2, h, 8), '#34506b', [0, h / 2, 0]), P(Cone(1.7, 9, 8), '#49708a', [0, h + 4.5, 0]));
  for (let i = 0; i < 5; i++) { const y = h * (.25 + i * .16), r = 5.4 - i * .6; L.push(P(Tor(r, .45, 24), '#5b7e95', [0, y, 0], [1.571, 0, 0])); G.push(P(Tor(r + .1, .13, 24), '#fff', [0, y + .5, 0], [1.571, 0, 0])); for (let k = 0; k < 3; k++) L.push(P(Box(r * 2, .4, .5), '#3e5d78', [0, y, 0], [0, k * 1.047, 0])) }
  for (let i = 0; i < 3; i++) L.push(P(Cone(2, 15, 4), '#2b4460', [Math.sin(i * 2.09) * 5, 6, Math.cos(i * 2.09) * 5]));
  G.push(P(Sph(12), '#fff', [0, h + 9.5, 0], [0, 0, 0], .9)); o.add(new THREE.Mesh(merge(L), matte), new THREE.Mesh(merge(G), towGlow)); return o;
}
export function makeScenery(kind) {
  const g = new THREE.Group(), mk = { isla: island, cristal: crystals, torre: tower }[kind], base = Array.from({ length: 5 }, mk), n = kind === 'isla' ? 15 : 24;
  const place = (o, z) => { const s = Math.random() < .5 ? -1 : 1; o.position.set(s * (kind === 'isla' ? rnd(38, 130) : rnd(26, 120)), kind === 'isla' ? rnd(-14, 24) : -27, z); o.rotation.y = rnd(6.28); o.scale.setScalar(rnd(.75, 1.3)) };
  for (let i = 0; i < n; i++) { const o = base[i % 5].clone(); o.userData = {}; if (kind === 'isla') o.userData.spin = o.children[1]; place(o, -i / n * 520 + 10); g.add(o) }
  g.userData.step = (d, dt) => { for (const o of g.children) { o.position.z += d; if (o.position.z > 40) place(o, o.position.z - 520); if (o.userData.spin) o.userData.spin.rotation.z += dt * 1.2 } };
  g.userData.free = () => base.forEach(b => b.traverse(m => m.geometry?.dispose()));
  return g;
}

// Ala en forma de hoz, como la de un vencejo.
function blade(L, w, t = .05) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(L * .45, w * .75, L, -w * 1.1); s.quadraticCurveTo(L * .5, -w * .15, 0, -w); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 18 }); g.translate(0, 0, -t / 2); return g;
}
export function makeHero() {
  const IV = '#f6ead2', TE = '#1c7f86', DK = '#173642', CO = '#ff6b4a', CU = '#c98a4e';
  const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, metalness: .15, clearcoat: .8, clearcoatRoughness: .2, envMapIntensity: 1 });
  const lit = glow('#7dffd8', 3), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (l, par = body, mat = skin) => { const m = new THREE.Mesh(merge(l), mat); par.add(m); return m };
  add([
    P(Sph(), IV, [0, .42, 0], [0, 0, 0], [.46, .46, .3]), P(Sph(), DK, [0, 0, 0], [0, 0, 0], [.29, .42, .22]), P(Sph(), IV, [0, -.36, 0], [0, 0, 0], [.34, .25, .25]),
    P(Sph(), TE, [0, .5, .17], [.1, 0, 0], [.3, .4, .22]), P(Sph(), CU, [0, .12, .2], [0, 0, 0], [.12, .24, .12]), P(Tor(.3, .05, 24), CU, [0, -.17, 0], [1.571, 0, 0], [1, .78, 1]),
    P(Cyl(.13, .17, .2), DK, [0, .86, 0]), P(Tor(.3, .075, 28), TE, [0, .78, -.02], [1.35, 0, 0], [1, .85, 1]), P(Box(.09, .78, .05), CO, [.02, .45, -.285], [.12, 0, .75]),
    P(Sph(), IV, [0, 1.12, 0], [0, 0, 0], [.225, .27, .27]), P(Cone(.2, .6, 20), IV, [0, 1.17, .36], [1.7, 0, 0], [1, 1, .8]), P(Sph(), DK, [0, 1.1, -.09], [0, 0, 0], [.215, .125, .2]), P(Cone(.09, .24, 14), CO, [0, .98, -.25], [-1.9, 0, 0]), P(Box(.05, .06, .5), CO, [0, 1.38, .06], [-.25, 0, 0]),
  ]);
  add([P(Sph(12), '#fff', [-.1, 1.12, -.265], [0, 0, -.2], [.07, .022, .03]), P(Sph(12), '#fff', [.1, 1.12, -.265], [0, 0, .2], [.07, .022, .03]), P(Box(.03, .5, .03), '#fff', [0, .5, .39], [.05, 0, 0])], body, lit);
  const wings = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .5, .62, 0); arm.rotation.z = s * .42; body.add(arm);
    add([P(Sph(), IV, [0, .02, 0], [0, 0, 0], [.17, .17, .18]), P(Cyl(.09, .08, .42), DK, [0, -.28, 0]), P(Sph(16), CU, [0, -.5, 0], [0, 0, 0], .1), P(Cyl(.13, .085, .44), IV, [0, -.74, 0]), P(Cyl(.135, .12, .08), TE, [0, -.6, 0]), P(Sph(16), DK, [0, -1.02, 0], [0, 0, 0], [.08, .13, .1])], arm);
    const leg = new THREE.Group(); leg.position.set(s * .18, -.48, 0); leg.rotation.z = s * .07; body.add(leg);
    add([P(Cyl(.17, .12, .6), IV, [0, -.28, 0]), P(Sph(16), CU, [0, -.6, -.02], [0, 0, 0], .13), P(Cyl(.12, .16, .55), IV, [0, -.92, .02]), P(Cyl(.17, .17, .09), TE, [0, -.72, .02]), P(Cyl(.17, .12, .16), DK, [0, -1.26, .02]), P(Tor(.13, .03, 20), CU, [0, -1.33, .02], [1.571, 0, 0])], leg);
    for (const [L, w, y, r, c] of [[2.7, .62, .62, .3, IV], [1.75, .44, .3, -.32, TE]]) {
      const h = new THREE.Group(); h.position.set(s * .2, y, .34); h.scale.x = s; body.add(h); const wg = new THREE.Group(); wg.rotation.z = r; h.add(wg);
      const parts = [P(blade(L, w), c), P(Sph(16), CU, [0, -w * .4, 0], [0, 0, 0], .16)]; for (let i = 1; i < 4; i++) parts.push(P(blade(L * (.86 - i * .17), w * .55, .03), i % 2 ? CO : DK, [L * .06, -w * .5 - i * .1, .04 * i], [0, 0, -.13 * i]));
      const wm = add(parts, wg); wm.material = skin.clone(); wm.material.side = THREE.DoubleSide;
      const cur = new THREE.QuadraticBezierCurve3(new V(.1, .03, .05), new V(L * .45, w * .75, .05), new V(L, -w * 1.1, .05)); wg.add(new THREE.Mesh(new THREE.TubeGeometry(cur, 20, .018, 5), lit)); wings.push([wg, r, s]);
    }
  }
  const fl = [], fg = new THREE.ConeGeometry(.12, 1.5, 12, 1, true); fg.translate(0, -.75, 0); fg.rotateX(Math.PI); fg.translate(0, 0, 0);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.ConeGeometry(.12, 1.3, 14, 1, true).rotateX(Math.PI).translate(0, -.65, 0), addGlow('#5dffd0', 1.7, .8)); a.position.set(s * .27, -1.8, .02); body.add(a); fl.push(a) }
  // Bufanda
  const N = 18, sg = new THREE.BufferGeometry(), sp = new Float32Array(N * 6), ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(ix); const scarf = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: CO, roughness: .75, side: THREE.DoubleSide, emissive: '#7a1c08', emissiveIntensity: .5 })); scarf.frustumCulled = false;
  const nk = new V(); let lx = 0, ly = 0;
  root.userData = {
    body, scarf, fl,
    pose(t, pitch, roll, yaw, vx, vy, dt, fold) {
      body.rotation.set(-pitch, yaw, roll, 'YXZ'); root.updateMatrixWorld(true);
      for (const [w, r, s] of wings) w.rotation.z = r + Math.sin(t * 2.2 + r) * .05 - fold * 1.1 * Math.sign(r + .1), w.rotation.y = .18 + vx * s * .012 + Math.sin(t * 3 + r * 3) * .04;
      fl.forEach((f, i) => { f.scale.set(1, .75 + Math.sin(t * 47 + i * 2) * .15 + rnd(.12) + Math.max(0, vy) * .02, 1) });
      nk.set(0, .84, .16); body.localToWorld(nk); lx += (vx - lx) * Math.min(1, dt * 5); ly += (vy - ly) * Math.min(1, dt * 5);
      for (let i = 0; i < N; i++) { const k = i / (N - 1), z = nk.z + k * 2.9, x = nk.x - lx * k * k * .13 + Math.sin(t * 9 - k * 7) * .2 * k + .1, y = nk.y + .1 - ly * k * k * .1 + Math.cos(t * 7 - k * 6) * .16 * k + k * .5, w = .13 + k * .1; sp.set([x - w, y, z, x + w, y + Math.sin(t * 8 - k * 5) * .1, z], i * 6) }
      sg.attributes.position.needsUpdate = true; sg.computeVertexNormals();
    },
  };
  return root;
}

// Máquinas del Regente
const IN = '#4a3c78', PL = '#e6d9ff', BR = '#d0a35a', eye = glow('#ff3d8b', 3.2), hot = glow('#ff9a3d', 3.4);
let kits;
function kit() {
  if (kits) return kits; const b = (l, w = .5) => blade(l, w, .1);
  return kits = {
    zangano: [[P(new THREE.OctahedronGeometry(1, 2), IN, [0, 0, 0], [0, 0, 0], [.8, .7, 1.5]), P(Tor(.62, .13, 28), BR, [0, 0, .85]), P(b(2.6), PL, [.4, .3, -.1], [-.4, 0, .25]), P(b(2.6), PL, [-.4, .3, .1], [-.4, 3.1416, .25]), P(b(1.6), IN, [.4, -.2, 0], [0, 0, -.7]), P(b(1.6), IN, [-.4, -.2, 0], [0, 3.1416, -.7]), P(Sph(14), BR, [0, -.65, -.3], [0, 0, 0], [.4, .4, .7])], [P(Sph(14), '#fff', [0, 0, 1.05], [0, 0, 0], .42)], eye],
    farol: [[P(Sph(20), PL, [0, 1.5, 0], [0, 0, 0], [1.7, 1.5, 1.7]), P(Tor(1.72, .16), BR, [0, 1.4, 0], [1.571, 0, 0]), P(Tor(1.55, .1), BR, [0, 1.5, 0]), P(Cyl(.8, .4, 1.4, 8), IN, [0, -.6, 0]), P(Cone(.4, 1.3, 8), IN, [0, -1.9, 0], [3.1416, 0, 0]), ...[0, 1, 2, 3].map(i => P(b(1.7, .4), BR, [0, -.4, 0], [0, i * 1.571 + .785, -.4]))], [P(Sph(14), '#fff', [0, -.5, .6], [0, 0, 0], .5), P(Tor(1.25, .06), '#fff', [0, .7, 0], [1.571, 0, 0])], eye],
    lanza: [[P(Cone(.55, 3.4, 6), PL, [0, 0, .6], [1.571, 0, 0]), P(Cyl(.65, .3, 1.2, 6), IN, [0, 0, -1.4], [1.571, 0, 0]), ...[0, 1, 2].map(i => P(b(1.8, .5), BR, [0, 0, -1], [0, 0, i * 2.094 + .5]))], [P(Tor(.58, .1, 18), '#fff', [0, 0, -.8]), P(Sph(12), '#fff', [0, 0, -2], [0, 0, 0], .4)], hot],
  };
}
const cache = {};
export function makeEnemy(k) {
  if (!cache[k]) { const [a, b, m] = kit()[k]; cache[k] = [merge(a), merge(b), m] }
  const [a, b, m] = cache[k], g = new THREE.Group(); g.add(new THREE.Mesh(a, armor), new THREE.Mesh(b, m)); return g;
}
export function makeRing() { const g = new THREE.Group(); const a = new THREE.Mesh(Tor(3.6, .1, 56), glow('#7dffd8', 2.4)), b = new THREE.Mesh(Tor(4.1, .05, 56), glow('#fff6e6', 1.8)); g.add(a, b); return g }

function node(par, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); par.add(g);
  g.add(new THREE.Mesh(merge([P(Tor(1.35, .3, 30), BR), P(Cyl(1.25, .9, 1, 18), IN, [0, 0, -.5], [1.571, 0, 0]), ...[0, 1, 2, 3, 4, 5].map(i => P(Box(.25, .9, .3), PL, [Math.sin(i * 1.047) * 1.5, Math.cos(i * 1.047) * 1.5, 0], [0, 0, -i * 1.047]))]), armor), new THREE.Mesh(Sph(18), eye)); g.children[1].scale.setScalar(.8); g.children[1].position.z = .25; return g;
}
function bigEye(par, r, z) {
  const c = new THREE.Group(); c.position.z = z; par.add(c); const m = (g, mt, p, s) => { const q = new THREE.Mesh(g, mt); q.position.z = p; q.scale.set(...s); c.add(q); return q };
  m(Sph(40), new THREE.MeshPhysicalMaterial({ color: '#efe4ff', roughness: .18, clearcoat: 1 }), 0, [r, r, r * .8]); const i = m(Sph(30), eye, r * .5, [r * .46, r * .46, r * .4]); m(Sph(20), new THREE.MeshBasicMaterial({ color: '#1b0418' }), r * .78, [r * .19, r * .3, r * .15]); c.userData.iris = i; return c;
}
export function makeBoss(n) {
  const g = new THREE.Group(), nodes = []; let core, anim;
  if (n === 0) {
    const w = (s) => { const h = new THREE.Group(); h.scale.x = s; g.add(h); h.add(new THREE.Mesh(merge([P(blade(23, 9, 1), IN, [1, 3.5, 0], [-1.1, 0, 0]), P(blade(18, 5, .6), PL, [2, 3, 1.2], [-1.1, 0, 0]), P(blade(12, 2.4, .5), BR, [3, 2.6, 2.2], [-1.1, 0, 0]), P(Cone(1, 7, 8), BR, [3.6, -1.8, 4], [1.75, 0, -.3])]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .4, side: THREE.DoubleSide }))); nodes.push(node(h, 6.5, 1.6, 4, 1.35), node(h, 12.5, .6, 3.4, 1.1)); return h };
    const a = w(1), b = w(-1);
    g.add(new THREE.Mesh(merge([P(Sph(36), IN, [0, 0, -3], [0, 0, 0], [5.4, 3.4, 9]), P(Sph(30), PL, [0, 1.4, -3], [0, 0, 0], [4.2, 2.8, 8]), P(Cone(.9, 20, 10), BR, [0, .5, -19], [-1.571, 0, 0]), ...[0, 1, 2, 3, 4].map(i => P(Tor(3.4 - i * .3, .25), BR, [0, .7, -i * 2.2 + 1], [0, 0, 0], [1.25, .85, 1]))]), armor));
    core = bigEye(g, 2.3, 5.2); anim = t => { a.rotation.z = Math.sin(t * 1.3) * .16; b.rotation.z = -a.rotation.z };
  } else if (n === 1) {
    const s = new THREE.Group(); g.add(s); for (let i = 0; i < 5; i++) { const h = new THREE.Group(); h.rotation.z = i * 1.2566; s.add(h); h.add(new THREE.Mesh(merge([P(Cyl(1.5, .6, 9, 6), '#ff8fa0', [0, 8, -1]), P(Cone(1.5, 4, 6), '#ffe0d0', [0, 14.5, -1]), P(Cyl(.8, .3, 7, 6), '#a06cf0', [2.4, 6.5, -2], [0, 0, -.35]), P(Cyl(.8, .3, 7, 6), '#a06cf0', [-2.4, 6.5, -2], [0, 0, .35]), P(Cone(.8, 2.4, 6), '#ffc7a0', [4, 10.8, -2], [0, 0, -.35]), P(Cone(.8, 2.4, 6), '#ffc7a0', [-4, 10.8, -2], [0, 0, .35])]), glassy)); nodes.push(node(h, 0, 8.6, 1.4, 1.35)) }
    const r = new THREE.Mesh(merge([P(Tor(5, .6, 60), BR), P(Tor(3.9, .35, 60), PL, [0, 0, .5]), P(Cyl(4.4, 2, 3, 24), IN, [0, 0, -2], [1.571, 0, 0])]), armor); g.add(r);
    core = bigEye(g, 2.7, .8); anim = t => { s.rotation.z = t * .28; r.rotation.z = -t * .5 };
  } else {
    const rs = [[15, 0], [11.5, 1], [8.2, 2]].map(([R, k]) => { const o = new THREE.Group(); g.add(o); const st = []; for (let i = 0; i < 24; i++) st.push(P(Box(.5, 1.6, 1.5), i % 2 ? PL : BR, [Math.sin(i * .2618) * R, Math.cos(i * .2618) * R, 0], [0, 0, -i * .2618])); o.add(new THREE.Mesh(merge([P(Tor(R, .55, 90), k % 2 ? PL : IN), P(Tor(R - .8, .2, 90), BR), ...st]), armor), new THREE.Mesh(Tor(R + .55, .08, 90), eye)); for (const s of [-1, 1]) nodes.push(node(o, s * R, 0, .8, 1.35)); return o });
    core = bigEye(g, 4.4, 0); anim = t => rs.forEach((o, i) => { const s = i % 2 ? -1 : 1; o.rotation.set(Math.sin(t * .5 + i * 2) * .35, Math.cos(t * .4 + i) * .35, t * .3 * s + i) });
  }
  return { g, nodes, core, anim };
}
