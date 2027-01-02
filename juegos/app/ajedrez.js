/* Ajedrez con las reglas completas. Casillas 0 (a8) a 63 (h1); blancas en mayúscula. */
'use strict';
const Ajedrez = (() => {
  const SALTOS = { n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  SALTOS.q = SALTOS.k = SALTOS.b.concat(SALTOS.r);
  const blanca = p => p !== '' && p === p.toUpperCase(), bando = p => p === '' ? '' : blanca(p) ? 'w' : 'b';
  const dentro = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  const lee = fen => {
    const f = fen.split(' '), b = []; for (const c of f[0].replace(/\//g, '')) if (/\d/.test(c)) for (let i = 0; i < +c; i++) b.push(''); else b.push(c);
    return { b, t: f[1], cast: f[2] === '-' ? '' : f[2], ep: f[3] === '-' ? -1 : f[3].charCodeAt(0) - 97 + 8 * (8 - +f[3][1]), h: 0, rep: {} };
  };
  function atacada(b, c, por) {
    const X = c % 8, Y = c >> 3, es = (x, y, p) => dentro(x, y) && b[y * 8 + x] === (por === 'w' ? p.toUpperCase() : p);
    const dy = por === 'w' ? 1 : -1;
    if (es(X - 1, Y + dy, 'p') || es(X + 1, Y + dy, 'p')) return true;
    if (SALTOS.n.some(([a, d]) => es(X + a, Y + d, 'n')) || SALTOS.k.some(([a, d]) => es(X + a, Y + d, 'k'))) return true;
    for (const [tipo, l] of [['b', SALTOS.b], ['r', SALTOS.r]]) for (const [a, d] of l) {
      let x = X + a, y = Y + d; while (dentro(x, y) && !b[y * 8 + x]) { x += a; y += d; }
      if (es(x, y, tipo) || es(x, y, 'q')) return true;
    }
    return false;
  }
  const jaque = (b, t) => atacada(b, b.indexOf(t === 'w' ? 'K' : 'k'), t === 'w' ? 'b' : 'w');
  function mueve(e, m) {
    const b = e.b.slice(), p = b[m.d], w = e.t === 'w'; let ep = -1, cast = e.cast;
    const come = b[m.a] !== '' || m.ep;
    b[m.a] = m.pro ? (w ? m.pro.toUpperCase() : m.pro) : p; b[m.d] = '';
    if (m.ep) b[m.a + (w ? 8 : -8)] = '';
    if (m.enr) { const [d, a] = m.a > m.d ? [m.a + 1, m.a - 1] : [m.a - 2, m.a + 1]; b[a] = b[d]; b[d] = ''; }
    if (p.toLowerCase() === 'p' && Math.abs(m.a - m.d) === 16) {
      const r = w ? 'p' : 'P', x = m.a % 8; // solo cuenta si hay un peón que pueda comer al paso
      if ((x > 0 && b[m.a - 1] === r) || (x < 7 && b[m.a + 1] === r)) ep = (m.a + m.d) / 2;
    }
    const quita = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
    for (const c of [m.d, m.a]) if (quita[c]) for (const k of quita[c]) cast = cast.replace(k, '');
    return { b, t: w ? 'b' : 'w', cast, ep, h: come || p.toLowerCase() === 'p' ? 0 : e.h + 1, rep: e.rep };
  }
  function legales(e) {
    const r = [], w = e.t === 'w', rival = w ? 'b' : 'w', b = e.b;
    b.forEach((p, d) => {
      if (bando(p) !== e.t) return;
      const x = d % 8, y = d >> 3, k = p.toLowerCase();
      const mete = (a, o) => r.push(Object.assign({ d, a }, o));
      if (k === 'p') {
        const dy = w ? -1 : 1, fin = w ? 0 : 7;
        const pon = (a, o) => (a >> 3) === fin ? ['q', 'r', 'b', 'n'].forEach(pro => mete(a, { pro })) : mete(a, o);
        if (!b[d + 8 * dy]) { pon(d + 8 * dy); if (y === (w ? 6 : 1) && !b[d + 16 * dy]) mete(d + 16 * dy); }
        for (const dx of [-1, 1]) if (dentro(x + dx, y + dy)) { const a = (y + dy) * 8 + x + dx; if (bando(b[a]) === rival) pon(a); else if (a === e.ep) mete(a, { ep: true }); }
        return;
      }
      for (const [dx, dy] of SALTOS[k]) for (let X = x + dx, Y = y + dy; dentro(X, Y); X += dx, Y += dy) {
        const a = Y * 8 + X; if (bando(b[a]) === e.t) break; mete(a); if (b[a] || k === 'n' || k === 'k') break;
      }
      if (k === 'k' && !atacada(b, d, rival)) for (const [c, paso, libres, a] of [['k', d + 1, [d + 1, d + 2], d + 2], ['q', d - 1, [d - 1, d - 2, d - 3], d - 2]])
        if (e.cast.indexOf(w ? c.toUpperCase() : c) >= 0 && libres.every(i => !b[i]) && !atacada(b, paso, rival)) mete(a, { enr: true });
    });
    return r.filter(m => !jaque(mueve(e, m).b, e.t));
  }
  const clave = e => [e.b.map(x => x || '.').join(''), e.t, e.cast, e.ep].join(' ');
  /* Juega y anota la posición para la triple repetición. */
  function juega(e, m) { const n = mueve(e, m); n.rep = m.ep || n.h === 0 ? {} : Object.assign({}, e.rep); const k = clave(n); n.rep[k] = (n.rep[k] || 0) + 1; n.ult = [m.d, m.a]; return n; }
  function final(e) {
    if (!legales(e).length) return jaque(e.b, e.t) ? 'mate' : 'rey ahogado';
    const r = e.b.filter(p => p && p.toLowerCase() !== 'k');
    if (!r.length || (r.length === 1 && /[bn]/i.test(r[0]))) return 'material insuficiente';
    if (e.h >= 100) return 'cincuenta jugadas sin comer ni mover peón';
    return e.rep[clave(e)] >= 3 ? 'triple repetición' : null;
  }
  const inicio = () => { const e = lee('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'); e.rep[clave(e)] = 1; return e; };
  return { lee, legales, mueve, juega, final, jaque, inicio, bando };
})();

JUEGOS.push({
  id: 'ajedrez', grupo: 'mesa', nombre: 'Ajedrez', icono: '♞', min: 2, max: 2, guarda: true, tres: true, lema: 'Un duelo de toda la vida, con todas las reglas.',
  reglas: ['Toca una pieza y se marcan las casillas a las que puede ir.', 'Están incluidos el enroque, la captura al paso y la coronación.', 'La tablet avisa del jaque, el mate y las tablas.', 'En cada ronda se cambian los colores.', 'Puntos: 3 por ganar y 1 para cada uno si hay tablas.'],
  opciones: [{ id: 'gira', nombre: 'Tablero', def: 'no', valores: [['no', 'Fijo, uno a cada lado'], ['si', 'Gira en cada turno']] }],
  async ronda({ ps, o, estado, guarda }) {
    let e = estado || Ajedrez.inicio(); const E = Tres.quiere() && Tres.ajedrez(), G = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }, NP = { k: 'rey', q: 'dama', r: 'torre', b: 'alfil', n: 'caballo', p: 'peón' };
    const quien = t => ps[t === 'w' ? 0 : 1];
    const pieza = p => p ? `<i class="${Ajedrez.bando(p)}">${G[p.toLowerCase()]}</i>` : '';
    const tab = (sel, dest) => {
      const gira = o.gira === 'si' && e.t === 'b', rey = Ajedrez.jaque(e.b, e.t) ? e.b.indexOf(e.t === 'w' ? 'K' : 'k') : -1; let h = '';
      for (let i = 0; i < 64; i++) {
        const c = gira ? 63 - i : i, p = e.b[c], x = c % 8, y = c >> 3;
        h += `<button data-v="c:${c}" class="${(x + y) % 2 ? 'os' : ''} ${c === sel ? 'sel' : ''} ${dest.indexOf(c) >= 0 ? 'dest' : ''} ${e.ult && e.ult.indexOf(c) >= 0 ? 'ult' : ''} ${c === rey ? 'jaque' : ''}" aria-label="${'abcdefgh'[x]}${8 - y}${p ? ', ' + NP[p.toLowerCase()] + (Ajedrez.bando(p) === 'w' ? ' blanco' : ' negro') : ''}">${pieza(p)}</button>`;
      }
      return `<div class="tablero ajedrez">${h}</div>`;
    };
    const comidas = t => { const ini = t === 'w' ? 'QRRBBNNPPPPPPPP' : 'qrrbbnnpppppppp', q = e.b.slice(); return [...ini].filter(p => { const i = q.indexOf(p); if (i >= 0) { q[i] = ''; return false; } return true; }).map(pieza).join(''); };
    for (;;) {
      guarda(e); const fin = Ajedrez.final(e), p = quien(e.t);
      if (fin) {
        if (fin === 'mate') { const g = quien(e.t === 'w' ? 'b' : 'w'); suma(g, 3); sonBien(); return `<h1>Jaque mate. ¡Gana ${esc(g.nombre)}!</h1>${tab(-1, [])}`; }
        ps.forEach(x => suma(x, 1)); return `<h1>Tablas</h1><p>Por ${fin}.</p>${tab(-1, [])}`;
      }
      const ls = Ajedrez.legales(e), movibles = ls.map(m => m.d); let sel = -1;
      const v = await pide(`<div class="lado"><div class="tb">${E ? '' : tab(-1, [])}</div><div class="panel"><h2>${nom(p)}</h2><p>Mueven ${e.t === 'w' ? 'blancas' : 'negras'}.${Ajedrez.jaque(e.b, e.t) ? ' <b class="error">¡Jaque!</b>' : ''}</p><div class="comidas">${comidas('w')}</div><div class="comidas">${comidas('b')}</div>${botones(boton('tablas', 'Tablas', 'suave'), boton('rinde', 'Rendirse', 'suave'))}</div></div>`, {
        hoja: 'ancha', turno: p,
        monta: () => { if (E) { E.pon($('.tb')); E.sincroniza(e); E.marca(e, -1, []); E.gira(o.gira === 'si' && e.t === 'b' ? Math.PI : 0); } },
        al: v => {
          if (v.slice(0, 2) !== 'c:') return v;
          const c = +v.slice(2), m = ls.filter(x => x.d === sel && x.a === c);
          if (m.length) return 'm:' + c;
          sel = movibles.indexOf(c) >= 0 && c !== sel ? c : -1;
          const ds = ls.filter(x => x.d === sel).map(x => x.a); if (E) E.marca(e, sel, ds); else $('.tb').innerHTML = tab(sel, ds); return undefined;
        },
      });
      const otro = quien(e.t === 'w' ? 'b' : 'w');
      if (v === 'rinde') { if (await modal(`<h2>¿${esc(p.nombre)} se rinde?</h2>`, [['no', 'Seguir jugando'], ['si', 'Rendirse', 'suave']]) !== 'si') continue; suma(otro, 3); return `<h1>¡Gana ${esc(otro.nombre)}!</h1><p>${nom(p)} se ha rendido.</p>`; }
      if (v === 'tablas') { if (await modal(`<h2>${esc(otro.nombre)}, ¿aceptas tablas?</h2>`, [['no', 'No'], ['si', 'Aceptar tablas', 'suave']]) !== 'si') continue; ps.forEach(x => suma(x, 1)); return '<h1>Tablas</h1><p>De común acuerdo.</p>'; }
      const ms = ls.filter(x => x.d === sel && x.a === +v.slice(2)); let m = ms[0];
      if (ms.length > 1) { const k = await modal('<h2>El peón corona. ¿En qué se convierte?</h2>', [['q', 'Dama'], ['r', 'Torre'], ['b', 'Alfil'], ['n', 'Caballo']]); if (!k) continue; m = ms.find(x => x.pro === k); }
      const w = e.t === 'w'; e = Ajedrez.juega(e, m); if (E) await E.mueve(m, e, w); pita(300, .08);
    }
  },
});
