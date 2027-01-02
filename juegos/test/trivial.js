// Comprueba el Trivial: cuántas preguntas hay por tema, que no se repiten y que las opciones son correctas. Uso: node juegos/test/trivial.js [--ver]
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '../app/index.html'));
  const r = await p.evaluate(async () => {
    const s = [], mal = [], muestra = {};
    for (const t of TRIVIA_INDICE) {
      const t0 = performance.now(); let n = 0; const vistas = new Set(); muestra[t.c] = [];
      if (t.id === 'mates') { n = CUENTAS.reduce((a, x) => a + x); } else {
        await cargaTema(t.id); const ms = Math.round(performance.now() - t0); n = TEMAS[t.id].pozos.reduce((a, x) => a + x.length, 0);
        TEMAS[t.id].pozos.forEach((pz, k) => { for (let j = 0; j < 700; j++) { const q = armaPregunta(pz[azar(pz.length)]); if (q.r.length !== 4 || new Set(q.r).size !== 4 || /undefined|\bNaN\b/.test(q.q + q.r.join('')) || /%/.test(q.q) && !/\d ?%/.test(q.q)) mal.push([t.id, q]); if (j < 7) muestra[t.c].push(['F', 'N', 'D'][k] + ' ' + q.q + ' → ' + q.r.join(' / ')); } });
        s.push([t.c, n, TEMAS[t.id].pozos.map(x => x.length).join('+'), ms + ' ms']); }
      if (t.id === 'mates') s.push([t.c, n, CUENTAS.join('+')]);
      // sin repetir: se recorren más de mil seguidas de un nivel
      const nn = t.id === 'mates' ? CUENTAS[1] : TEMAS[t.id].pozos[1].length, v = new Set(); for (let k = 0; k < Math.min(nn, 1500); k++) v.add(sigue('prueba_' + t.id, nn)); if (v.size !== Math.min(nn, 1500)) mal.push([t.id, 'se repiten']);
    }
    for (const niv of ['facil', 'normal', 'dificil']) for (let k = 0; k < 60; k++) { const q = await preguntaTrivia('todas', niv); if (!q || q.r.length !== 4) mal.push(['todas', niv, q]); }
    return { s, mal: mal.slice(0, 12), nmal: mal.length, muestra, mano: TRIVIA.length };
  });
  r.s.forEach(x => console.log(...x)); console.log('a mano', r.mano, '· mal', r.nmal); if (r.nmal) console.log(JSON.stringify(r.mal, null, 1).slice(0, 2500));
  if (process.argv.includes('--ver')) Object.entries(r.muestra).forEach(([c, l]) => console.log('\n## ' + c + '\n' + l.join('\n')));
  const pocas = r.s.filter(x => x[1] < 30000).map(x => x[0]); if (pocas.length) console.log('Menos de 30.000:', pocas.join(', '));
  await b.close(); if (errs.length || r.nmal || pocas.length) { console.log('FALLO', errs.slice(0, 3)); process.exit(1); } console.log('TRIVIAL OK');
})().catch(e => { console.error('FALLO', e.message); process.exit(1); });
