// Juega solo a todos los juegos con varios tamaños de mesa. Uso: node juegos/test/prueba.js
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const url = 'file://' + path.join(__dirname, '../app/index.html');
(async () => {
  const b = await chromium.launch(); let fallos = 0;
  const abre = async (n, vp) => {
    const p = await b.newPage({ viewport: vp || { width: 1280, height: 800 } });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
    await p.addInitScript(n => { // tiempo x120
      const V = 120, D = Date.now.bind(Date), t0 = D(), si = setInterval, st = setTimeout;
      Date.now = () => t0 + (D() - t0) * V; window.setInterval = (f, m) => si(f, m / V); window.setTimeout = (f, m) => st(f, m / V);
      localStorage.jf_vista3d = 'false'; // el 3D tiene su propia prueba
      if (!localStorage.jf_jugadores) localStorage.jf_jugadores = JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, nombre: ['Ana', 'Luis', 'Carmen', 'Hugo', 'Nora', 'Abuelo Paco', 'Inés', 'Teo', 'Marta', 'Leo', 'Sara', 'Iván'][i], color: ['#d6452b', '#1f6fb8', '#e0a100', '#7a3fa0', '#2e8b3d', '#d4488e', '#0f8f94', '#8a5a2b', '#4a4fc4', '#6f7d12', '#b02a4c', '#4d5a63'][i] })));
    }, n);
    await p.goto(url); return p;
  };
  const p0 = await abre(3);
  const r = await p0.evaluate(() => {
    const t = Array.from({ length: 7 }, () => Array(6).fill(null)); [0, 1, 2, 3].forEach(i => { t[i][i] = 'a'; });
    return { oca: [5, 6, 19, 42, 58, 59, 63, 65, 64].map(n => casillaOca(n)), esp: new Set(ESPIRAL.map(String)).size, diag: cuatroEnRaya(t, 1, 1), no: cuatroEnRaya([['a', 'a', 'a', null, null, null], [], [], [], [], [], []], 0, 2), ids: JUEGOS.map(j => [j.id, j.min, (j.opciones || []).map(o => [o.id, o.valores.length])]) };
  });
  assert.deepStrictEqual(r.oca.map(x => x.n), [9, 12, 19, 30, 1, 63, 63, 61, 62]); assert(r.oca[5].gana && r.oca[6].gana && !r.oca[7].gana);
  assert.equal(r.esp, 63); assert.equal(r.diag.length, 4); assert.equal(r.no, null);
  const casos = []; for (const [id, min, ops] of r.ids) for (const n of [min, 7, 12]) casos.push([id, ops, n]);
  const [parte, de] = (process.argv[2] || '1/1').split('/').map(Number); // p. ej. 2/3: solo el segundo tercio
  casos.splice(0, casos.length, ...casos.filter((_, i) => i % de === parte - 1));
  const juega = async ([id, ops, n]) => {
    const vp = n === 7 ? { width: 800, height: 1280 } : { width: 1280, height: 800 };
    const p = await abre(n, vp); let pasos = 0, rondas = 0; const vistas = new Set();
    try {
      await p.click(`[data-v="j:${id}"]`);
      for (const [o, k] of ops) await p.locator(`[data-v^="o:${o}:"]`).nth(Math.floor(Math.random() * k)).click({ timeout: 2000 });
      while (rondas < 2 && pasos++ < 9000) {
        await p.waitForTimeout(12);
        const e = await p.evaluate(({ pasos }) => {
          const mo = document.querySelector('#modal'); if (!mo.hidden) { const l = [...mo.querySelectorAll('[data-v]')], si = l.find(x => x.dataset.v === 'si'); (si && Math.random() < .2 ? si : l.find(x => x.dataset.v !== 'si')).click(); return 'x'; }
          const st = document.querySelector('#stage'), h = st.firstElementChild; if (!h) return 'x';
          const an = h.scrollWidth > h.clientWidth + 2 || document.querySelector('#stage').scrollWidth > st.clientWidth + 2;
          const und = /undefined|NaN|\[object/.test(h.textContent);
          if (st.className === 'fin') { const v = h.querySelector('[data-v=otra]'); v && v.click(); return v ? 'fin' : 'x'; }
          h.querySelectorAll('.txt').forEach((x, i) => { x.value = ['mar', 'sol', 'luz', 'pez', 'flor', 'tren', 'nube'][(pasos * 3 + i * 5) % 7]; });
          const cv = h.querySelector('canvas');
          if (cv) { const q = cv.getBoundingClientRect(), ev = (t, k) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: q.left + q.width * ((pasos * .13 + k) % 1), clientY: q.top + q.height * ((pasos * .29 + k * .7) % 1) })); ev('pointerdown', .1); ev('pointermove', .3); ev('pointermove', .5); ev('pointerup', .5); }
          let bs = [...h.querySelectorAll('[data-v]:not(:disabled)')].filter(x => x.dataset.v !== 'borra' && x.dataset.v !== 'vacia' && !/^(ver|vista):/.test(x.dataset.v));
          const pone = bs.filter(x => x.classList.contains('dest')); if (pone.length) bs = pone;
          const ok = bs.find(x => x.dataset.v === 'ok'); const t = ok && Math.random() < .8 ? ok : bs[Math.floor(Math.random() * bs.length)];
          t && t.dispatchEvent(new MouseEvent('click', { bubbles: true })); return an ? 'ancho' : und ? 'undef:' + h.textContent.slice(0, 200) : '';
        }, { pasos });
        if (e === 'fin') rondas++; else if (e && e !== 'x') vistas.add(e);
      }
    } catch (e) { p.errs.push(e.message.slice(0, 200)); }
    const mal = p.errs.length || rondas < 2 || vistas.size; if (mal) fallos++;
    console.log(mal ? 'FALLO' : 'ok   ', id, n + 'j', pasos + ' pasos', [...vistas].join('|'), p.errs.slice(0, 2).join('|')); await p.close();
  };
  const par = 3 * require('os').cpus().length;
  await Promise.all(Array.from({ length: par }, async () => { while (casos.length) await juega(casos.pop()); }));
  await b.close(); console.log(fallos ? fallos + ' fallos' : 'TODO OK'); process.exit(fallos ? 1 : 0);
})();
