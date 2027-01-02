/* Tableros en 3D. Un solo lienzo WebGL que se mueve de pantalla en pantalla; solo dibuja cuando algo cambia.
   Lo que se toca lleva userData.v, igual que los botones llevan data-v. */
'use strict';
const Tres = (() => {
  let R = null, cv = null, act = null, tw = [], raf = 0, memo;
  const T3 = () => window.THREE;
  /* Por defecto solo en aparatos con aceleración gráfica; la elección de cada uno manda. */
  function soporta() {
    if (memo === undefined) try { const c = document.createElement('canvas'), o = { failIfMajorPerformanceCaveat: true }; memo = !!(T3() && (c.getContext('webgl2', o) || c.getContext('webgl', o))); } catch (e) { memo = false; }
    return memo;
  }
  const quiere = () => !!T3() && lee('vista3d', soporta());
  function prepara() {
    if (R) return true;
    try {
      R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); cv = R.domElement; cv.className = 'c3d';
      R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch (e) { R = null; guarda('vista3d', false); return false; }
    cv.addEventListener('webglcontextrestored', () => sucia());
    window.addEventListener('resize', () => { if (act && cv.isConnected) mide(); });
    gestos(); return true;
  }
  const sucia = () => { if (!raf) raf = requestAnimationFrame(pinta); };
  function pinta(t) {
    raf = 0; if (!act || !cv.isConnected) return;
    tw = tw.filter(a => { if (a.t0 === null) a.t0 = t; const k = Math.min(1, (t - a.t0) / a.ms); a.f(k); if (k === 1) a.ok(); return k < 1; });
    act.camara(); R.render(act.s, act.cam); if (tw.length) sucia();
  }
  /* Anima f(0..1). Al salir de la partida se olvida y su promesa no se cumple nunca. */
  const anima = (ms, f) => new Promise(ok => { if (!cv.isConnected) { f(1); ok(); return; } tw.push({ t0: null, ms, f, ok }); sucia(); });
  const suelta = () => { if (act) act.s.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); act = null; };
  const limpia = () => { tw = []; suelta(); if (cv) cv.remove(); };
  function mide() {
    const r = cv.parentNode.getBoundingClientRect(); if (!r.width || !r.height) return;
    R.setSize(r.width, r.height, false); act.cam.aspect = r.width / r.height; act.cam.updateProjectionMatrix(); sucia();
  }
  const suave = k => k * k * (3 - 2 * k);

  /* ---------- cámara: un dedo gira, dos acercan ---------- */
  function gestos() {
    const ps = new Map(); let movido = 0, sep = 0;
    cv.onpointerdown = e => { if (!ps.size) movido = 0; ps.set(e.pointerId, [e.clientX, e.clientY]); sep = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ya soltado */ } };
    cv.onpointermove = e => {
      const a = ps.get(e.pointerId); if (!a || !act) return;
      const dx = e.clientX - a[0], dy = e.clientY - a[1]; movido += Math.abs(dx) + Math.abs(dy); ps.set(e.pointerId, [e.clientX, e.clientY]);
      if (ps.size === 1 && movido > 10) { act.az -= dx * .008; act.pol = Math.max(act.polMin, Math.min(act.polMax, act.pol - dy * .006)); }
      if (ps.size === 2) { const [p, q] = [...ps.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (sep) act.zoom = Math.max(.5, Math.min(1.5, act.zoom * sep / d)); sep = d; movido = 99; }
      sucia();
    };
    cv.onpointerup = cv.onpointercancel = e => { ps.delete(e.pointerId); sep = 0; };
    cv.onwheel = e => { if (act) { e.preventDefault(); act.zoom = Math.max(.5, Math.min(1.5, act.zoom * (1 + e.deltaY * .001))); sucia(); } };
    const rc = new THREE.Raycaster(), v2 = new THREE.Vector2();
    // Se ejecuta antes que el onclick de la pantalla, que leerá data-v del lienzo.
    cv.onclick = e => {
      delete cv.dataset.v; if (!act || movido > 10) return;
      const r = cv.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rc.setFromCamera(v2, act.cam);
      for (const h of rc.intersectObjects(act.s.children, true)) { let o = h.object; while (o && !(o.userData && o.userData.v)) o = o.parent; if (o) { cv.dataset.v = o.userData.v; return; } if (!h.object.userData.paso) return; }
    };
  }
  /* tam: ancho de lo que debe caber en pantalla. */
  function escena(tam, o) {
    if (!prepara()) return null;
    o = o || {}; const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .1, tam * 8);
    const E = { s, cam, az: o.az || 0, pol: o.pol === undefined ? .62 : o.pol, polMin: o.polMin === undefined ? .05 : o.polMin, polMax: o.polMax || 1.2, zoom: 1, mira: new THREE.Vector3(0, o.y || 0, 0), datos: {} };
    s.add(new THREE.HemisphereLight(0xffffff, 0x9a8a68, 1.9));
    const sol = new THREE.DirectionalLight(0xfff3dd, 2.3); sol.position.set(-tam * .45, tam * 1.1, tam * .4); sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.bias = -.0006; sol.shadow.normalBias = tam * .0016;
    Object.assign(sol.shadow.camera, { left: -tam * .8, right: tam * .8, top: tam * .8, bottom: -tam * .8, near: .1, far: tam * 3 }); s.add(sol);
    E.camara = () => { const d = tam * (o.lejos || .56) / Math.tan(.314) / Math.min(1, cam.aspect) * E.zoom, h = Math.sin(E.pol) * d; cam.position.set(E.mira.x + Math.sin(E.az) * h, E.mira.y + Math.cos(E.pol) * d, E.mira.z + Math.cos(E.az) * h); cam.up.set(0, 1, 0); cam.lookAt(E.mira); };
    E.pon = el => { if (act !== E) { suelta(); act = E; } el.innerHTML = ''; el.classList.add('tb3'); el.appendChild(cv); mide(); };
    E.gira = az => { const a = E.az, d = Math.atan2(Math.sin(az - a), Math.cos(az - a)); return Math.abs(d) < .01 ? Promise.resolve() : anima(700, k => { E.az = a + d * suave(k); }); };
    return E;
  }

  /* ---------- piezas comunes ---------- */
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .45, metalness: .04 }, o));
  const malla = (g, m, p) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; if (p) x.position.set(...p); return x; };
  const caja = (w, h, d, m, p) => malla(new THREE.BoxGeometry(w, h, d), m, p);
  const torno = l => new THREE.LatheGeometry(l.map(p => new THREE.Vector2(p[0], p[1])), 28);
  const plano = (w, d, m, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; return p; };
  const invisible = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const papel = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  function tablero(w, d, tex, borde) {
    const g = new THREE.Group(); g.add(caja(w + .9 * (w / 12), w * .045, d + .9 * (w / 12), mat(borde || 0x6b4022, { roughness: .6 }), [0, -w * .0235, 0]));
    g.add(plano(w, d, new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }), 0, .004, 0)); return g;
  }
  const vacia = g => { while (g.children.length) { const c = g.children[0]; g.remove(c); } };
  let gPeon = null;
  /* Peón del color del jugador, con su inicial. */
  function peon(color, letra, esc) {
    gPeon = gPeon || torno([[0, 0], [.4, 0], [.4, .08], [.3, .16], [.17, .42], [.13, .62], [.24, .68], [.12, .72], [.2, .8], [.25, .94], [.2, 1.1], [0, 1.18]]);
    const g = new THREE.Group(); g.add(malla(gPeon, mat(color, { roughness: .3 })));
    if (letra) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: papel(96, 96, x => { x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 7; x.strokeStyle = color; x.stroke(); x.fillStyle = '#1d2b27'; x.font = '900 58px Nunito'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letra, 48, 52); }) })); sp.scale.set(.52, .52, 1); sp.position.y = 1.42; g.add(sp); }
    g.scale.setScalar(esc || 1); return g;
  }
  const inicial = p => Array.from(p.nombre)[0].toUpperCase();
  /* Mueve un objeto con un salto. */
  const salta = (o, x, z, alto, ms, y) => { const a = o.position.clone(), b = y || 0; return anima(ms, k => { const q = suave(k); o.position.set(a.x + (x - a.x) * q, a.y + (b - a.y) * q + alto * 4 * k * (1 - k), a.z + (z - a.z) * q); }); };

  /* ---------- dados ---------- */
  let caras6 = null;
  function dado(E, t) {
    caras6 = caras6 || [2, 5, 1, 6, 3, 4].map(n => mat(0xffffff, { roughness: .3, map: papel(128, 128, x => {
      x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 128, 128); x.fillStyle = n === 1 ? '#c1271a' : '#1d2b27';
      const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] }[n];
      P.forEach(([a, b]) => { x.beginPath(); x.arc(32 + a * 32, 32 + b * 32, n === 1 ? 19 : 12, 0, 7); x.fill(); });
    }) }));
    const d = new THREE.Mesh(new THREE.BoxGeometry(t, t, t), caras6); d.castShadow = true; d.visible = false; E.s.add(d); return d;
  }
  const EJE = { 1: [0, 0], 6: [Math.PI, 0], 2: [0, Math.PI / 2], 5: [0, -Math.PI / 2], 3: [-Math.PI / 2, 0], 4: [Math.PI / 2, 0] };
  /* Lanza los dados para que salgan los valores dados, rodando hasta (x, z). */
  function lanza(E, ds, vals, t, x, z) {
    sonDado();
    return Promise.all(ds.map((d, i) => {
      const fin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * .9 - .45).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(EJE[vals[i]][0], 0, EJE[vals[i]][1])));
      const eje = new THREE.Vector3(Math.random() - .5, Math.random() * .4, -1).normalize(), g = new THREE.Quaternion(), fx = x + (i - (ds.length - 1) / 2) * t * 1.9, fz = z + (Math.random() - .5) * t * .5;
      d.visible = true;
      return anima(1050 + i * 130, k => { const r = 1 - k, q = 1 - r * r * r; d.position.set(fx - t * 7 * (1 - q), t / 2 + Math.abs(Math.cos(k * Math.PI * 2.5)) * t * 4.5 * r * r, fz + t * 3 * (1 - q)); d.quaternion.copy(fin).premultiply(g.setFromAxisAngle(eje, 15 * r * r)); });
    }));
  }
  const sonDado = () => [0, 90, 200, 330, 520].forEach((ms, i) => setTimeout(() => pita(190 - i * 14, .05, 'square'), ms));

  /* ---------- ajedrez ---------- */
  function caballo() {
    const s = new THREE.Shape(); s.moveTo(-.2, 0); s.lineTo(.22, 0); s.bezierCurveTo(.3, .3, .26, .5, .12, .74); s.lineTo(.09, .88); s.lineTo(.0, .78); s.bezierCurveTo(-.12, .74, -.18, .64, -.33, .5); s.lineTo(-.31, .38); s.lineTo(-.2, .36); s.bezierCurveTo(-.1, .42, -.05, .42, -.02, .4); s.bezierCurveTo(-.08, .28, -.2, .18, -.2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: .17, bevelEnabled: true, bevelSize: .035, bevelThickness: .05, bevelSegments: 3, curveSegments: 10 }); g.translate(0, .2, -.085); g.rotateY(Math.PI / 2); return g;
  }
  let geo = null;
  function geos() {
    if (geo) return geo; const B = [[0, 0], [.36, 0], [.37, .07], [.31, .12], [.31, .16], [.2, .24]], esf = (r, y) => { const g = new THREE.SphereGeometry(r, 20, 14); g.translate(0, y, 0); return g; }, bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
    geo = {
      p: [torno(B.concat([[.12, .4], [.1, .52], [.19, .57], [.1, .61]])), esf(.17, .73)],
      r: [torno(B.concat([[.17, .34], [.16, .62], [.25, .7], [.25, .84], [.17, .84], [.17, .78], [0, .78]]))].concat([0, 1, 2, 3, 4, 5].map(i => bx(.09, .1, .09, Math.cos(i * 1.047) * .205, .88, Math.sin(i * 1.047) * .205))),
      n: [torno(B.concat([[0, .25]])), caballo()],
      b: [torno(B.concat([[.12, .42], [.1, .68], [.2, .73], [.11, .78], [.18, .92], [.14, 1.05], [.04, 1.16], [0, 1.17]])), esf(.055, 1.2)],
      q: [torno(B.concat([[.14, .46], [.11, .88], [.22, .95], [.13, 1], [.24, 1.25], [.17, 1.24], [0, 1.18]])), esf(.085, 1.3)].concat([0, 1, 2, 3, 4, 5, 6, 7].map(i => { const g = new THREE.SphereGeometry(.04, 8, 6); g.translate(Math.cos(i * .785) * .215, 1.27, Math.sin(i * .785) * .215); return g; })),
      k: [torno(B.concat([[.15, .48], [.12, .94], [.23, 1.01], [.14, 1.06], [.22, 1.28], [.16, 1.34], [0, 1.37]])), bx(.06, .26, .06, 0, 1.49, 0), bx(.19, .06, .06, 0, 1.51, 0)],
    };
    return geo;
  }
  function ajedrez() {
    const E = escena(9.2, { pol: .66 }); if (!E) return null;
    E.s.add(tablero(8, 8, papel(1024, 1024, x => { for (let i = 0; i < 64; i++) { const a = i % 8, b = i >> 3; x.fillStyle = (a + b) % 2 ? '#a5703f' : '#f0dcb4'; x.fillRect(a * 128, b * 128, 128, 128); x.fillStyle = (a + b) % 2 ? '#f0dcb4' : '#a5703f'; x.font = '800 24px Nunito'; if (a === 0) x.fillText(8 - b, 6, b * 128 + 26); if (b === 7) x.fillText('abcdefgh'[a], a * 128 + 106, 1016); } }), 0x4a2c17));
    const M = { w: mat(0xf3e6c8, { roughness: .35 }), b: mat(0x33241d, { roughness: .32 }) }, piezas = {}, marcas = new THREE.Group(), xz = i => [i % 8 - 3.5, (i >> 3) - 3.5]; E.s.add(marcas);
    for (let i = 0; i < 64; i++) { const [x, z] = xz(i), c = plano(1, 1, invisible(), x, .006, z); c.userData.v = 'c:' + i; c.receiveShadow = false; E.s.add(c); }
    const crea = (p, i) => { const g = new THREE.Group(), t = Ajedrez.bando(p); geos()[p.toLowerCase()].forEach(k => g.add(malla(k, M[t]))); if (p.toLowerCase() === 'n') g.rotation.y = t === 'w' ? .7 : Math.PI + .7; g.position.set(xz(i)[0], 0, xz(i)[1]); g.userData = { v: 'c:' + i, p }; E.s.add(g); return g; };
    E.sincroniza = e => { for (let i = 0; i < 64; i++) { const q = piezas[i], p = e.b[i]; if (q && q.userData.p === p) { q.position.set(xz(i)[0], 0, xz(i)[1]); continue; } if (q) { E.s.remove(q); delete piezas[i]; } if (p) piezas[i] = crea(p, i); } sucia(); };
    E.marca = (e, sel, dest) => {
      vacia(marcas); const pon = (i, c, o) => marcas.add(plano(1, 1, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o }), xz(i)[0], .012, xz(i)[1]));
      (e.ult || []).forEach(i => pon(i, 0xf4b92f, .38)); if (Ajedrez.jaque(e.b, e.t)) pon(e.b.indexOf(e.t === 'w' ? 'K' : 'k'), 0xe02a14, .7); if (sel >= 0) pon(sel, 0xffc61a, .85);
      dest.forEach(i => { const a = new THREE.Mesh(piezas[i] ? new THREE.RingGeometry(.38, .48, 28) : new THREE.CircleGeometry(.16, 24), new THREE.MeshBasicMaterial({ color: 0x14894d, transparent: true, opacity: .9 })); a.rotation.x = -Math.PI / 2; a.position.set(xz(i)[0], .02, xz(i)[1]); marcas.add(a); });
      Object.keys(piezas).forEach(i => { piezas[i].position.y = +i === sel ? .22 : 0; }); sucia();
    };
    E.mueve = async (m, e2, w) => {
      vacia(marcas); const q = piezas[m.d], c = m.ep ? m.a + (w ? 8 : -8) : m.a, v = piezas[c], l = [salta(q, ...xz(m.a), .9, 430)]; q.userData.v = 'c:' + m.a;
      if (v) { delete piezas[c]; const y = v.position.clone(); l.push(anima(520, k => { v.position.set(y.x, y.y + k * 2.2, y.z); v.rotation.z = k * 2; v.scale.setScalar(1 - k * .98); }).then(() => E.s.remove(v))); }
      delete piezas[m.d]; piezas[m.a] = q;
      if (m.enr) { const [d, a] = m.a > m.d ? [m.a + 1, m.a - 1] : [m.a - 2, m.a + 1], t = piezas[d]; delete piezas[d]; piezas[a] = t; t.userData.v = 'c:' + a; l.push(salta(t, ...xz(a), .2, 430)); }
      await Promise.all(l); E.sincroniza(e2);
    };
    return E;
  }

  /* ---------- parchís ---------- */
  function parchis(e, ps) {
    const E = escena(20, { pol: .5 }); if (!E) return null;
    const c = document.createElement('canvas'); c.width = c.height = 1536; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 1536, 1536); tex.needsUpdate = true; sucia(); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Parchis.dibuja(Object.assign({}, e, { f: ps.map(() => []) }), ps).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1536" font-family="sans-serif" '));
    E.s.add(tablero(19, 19, tex));
    const gF = torno([[0, 0], [.42, 0], [.44, .12], [.4, .3], [.3, .36], [.26, .34], [0, .34]]), anillos = new THREE.Group(), COL = ['#f2b705', '#2374c2', '#d23a22', '#2a8a38']; E.s.add(anillos);
    const fs = e.f.map((l, i) => l.map((_, k) => { const g = new THREE.Group(); g.add(malla(gF, mat(COL[e.col[i]], { roughness: .25 }))); const h = new THREE.Mesh(new THREE.SphereGeometry(.75, 8, 6), invisible()); h.userData.paso = true; g.add(h); E.s.add(g); return g; }));
    const xz = (x, i, k) => { const [a, b] = Parchis.sitio(x, i, k); return [a - 9, b - 9]; }, d = dado(E, 1.5);
    const pon = x => fs.forEach((l, i) => l.forEach((f, k) => { const [a, b] = xz(x, i, k); f.position.set(a, 0, b); })); pon(e);
    E.marca = (i, l) => { vacia(anillos); fs.forEach((t, a) => t.forEach((f, k) => { const si = l && a === i && l.indexOf(k) >= 0; f.userData.v = si ? 'f:' + k : ''; f.position.y = si ? .35 : 0; if (si) { const r = new THREE.Mesh(new THREE.TorusGeometry(.62, .09, 8, 30), new THREE.MeshBasicMaterial({ color: 0xffffff })); r.rotation.x = Math.PI / 2; r.position.set(f.position.x, .12, f.position.z); anillos.add(r); } })); sucia(); };
    E.tira = n => lanza(E, [d], [n], 1.5, 0, 0);
    /* Cuenta casilla a casilla desde r0; las demás fichas se recolocan al final. */
    E.mueve = async (x, i, k, r0) => {
      E.marca(0, null); d.visible = false; const t = JSON.parse(JSON.stringify(x)), r1 = x.f[i][k], ms = r1 - r0 > 9 ? 95 : 170;
      for (let r = r0 + 1; r <= r1; r++) { t.f[i][k] = r; await salta(fs[i][k], ...xz(t, i, k), .7, ms); pita(300 + (r % 5) * 25, .03); }
      await E.ajusta(x);
    };
    E.ajusta = x => Promise.all(fs.flatMap((l, a) => l.map((f, q) => { const [X, Z] = xz(x, a, q), lejos = Math.hypot(f.position.x - X, f.position.z - Z); return lejos < .02 ? (f.position.y = 0, null) : salta(f, X, Z, lejos > 2 ? 3.5 : .1, lejos > 2 ? 700 : 120); })));
    return E;
  }

  /* ---------- oca ---------- */
  function oca(ps, pos, iconos) {
    const E = escena(9.6, { pol: .5, lejos: .52 }); if (!E) return null; const u = 150;
    E.s.add(tablero(9, 7, papel(9 * u, 7 * u, x => ESPIRAL.forEach(([a, b], i) => {
      const n = i + 1, ic = iconos[n]; x.fillStyle = n === 63 ? '#9fdba9' : ic === '🦢' ? '#ffe08a' : ic ? '#f9c9a5' : ['#fffaf0', '#f4ead0'][n % 2]; x.fillRect(a * u, b * u, u, u); x.strokeStyle = '#a58c56'; x.lineWidth = 4; x.strokeRect(a * u, b * u, u, u);
      x.fillStyle = '#1d2b27'; x.font = '900 34px Nunito'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(n, a * u + 10, b * u + 38); if (ic) { x.font = '68px sans-serif'; x.textAlign = 'center'; x.fillText(ic, a * u + u / 2 + 10, b * u + 110); }
    }))));
    const d = dado(E, .8), sitio = (n, i, l) => { const [a, b] = ESPIRAL[n - 1], j = l.indexOf(i), c = l.length, r = c > 1 ? .24 : 0, g = j / c * 6.283; return [a - 4 + Math.cos(g) * r, b - 3 + Math.sin(g) * r]; };
    const en = (P, n) => ps.map((_, i) => i).filter(i => P[ps[i].id] === n), fs = ps.map(p => { const g = peon(p.color, inicial(p), ps.length > 6 ? .48 : .6); E.s.add(g); return g; });
    const ajusta = (P, ya) => Promise.all(fs.map((f, i) => { const n = P[ps[i].id], [x, z] = sitio(n, i, en(P, n)); if (ya) { f.position.set(x, 0, z); return null; } return Math.hypot(f.position.x - x, f.position.z - z) > .01 ? salta(f, x, z, .1, 130) : null; }));
    ajusta(pos, true); E.tira = n => lanza(E, [d], [n], .8, 0, 0);
    E.mueve = async (i, de, n, P) => {
      d.visible = false; let q = de;
      for (let k = 0, s = 1; k < n; k++) { if (q === 63) s = -1; q += s; await salta(fs[i], ESPIRAL[q - 1][0] - 4, ESPIRAL[q - 1][1] - 3, .5, 190); pita(300 + k * 30, .04); }
      const f = P[ps[i].id]; if (f !== q) { sonBien(); await salta(fs[i], ESPIRAL[f - 1][0] - 4, ESPIRAL[f - 1][1] - 3, 2, 800); } await ajusta(P);
    };
    return E;
  }

  /* ---------- Magnate ---------- */
  function magnate(ps, e, iconos) {
    const E = escena(12.4, { pol: .5 }); if (!E) return null; const T = Magnate.T, L = 11.7, K = 1.35, u = 130;
    const eje = i => i === 0 ? K / 2 : i === 10 ? L - K / 2 : K + i - .5, gr = c => c <= 10 ? [10 - c, 10] : c <= 20 ? [0, 20 - c] : c <= 30 ? [c - 20, 0] : [10, c - 30], anc = i => i === 0 || i === 10 ? K : 1, cen = c => { const [a, b] = gr(c); return [eje(a) - L / 2, eje(b) - L / 2]; };
    E.s.add(tablero(L, L, papel(Math.round(L * u), Math.round(L * u), x => {
      x.fillStyle = '#cfe6d3'; x.fillRect(0, 0, L * u, L * u); x.save(); x.translate(L * u / 2, L * u / 2); x.rotate(-.5); x.fillStyle = '#c0392b'; x.fillRect(-340, -80, 680, 160); x.fillStyle = '#fff'; x.font = '130px Lilita'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAGNATE', 0, 8); x.restore();
      T.forEach((q, c) => {
        const [a, b] = gr(c), w = anc(a) * u, h = anc(b) * u, X = eje(a) * u - w / 2, Y = eje(b) * u - h / 2; x.fillStyle = '#fffaf0'; x.fillRect(X, Y, w, h); if (q.t === 'calle') { x.fillStyle = Magnate.GR[q.g]; x.fillRect(X, Y, w, 30); } x.strokeStyle = '#43523f'; x.lineWidth = 3; x.strokeRect(X, Y, w, h);
        x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#1d2b27'; const ic = iconos(c); if (ic) { x.font = '46px sans-serif'; x.fillText(ic, X + w / 2, Y + 50); }
        const ls = q.n.length > 11 ? q.n.split(/ (?=\S+$)/) : [q.n]; x.font = '900 21px Nunito'; ls.forEach((t, k) => x.fillText(t, X + w / 2, Y + (ic ? 76 : 60) + k * 22, w - 6)); if (q.p) { x.font = '800 18px Nunito'; x.fillText(q.p + ' €', X + w / 2, Y + h - 12); }
      });
    }), 0x2f4a3c));
    T.forEach((_, c) => { const [a, b] = gr(c), [x, z] = cen(c), p = plano(anc(a), anc(b), invisible(), x, .006, z); p.receiveShadow = false; p.userData.v = 'ver:' + c; E.s.add(p); });
    const obras = new THREE.Group(), ds = [dado(E, .8), dado(E, .8)], mc = mat(0x2f9e44), mh = mat(0xd0342c), gT = new THREE.ConeGeometry(.16, .14, 4); gT.rotateY(Math.PI / 4); E.s.add(obras);
    const fs = ps.map(p => { const g = peon(p.color, inicial(p), .6); E.s.add(g); return g; }), donde = ps.map((_, i) => e.pos[i]); let visto = '';
    const sitio = (i, c, P) => { const l = ps.map((_, k) => k).filter(k => !e.fuera[k] && P[k] === c), [x, z] = cen(c), g = l.indexOf(i) / l.length * 6.283, r = l.length > 1 ? .27 : 0; return [x + Math.cos(g) * r, z + .12 + Math.sin(g) * r]; };
    /* Coloca casas, dueños e hipotecas, y mueve los peones casilla a casilla si es hacia delante. */
    E.sincroniza = async ya => {
      const k = JSON.stringify([e.due, e.casas, e.hip]);
      if (k !== visto) {
        visto = k; vacia(obras);
        Object.keys(e.due).map(Number).forEach(c => {
          const [x, z] = cen(c), [a, b] = gr(c), w = anc(a), h = anc(b), n = e.casas[c] || 0; obras.add(caja(w * .9, .07, .1, mat(ps[e.due[c]].color), [x, .035, z + h / 2 - .06]));
          if (e.hip[c]) obras.add(plano(w, h, new THREE.MeshBasicMaterial({ color: 0x30302a, transparent: true, opacity: .55 }), x, .01, z));
          if (n === 5) { obras.add(caja(.5, .34, .24, mh, [x, .17, z - h / 2 + .13])); const t = malla(gT, mh, [x, .42, z - h / 2 + .13]); t.scale.set(2, 1.1, 1); obras.add(t); } else for (let q = 0; q < n; q++) { const X = x + (q - (n - 1) / 2) * .235; obras.add(caja(.17, .16, .18, mc, [X, .08, z - h / 2 + .12])); obras.add(malla(gT, mc, [X, .23, z - h / 2 + .12])); }
        });
      }
      for (let i = 0; i < ps.length; i++) {
        fs[i].visible = !e.fuera[i]; if (e.fuera[i] || donde[i] === e.pos[i] || ya) { donde[i] = e.pos[i]; continue; }
        const n = (e.pos[i] - donde[i] + 40) % 40;
        if (n <= 12 && !e.preso[i]) for (let k = 1; k <= n; k++) { await salta(fs[i], ...cen((donde[i] + k) % 40), .55, 170); pita(300 + k * 18, .03); } else await salta(fs[i], ...cen(e.pos[i]), 3, 800); donde[i] = e.pos[i];
      }
      await Promise.all(fs.map((f, i) => { if (e.fuera[i]) return null; const [x, z] = sitio(i, e.pos[i], e.pos); if (ya) { f.position.set(x, 0, z); return null; } return Math.hypot(f.position.x - x, f.position.z - z) > .01 ? salta(f, x, z, .08, 130) : null; })); sucia();
    };
    E.sincroniza(true); E.tira = v => lanza(E, ds, v, .8, 0, 1.6); return E;
  }

  /* ---------- cuatro en raya ---------- */
  function cuatro() {
    const E = escena(8.6, { pol: 1.2, polMin: .7, polMax: 1.5, y: .3, lejos: .56 }); if (!E) return null;
    const foco = new THREE.DirectionalLight(0xffffff, 1.6); foco.position.set(1, 3, 9); E.s.add(foco);
    const s = new THREE.Shape(); s.moveTo(-3.7, -3.2); s.lineTo(3.7, -3.2); s.lineTo(3.7, 3.2); s.lineTo(-3.7, 3.2); s.lineTo(-3.7, -3.2);
    for (let x = 0; x < 7; x++) for (let y = 0; y < 6; y++) { const h = new THREE.Path(); h.absarc(x - 3, y - 2.5, .41, 0, 6.2832, true); s.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: false, curveSegments: 18 }), az = mat(0x1f63ad, { roughness: .35 }); [.13, -.27].forEach(z => { const p = malla(g, az, [0, 0, z]); p.userData.paso = true; E.s.add(p); });
    E.s.add(caja(.3, .3, 2.6, az, [-3.75, -3.3, 0])); E.s.add(caja(.3, .3, 2.6, az, [3.75, -3.3, 0]));
    for (let x = 0; x < 7; x++) { const c = new THREE.Mesh(new THREE.BoxGeometry(1, 7.8, 1), invisible()); c.position.set(x - 3, .5, 0); c.userData.v = String(x); E.s.add(c); }
    const gd = new THREE.CylinderGeometry(.46, .46, .22, 32); gd.rotateX(Math.PI / 2); const fs = {};
    E.suelta = (x, y, color) => { const f = malla(gd, mat(color, { roughness: .3 }), [x - 3, 4.2, 0]); f.receiveShadow = false; f.userData.paso = true; E.s.add(f); fs[x + ',' + y] = f; const b = y - 2.5, h = 4.2 - b; return anima(260 + h * 75, k => { const q = k < .68 ? 1 - (k / .68) ** 2 : .14 * (1 - ((k - .84) / .16) ** 2); f.position.y = b + h * Math.max(0, q); }); };
    E.gana = l => { const q = l.map(([x, y]) => fs[x + ',' + y]); q.forEach(f => f.material.emissive.set(0xffffff)); return anima(1400, k => q.forEach((f, i) => { f.material.emissiveIntensity = .45 * Math.abs(Math.sin(k * 9.42)); f.rotation.y = suave(Math.min(1, Math.max(0, k * 1.5 - i * .1))) * 6.283; })); };
    return E;
  }
  return { soporta, quiere, limpia, escena: () => act, ajedrez, parchis, oca, magnate, cuatro };
})();
