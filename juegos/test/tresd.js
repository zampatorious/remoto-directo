// Juega en 3D con toques de verdad sobre el lienzo. Uso: node juegos/test/tresd.js [carpeta de capturas]
const { chromium } = require('playwright'), path = require('path');
const cap = process.argv[2], LIM = 50000;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let mal = 0;
  const juega = async (id, vp) => {
    const p = await b.newPage({ viewport: vp }), errs = [], vistas = {}; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => raf(t => f(t * 12)); // animaciones x12
      if (!localStorage.jf_jugadores) { localStorage.jf_vista3d = 'true'; localStorage.jf_jugadores = JSON.stringify(['Ana', 'Luis', 'Carmen', 'Hugo'].map((nombre, i) => ({ id: 'p' + i, nombre, color: ['#d6452b', '#1f6fb8', '#e0a100', '#7a3fa0'][i] }))); }
    });
    await p.goto('file://' + path.join(__dirname, '../app/index.html')); await p.waitForTimeout(500); await p.click(`[data-v="j:${id}"]`); await p.waitForTimeout(320); await p.click('[data-v=ya]');
    let toques = 0, pasos = 0, fin = false; const t0 = Date.now();
    try {
      while (!fin && Date.now() - t0 < LIM) {
        await p.waitForTimeout(310); pasos++;
        const r = await p.evaluate(() => {
          const mo = $('#modal'); if (!mo.hidden) { mo.querySelector('[data-v]').click(); return {}; }
          const st = $('#stage'); if (st.className === 'fin') return { fin: true };
          if (!st.onclick) return {};
          const E = Tres.escena(), cv = $('.c3d', st), l = [];
          if (cv && E) { E.camara(); E.cam.updateMatrixWorld(); const q = cv.getBoundingClientRect(); E.s.traverse(o => { const v = o.userData.v; if (v && !/^ver:/.test(v)) { const w = o.getWorldPosition(new THREE.Vector3()).project(E.cam); l.push({ v, x: q.left + (w.x + 1) / 2 * q.width, y: q.top + (1 - w.y) / 2 * q.height }); } }); }
          const bs = $$('[data-v]:not(:disabled)', st).filter(x => x !== cv && !/^(rinde|tablas|acaba|gest|trato)$/.test(x.dataset.v));
          if (bs.length) { bs[0].click(); return {}; }
          if (!l.length) return {};
          if (JUEGOS.find(j => j.id === 'ajedrez') === partida.juego) { // una jugada legal al azar
            const e = lee('s_ajedrez').estado, m = uno(Ajedrez.legales(e)), de = l.find(x => x.v === 'c:' + m.d), a = l.find(x => x.v === 'c:' + m.a); return { t: [de, a] };
          }
          return { t: [uno(l)] };
        });
        fin = r.fin; for (const t of r.t || []) { await p.mouse.click(t.x, t.y); toques++; }
        if (cap && (pasos === 14 || pasos === 40)) await p.screenshot({ path: path.join(cap, `t_${id}_${vp.width}_${pasos}.png`) });
      }
    } catch (e) { errs.push(e.message); }
    const avance = await p.evaluate(() => JSON.stringify(lee('s_' + partida.juego.id, null) || '').length).catch(() => 0);
    const ok = !errs.length && pasos > 15 && (toques > 3 || id === 'oca' || id === 'magnate'); if (!ok) mal++;
    console.log(ok ? 'ok   ' : 'FALLO', id, vp.width, `${pasos} pasos, ${toques} toques`, fin ? 'terminada' : 'a medias', avance, errs.slice(0, 2).join('|')); await p.close();
  };
  const H = { width: 1280, height: 800 }, V = { width: 800, height: 1280 };
  await Promise.all([['ajedrez', H], ['parchis', H], ['magnate', V], ['oca', H], ['cuatro', V]].map(x => juega(...x)));
  await b.close(); process.exit(mal ? 1 : 0);
})();
