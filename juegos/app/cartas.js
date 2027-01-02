/* Brisca y solitario. */
'use strict';
const Brisca = (() => {
  const PTS = { 1: 11, 3: 10, 12: 4, 11: 3, 10: 2 }, ORDEN = [2, 4, 5, 6, 7, 10, 11, 12, 3, 1];
  const fuerza = n => ORDEN.indexOf(n), pts = l => l.reduce((s, c) => s + (PTS[c.n] || 0), 0);
  function reparte(n) {
    let m = []; for (let p = 0; p < 4; p++) for (const k of ORDEN) m.push({ p, n: k });
    if (n === 3) m = m.filter(c => c.p !== 1 || c.n !== 2); // 39 cartas para que salgan bazas justas
    m = baraja(m); const manos = Array.from({ length: n }, () => m.splice(0, 3)), tri = m.shift(); m.push(tri);
    return { m, tri, palo: tri.p, manos, baza: [], pts: Array(n).fill(0), t: 0, bazas: Array(n).fill(0) };
  }
  /* Índice en la baza de la carta ganadora. */
  function gana(baza, palo) {
    let g = 0; baza.forEach((c, i) => { const a = baza[g].c, b = c.c; if (b.p === a.p ? fuerza(b.n) > fuerza(a.n) : b.p === palo) g = i; });
    return g;
  }
  /* El 7 de triunfo se lleva una figura, el as o el tres; el 2, un 4, 5, 6 o 7. */
  function cambio(e, i) {
    if (!e.m.length || e.baza.length || !e.bazas[i]) return -1;
    const con = fuerza(e.tri.n) > fuerza(7) ? 7 : 2; if (e.tri.n === con) return -1;
    return e.manos[i].findIndex(c => c.p === e.palo && c.n === con);
  }
  return { reparte, gana, pts, cambio };
})();

JUEGOS.push({
  id: 'brisca', grupo: 'cartas', nombre: 'La Brisca', icono: '🎴', min: 2, max: 4, guarda: true, movil: true, lema: 'Baraja española. En la misma tablet o con las cartas en el móvil.',
  reglas: ['Cada uno tiene tres cartas. La que queda boca arriba marca el triunfo.', 'Por turnos, echad una carta. No hace falta seguir el palo.', 'Gana la baza la carta más alta del palo de salida, o el triunfo más alto. Orden: as, tres, rey, caballo, sota, 7, 6, 5, 4, 2.', 'Valen: as 11, tres 10, rey 4, caballo 3, sota 2. Gana quien más sume de 120.', 'Quien gana la baza roba primero y sale.', 'Puntos: 2 para quien gane y 1 si empata.', 'Dibujos de la baraja: Basquetteur, en Wikimedia Commons, con licencia CC BY-SA 3.0.'],
  opciones: [{ id: 'eq', nombre: 'Con 4 jugadores', def: 'si', valores: [['si', 'Por parejas'], ['no', 'Cada uno por su cuenta']] }, { id: 'cam', nombre: 'Cambiar el triunfo con el 7 o el 2', def: 'si', valores: [['si', 'Sí, tras ganar una baza'], ['no', 'No']] }],
  async ronda({ ps, o, estado, guarda }) {
    const e = estado || Brisca.reparte(ps.length), n = ps.length, par = n === 4 && o.eq === 'si';
    const eqDe = i => par ? i % 2 : i, nEq = par ? 2 : n, equipo = k => ps.filter((_, i) => eqDe(i) === k);
    const baza = () => e.baza.map(b => ({ c: b.c, q: ps[b.i].nombre }));
    const mesa = () => `<h2>La Brisca</h2><div class="tapete">${e.m.length > 1 ? `<figure><span class="naipe mazo" style="--x:1;--y:4;--g:${Math.ceil(e.m.length / 5)}px" role="img" aria-label="Mazo"></span><figcaption>Mazo</figcaption></figure>` : ''}<figure>${cartaES(e.tri, undefined, e.m.length ? '' : 'gastada')}<figcaption>${e.m.length ? `Triunfo · quedan ${e.m.length}` : `Triunfo: ${PALOS[e.palo]}`}</figcaption></figure>${baza().map(b => `<figure>${cartaES(b.c)}<figcaption>${esc(b.q)}</figcaption></figure>`).join('')}</div>`;
    const vista = (i, txt, toca) => ({ tit: ps[i].nombre, sub: `${txt} Triunfo: ${PALOS[e.palo]}.`, mesa: [{ c: e.tri, q: 'Triunfo' }].concat(baza()), cartas: e.manos[i].map((c, k) => toca ? { p: c.p, n: c.n, v: 'c:' + k } : { p: c.p, n: c.n }) });
    const avisa = () => ps.forEach((p, i) => manda(p, vista(i, i === e.t ? 'Te toca.' : `Juega ${ps[e.t].nombre}.`)));
    while (e.manos.some(m => m.length)) {
      guarda(e); const i = e.t, p = ps[i];
      if (e.baza.length < n) {
        const v = vista(i, 'Te toca: elige una carta.', true), cam = o.cam === 'si' ? Brisca.cambio(e, i) : -1;
        if (cam >= 0) v.bot = [['cambia', `Cambiar tu ${e.manos[i][cam].n} por el triunfo`]];
        ps.forEach((x, k) => { if (k !== i) manda(x, vista(k, `Juega ${p.nombre}.`)); });
        const r = await pideMano(p, v, mesa());
        if (r === 'cambia') { const c = e.manos[i][cam]; e.manos[i][cam] = e.tri; e.tri = c; e.m[e.m.length - 1] = c; continue; }
        e.baza.push({ i, c: e.manos[i].splice(+r.slice(2), 1)[0] }); pita(300, .08); e.t = (i + 1) % n; avisa();
        if (e.baza.length < n) continue;
      }
      const g = e.baza[Brisca.gana(e.baza, e.palo)], val = Brisca.pts(e.baza.map(b => b.c)), w = g.i;
      await di(`${mesa()}<h1>Baza para ${esc(ps[w].nombre)}</h1><p>Vale ${val} ${val === 1 ? 'punto' : 'puntos'}.</p>`, 'Seguir');
      e.pts[w] += val; e.bazas[w]++; e.baza = []; e.t = w;
      if (e.m.length) for (let k = 0; k < n; k++) e.manos[(w + k) % n].push(e.m.shift());
      avisa();
    }
    const tot = Array.from({ length: nEq }, (_, k) => e.pts.reduce((s, x, i) => s + (eqDe(i) === k ? x : 0), 0)), mx = Math.max(...tot), gan = tot.map((x, k) => x === mx ? k : -1).filter(k => k >= 0);
    gan.forEach(k => equipo(k).forEach(p => suma(p, gan.length > 1 ? 1 : 2))); sonBien();
    const nombres = k => equipo(k).map(p => esc(p.nombre)).join(' y ');
    ps.forEach(p => manda(p, { tit: 'Fin de la partida', sub: `${gan.map(k => equipo(k).map(x => x.nombre).join(' y ')).join(', ')}: ${mx} puntos.` }));
    return `<h1>${gan.length > 1 ? 'Empate' : `${equipo(gan[0]).length > 1 ? 'Ganan' : 'Gana'} ${nombres(gan[0])}`}</h1><p>${tot.map((x, k) => `<b>${nombres(k)}</b>: ${x}`).join(' · ')}</p>`;
  },
});

/* Solitario clásico (Klondike). Carta c: palo c / 13, valor c % 13 (0 = as). Columnas t: {c, v: boca arriba}. */
const Solitario = (() => {
  const palo = c => Math.floor(c / 13), val = c => c % 13, roja = c => palo(c) === 1 || palo(c) === 2;
  const nueva = () => { const m = baraja(Array.from({ length: 52 }, (_, i) => i)); return { t: Array.from({ length: 7 }, (_, i) => m.splice(0, i + 1).map((c, k) => ({ c, v: k === i }))), m, d: [], f: [0, 0, 0, 0], n: 0 }; };
  /* Origen: 'd' (descarte), 'f:palo' (base) o 't:columna:posición'. */
  function grupo(e, o) {
    const k = o.split(':');
    if (o === 'd') return e.d.length ? [e.d[e.d.length - 1]] : [];
    if (k[0] === 'f') return e.f[k[1]] ? [+k[1] * 13 + e.f[k[1]] - 1] : [];
    const col = e.t[k[1]]; return col[k[2]] && col[k[2]].v ? col.slice(+k[2]).map(x => x.c) : [];
  }
  function destinos(e, o) {
    const g = grupo(e, o), r = []; if (!g.length) return r;
    const c = g[0], k = o.split(':');
    if (k[0] !== 'f' && g.length === 1 && e.f[palo(c)] === val(c)) r.push('f:' + palo(c));
    e.t.forEach((col, i) => {
      if (k[0] === 't' && +k[1] === i) return;
      const u = col[col.length - 1];
      if (u ? u.v && val(u.c) === val(c) + 1 && roja(u.c) !== roja(c) : val(c) === 12 && !(k[0] === 't' && k[2] === '0')) r.push('t:' + i);
    });
    return r;
  }
  function mueve(e, o, a) {
    const g = grupo(e, o), k = o.split(':'), d = a.split(':');
    if (o === 'd') e.d.pop(); else if (k[0] === 'f') e.f[k[1]]--; else { const col = e.t[k[1]]; col.splice(+k[2]); if (col.length) col[col.length - 1].v = true; }
    if (d[0] === 'f') e.f[d[1]]++; else g.forEach(c => e.t[d[1]].push({ c, v: true }));
    e.n++;
  }
  const roba = (e, n) => { if (e.m.length) for (let i = 0; i < n && e.m.length; i++) e.d.push(e.m.pop()); else { e.m = e.d.reverse(); e.d = []; } e.n++; };
  const resuelto = e => e.f.every(x => x === 13), facil = e => !e.m.length && e.d.length < 2 && e.t.every(c => c.every(x => x.v));
  return { nueva, grupo, destinos, mueve, roba, resuelto, facil, palo, val, roja };
})();

JUEGOS.push({
  id: 'solitario', grupo: 'cartas', nombre: 'Solitario', icono: '♠', min: 1, max: 1, guarda: true, lema: 'El clásico de las siete columnas.',
  reglas: ['Hay que subir los cuatro palos a las bases, del as al rey.', 'En las columnas se ordena hacia abajo, alternando rojo y negro. En un hueco solo entra un rey.', 'Toca una carta: si solo puede ir a un sitio, va sola. Si hay varios, toca el que quieras.', 'Toca el mazo para robar. Se puede deshacer.', 'Puntos: 3 si lo resuelves.'],
  opciones: [{ id: 'n', nombre: 'Robar', def: '1', valores: [['1', 'De una en una'], ['3', 'De tres en tres']] }],
  async ronda({ ps, o, estado, guarda }) {
    let e = estado || Solitario.nueva(); const S = Solitario, hist = [], PA = ['♠', '♥', '♦', '♣'], V = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const carta = (c, v, cl, st) => `<button class="poker ${S.roja(c) ? 'roja' : ''} ${cl || ''}" data-v="${v}" style="${st || ''}" aria-label="${V[S.val(c)]} ${['picas', 'corazones', 'diamantes', 'tréboles'][S.palo(c)]}"><b>${V[S.val(c)]}</b><i>${PA[S.palo(c)]}</i></button>`;
    const tab = (sel, des) => {
      const D = v => des.indexOf(v) >= 0 ? 'dest' : '', g = sel && sel[0] === 't' ? sel.split(':') : null;
      return `<div class="tablero soli"><button class="poker ${e.m.length ? 'dorso' : 'hueco'}" data-v="m" aria-label="${e.m.length ? 'Robar' : 'Volver a empezar el mazo'}">${e.m.length ? e.m.length : '↺'}</button>${e.d.length ? carta(e.d[e.d.length - 1], 'd', sel === 'd' ? 'sel' : '') : '<span class="poker hueco"></span>'}<span></span>` +
        PA.map((p, i) => e.f[i] ? carta(i * 13 + e.f[i] - 1, 'f:' + i, `${D('f:' + i)} ${sel === 'f:' + i ? 'sel' : ''}`) : `<button class="poker hueco ${D('f:' + i)}" data-v="f:${i}" aria-label="Base">${p}</button>`).join('') +
        e.t.map((col, i) => { let y = 0; const cs = col.map((x, k) => { const st = `top:${y}em`; y += x.v ? 1.75 : .7; return x.v ? carta(x.c, `t:${i}:${k}`, `${k === col.length - 1 ? D('t:' + i) : ''} ${g && +g[1] === i && k >= +g[2] ? 'sel' : ''}`, st) : `<span class="poker dorso" style="${st}"></span>`; }).join(''); return `<div class="col" style="height:${Math.max(y, 1.75) + 3.4}em">${cs || `<button class="poker hueco ${D('t:' + i)}" data-v="h:${i}" aria-label="Columna vacía"></button>`}</div>`; }).join('') + '</div>';
    };
    while (!S.resuelto(e)) {
      guarda(e); let sel = null, des = [];
      const v = await pide(`<div class="tb">${tab(null, [])}</div>` + botones(boton('des', 'Deshacer', 'suave'), S.facil(e) ? boton('auto', 'Terminar solo', 'bien') : '', boton('rinde', 'Dejarlo', 'suave')), {
        hoja: 'ancha', al: v => {
          if (v === 'des') return hist.length ? v : undefined;
          if (v === 'm') return e.m.length || e.d.length ? v : undefined;
          if (v === 'auto' || v === 'rinde') return v;
          const k = v.split(':'), a = v[0] === 'f' ? v : 't:' + k[1];
          if (sel && des.indexOf(a) >= 0 && v !== sel) return sel + '>' + a;
          const ds = v[0] === 'h' || v === sel ? [] : S.destinos(e, v);
          if (ds.length === 1 && v[0] !== 'f') return v + '>' + ds[0];
          sel = ds.length ? v : null; des = ds; $('.tb').innerHTML = tab(sel, des); return undefined;
        },
      });
      if (v === 'des') { e = JSON.parse(hist.pop()); continue; }
      if (v === 'rinde') { if (await modal('<h2>¿Dejar este solitario?</h2><p>No se guardará.</p>', [['no', 'Seguir'], ['si', 'Dejarlo', 'suave']]) === 'si') return `<h1>Otra vez será</h1><p>Has subido ${e.f.reduce((a, b) => a + b, 0)} de 52 cartas.</p>`; continue; }
      if (v === 'auto') {
        while (!S.resuelto(e)) { const os = ['d'].concat(e.t.map((c, i) => `t:${i}:${c.length - 1}`)), q = os.find(x => S.destinos(e, x).some(y => y[0] === 'f')); S.mueve(e, q, S.destinos(e, q).find(y => y[0] === 'f')); }
        break;
      }
      hist.push(JSON.stringify(e)); if (hist.length > 300) hist.shift();
      if (v === 'm') S.roba(e, +o.n); else { const [a, b] = v.split('>'); S.mueve(e, a, b); } pita(300, .05);
    }
    suma(ps[0], 3); sonBien(); return `<h1>¡Resuelto!</h1><p>En ${e.n} movimientos.</p>`;
  },
});
