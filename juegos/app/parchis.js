/* Parchís español. Cada ficha guarda su avance: -1 en casa, 0 salida, 0-63 recorrido, 64-70 pasillo, 71 meta. */
'use strict';
const Parchis = (() => {
  const SAL = [5, 22, 39, 56], SEGUROS = [5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68], META = 71;
  const nueva = (n, nf) => ({ col: n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n), f: Array.from({ length: n }, () => Array(nf).fill(-1)), t: 0, seis: 0, ult: null });
  const abs = (e, i, r) => (SAL[e.col[i]] + r - 1) % 68 + 1;
  const ocup = (e, c) => { const r = []; e.f.forEach((l, i) => l.forEach((x, k) => { if (x >= 0 && x <= 63 && abs(e, i, x) === c) r.push([i, k]); })); return r; };
  const camino = (e, i, k, n) => {
    const r = e.f[i][k]; if (r < 0 || r === META || r + n > META) return false;
    for (let s = r + 1; s <= Math.min(63, r + n); s++) if (ocup(e, abs(e, i, s)).length >= 2) return false;
    return true;
  };
  /* Fichas que puede mover i. En los premios de 20 y 10 no cuentan las reglas del 5 ni del 6. */
  function movs(e, i, n, premio) {
    const l = e.f[i].map((_, k) => k);
    if (!premio && n === 5) {
      const casa = l.filter(k => e.f[i][k] === -1), en = ocup(e, abs(e, i, 0));
      if (casa.length && en.filter(x => x[0] === i).length < 2) return [casa[0]];
    }
    const ok = l.filter(k => camino(e, i, k, n));
    if (!premio && n >= 6) { const bar = ok.filter(k => e.f[i][k] <= 63 && ocup(e, abs(e, i, e.f[i][k])).filter(x => x[0] === i).length === 2); if (bar.length) return bar; }
    return ok;
  }
  /* Mueve la ficha y devuelve el premio: 20 si come, 10 si llega a la meta. */
  function mueve(e, i, k, n) {
    const sale = e.f[i][k] === -1, r = sale ? 0 : e.f[i][k] + n, c = r <= 63 ? abs(e, i, r) : 0;
    let premio = 0, comida = null;
    if (c) {
      const riv = ocup(e, c).filter(x => x[0] !== i);
      if (sale ? ocup(e, c).length >= 2 && riv.length : riv.length && SEGUROS.indexOf(c) < 0) { comida = riv[riv.length - 1]; e.f[comida[0]][comida[1]] = -1; premio = 20; }
    }
    e.f[i][k] = r; e.ult = [i, k]; if (r === META) premio = 10;
    return { premio, comida };
  }
  const gana = e => e.f.findIndex(l => l.every(r => r === META));

  /* Dibujo: rejilla 19×19 con la cruz de 3 de ancho. */
  const XY = [null];
  for (let i = 0; i < 8; i++) XY.push([10, 18 - i]); for (let i = 0; i < 8; i++) XY.push([11 + i, 10]); XY.push([18, 9]);
  for (let i = 0; i < 8; i++) XY.push([18 - i, 8]); for (let i = 0; i < 8; i++) XY.push([10, 7 - i]); XY.push([9, 0]);
  for (let i = 0; i < 8; i++) XY.push([8, i]); for (let i = 0; i < 8; i++) XY.push([7 - i, 8]); XY.push([0, 9]);
  for (let i = 0; i < 8; i++) XY.push([i, 10]); for (let i = 0; i < 8; i++) XY.push([8, 11 + i]); XY.push([9, 18]);
  const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], CASA = [[11, 11], [11, 0], [0, 0], [0, 11]];
  const COL = ['#eeb211', '#2f7fc4', '#d6452b', '#35913f'], NOM = ['amarillas', 'azules', 'rojas', 'verdes'];
  function sitio(e, i, k) {
    const s = e.col[i], r = e.f[i][k], [dx, dy] = DIR[s];
    if (r === -1) return [CASA[s][0] + 2.5 + 2.4 * (k % 2), CASA[s][1] + 2.5 + 2.4 * (k >> 1)];
    if (r === META) { const q = (k - (e.f[i].length - 1) / 2) * .44; return [9 + dx * .95 + dy * q, 9 + dy * .95 + dx * q]; }
    if (r > 63) { const d = 9 - (r - 63), j = e.f[i].map((x, q) => x === r ? q : -1).filter(q => q >= 0), o = (j.indexOf(k) - (j.length - 1) / 2) * .4; return [9 + dx * d + Math.abs(dy) * o, 9 + dy * d + Math.abs(dx) * o]; }
    const c = abs(e, i, r), l = ocup(e, c), p = XY[c]; if (l.length < 2) return p;
    const o = l.findIndex(x => x[0] === i && x[1] === k) ? .24 : -.24, vert = p[1] > 10 || p[1] < 8;
    return vert ? [p[0] + o, p[1]] : [p[0], p[1] + o];
  }
  function dibuja(e, ps, toca) {
    const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#7d6f4c" stroke-width=".05"/>`;
    let s = CASA.map(([x, y], q) => `${R(x, y, 8, 8, COL[q])}<rect x="${x + 1}" y="${y + 1}" width="6" height="6" rx="1" fill="#fff8e8"/>`).join('');
    for (let c = 1; c <= 68; c++) { const [x, y] = XY[c], q = SAL.indexOf(c); s += R(x, y, 1, 1, q >= 0 ? COL[q] : '#fff') + (SEGUROS.indexOf(c) >= 0 && q < 0 ? `<circle cx="${x + .5}" cy="${y + .5}" r=".36" fill="none" stroke="#8d8d8d" stroke-width=".09"/>` : '') + `<text x="${x + .07}" y="${y + .29}" font-size=".27" fill="${q >= 0 ? '#000' : '#6a6a6a'}">${c}</text>`; }
    DIR.forEach(([dx, dy], q) => { for (let d = 8; d >= 2; d--) s += R(9 + dx * d, 9 + dy * d, 1, 1, COL[q]); });
    s += `<path d="M8 11h3L9.5 9.5z" fill="${COL[0]}"/><path d="M11 8v3L9.5 9.5z" fill="${COL[1]}"/><path d="M8 8h3L9.5 9.5z" fill="${COL[2]}"/><path d="M8 8v3L9.5 9.5z" fill="${COL[3]}"/>`;
    ps.forEach((p, i) => { const [x, y] = CASA[e.col[i]]; s += `<text x="${x + 4}" y="${y + .78}" font-size=".85" font-weight="900" text-anchor="middle" fill="${e.col[i] === 0 ? '#1d2b27' : '#fff'}">${esc(p.nombre)}</text>`; });
    e.f.forEach((l, i) => l.forEach((_, k) => {
      const [x, y] = sitio(e, i, k), t = toca && toca[0] === i && toca[1].indexOf(k) >= 0;
      s += `<g ${t ? `data-v="f:${k}" class="movible" role="button" aria-label="Mover ficha ${k + 1}"` : ''}>${t ? `<circle cx="${x + .5}" cy="${y + .5}" r=".95" fill="#000" fill-opacity=".12"/>` : ''}<circle cx="${x + .5}" cy="${y + .5}" r=".42" fill="${COL[e.col[i]]}" stroke="${t ? '#000' : '#4a3b10'}" stroke-width="${t ? .16 : .07}"/><circle cx="${x + .5}" cy="${y + .5}" r=".2" fill="#fff" fill-opacity=".55"/></g>`;
    }));
    return `<svg class="tablero parchis" viewBox="0 0 19 19">${s}</svg>`;
  }
  return { nueva, movs, mueve, gana, dibuja, sitio, abs, ocup, XY, META, NOM };
})();

JUEGOS.push({
  id: 'parchis', grupo: 'mesa', nombre: 'Parchís', icono: '🎲', min: 2, max: 4, guarda: true, tres: true, lema: 'Con barreras, premios de 20 y mucho pique.',
  reglas: ['Con un 5 se saca ficha de casa, y es obligatorio si se puede.', 'Comer una ficha rival da 20 casillas más. Llegar a la meta da 10.', 'Dos fichas juntas hacen barrera y nadie pasa. En las casillas con círculo no se come.', 'Con un 6 repites, y vale 7 si no tienes fichas en casa. Con un 6 hay que abrir tu barrera.', 'Al tercer 6 seguido, la última ficha movida vuelve a casa, salvo que esté en el pasillo.', 'A la meta se llega con el número justo. Puntos: 3 para quien gane.'],
  opciones: [{ id: 'nf', nombre: 'Fichas', def: '4', valores: [['4', '4 cada uno'], ['2', '2, partida rápida']] }],
  async ronda({ ps, o, estado, guarda }) {
    const e = estado || Parchis.nueva(ps.length, +o.nf), E = Tres.quiere() && Tres.parchis(e, ps), D = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    const pan = (txt, bot, toca, d) => { const p = ps[e.t]; return pide(`<div class="lado"><div class="tb">${E ? '' : Parchis.dibuja(e, ps, toca)}</div><div class="panel"><h2>${nom(p)}</h2><p>Fichas ${Parchis.NOM[e.col[e.t]]}</p>${d ? `<span class="dado">${D[d - 1]}</span>` : ''}<p>${txt}</p>${bot ? botones(boton('ok', bot)) : ''}</div></div>`, { hoja: 'ancha', turno: p, monta: () => { if (E) { E.pon($('.tb')); E.marca(toca ? toca[0] : 0, toca && toca[1]); } } }); };
    for (;;) {
      guarda(e); const i = e.t;
      await pan(e.seis ? 'Has sacado un 6: repites.' : 'Te toca tirar.', 'Tirar el dado');
      const d = 1 + azar(6); if (E) await E.tira(d); else pita(330 + d * 40, .12); e.seis = d === 6 ? e.seis + 1 : 0;
      if (e.seis === 3) {
        const u = e.ult, vuelve = u && u[0] === i && e.f[i][u[1]] >= 0 && e.f[i][u[1]] <= 63; if (vuelve) { e.f[i][u[1]] = -1; if (E) await E.ajusta(e); }
        sonMal(); await pan(`Tercer 6 seguido. ${vuelve ? 'La última ficha que moviste vuelve a casa.' : 'Pierdes el turno.'}`, 'Siguiente', null, d);
      } else {
        let n = d === 6 && e.f[i].every(r => r >= 0) ? 7 : d, premio = false;
        for (;;) {
          const l = Parchis.movs(e, i, n, premio);
          if (!l.length) { await pan(premio ? `Nadie puede aprovechar las ${n} del premio.` : `Sale un ${d}. No puedes mover.`, 'Seguir', null, d); break; }
          const sale = e.f[i][l[0]] === -1, v = await pan(sale ? 'Sale un 5: toca la ficha que sale de casa.' : premio ? `Premio: cuenta ${n} con una ficha.` : `Cuenta ${n}. Toca la ficha que quieras mover.`, '', [i, l], d);
          const k = +v.slice(2), r0 = e.f[i][k], r = Parchis.mueve(e, i, k, n); if (E) await E.mueve(e, i, k, r0); else pita(300, .08);
          if (Parchis.gana(e) >= 0) { suma(ps[i], 3); sonBien(); return `<h1>¡Gana ${esc(ps[i].nombre)}!</h1>${Parchis.dibuja(e, ps)}`; }
          if (!r.premio) break;
          sonBien(); n = r.premio; premio = true;
          await pan(r.comida ? `¡Te comes una ficha de ${nom(ps[r.comida[0]])}! Cuentas 20.` : '¡Ficha en la meta! Cuentas 10.', 'Seguir', null, d);
        }
        if (d === 6) continue;
      }
      e.seis = 0; e.ult = null; e.t = (e.t + 1) % ps.length;
    }
  },
});
