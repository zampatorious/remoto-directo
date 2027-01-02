// Juegos con algo secreto y un móvil por persona: nadie tiene que pasar la tablet. Uso: node juegos/test/secretos.js [N/M] [carpeta de capturas]
const { chromium } = require('playwright'), path = require('path'), assert = require('assert'), app = path.join(__dirname, '../app');
const [parte, de] = (/^\d+\/\d+$/.test(process.argv[2] || '') ? process.argv[2] : '1/1').split('/').map(Number), cap = process.argv[3];
(async () => {
  const b = await chromium.launch(), errs = [], NOM = ['Ana', 'Luis', 'Carmen', 'Hugo', 'Nora'];
  const rapido = () => { const V = 15, D = Date.now.bind(Date), t0 = D(), si = setInterval, st = setTimeout; Date.now = () => t0 + (D() - t0) * V; window.setInterval = (f, m) => si(f, m / V); window.setTimeout = (f, m) => st(f, m / V); };
  const nueva = async (vp, n) => { const p = await b.newPage({ viewport: vp }); p.on('pageerror', e => errs.push(n + ': ' + e.message)); await p.addInitScript(rapido); return p; };
  const host = await nueva({ width: 1280, height: 800 }, 'tablet'), tel = [];
  await host.exposeFunction('aMovil', (i, m) => tel[i - 1].evaluate(m => enlaceEvento(JSON.stringify({ t: 'msg', m })), m).catch(e => errs.push(e.message)));
  await host.addInitScript(N => { window.Nativo = { envia: (i, m) => { aMovil(+i, m); }, bt() {}, wifi() {}, zona() {} }; localStorage.jf_vista3d = 'false'; localStorage.jf_jugadores = JSON.stringify(N.map((nombre, i) => ({ id: 'p' + i, nombre, color: '#1f6fb8' }))); }, NOM);
  await host.goto('file://' + path.join(app, 'index.html'));
  for (let i = 1; i <= NOM.length; i++) {
    const t = await nueva({ width: 390, height: 844 }, NOM[i - 1]); tel.push(t);
    await t.exposeFunction('aTablet', m => host.evaluate(([i, m]) => enlaceEvento(JSON.stringify({ t: 'msg', id: i, m })), [i, m]).catch(e => errs.push(e.message)));
    await t.goto('file://' + path.join(app, 'movil.html')); await t.evaluate(() => { window.Nativo = { envia: (_, m) => { aTablet(m); } }; });
    await host.evaluate(i => enlaceEvento(JSON.stringify({ t: 'entra', id: i })), i); await t.click(`.jug:has-text("${NOM[i - 1]}")`); await t.waitForSelector('h1:has-text("Enlazado")');
  }
  // Nada de fuera se cuela como código en un móvil.
  assert.equal(await tel[0].evaluate(() => limpio('<img src=x onerror=alert(1)><p onclick="x()" style="background:url(x)">hola<script>1</scr' + 'ipt></p><a href="javascript:1">y</a>')), '<p>hola</p>');
  let ids = await host.evaluate(() => JUEGOS.filter(j => typeof j.movil === 'string').map(j => j.id)); assert(ids.length >= 16); ids = ids.filter((_, i) => i % de === parte - 1);
  const toca = p => p.evaluate(() => {
    const st = document.querySelector('#stage'), i = st.querySelectorAll('input'); i.forEach((x, k) => { if (x.type !== 'range') x.value = ['mar', 'sol', 'luz', 'pez', 'flor', 'tren'][((Math.random() * 6 + k) | 0) % 6]; });
    const cv = st.querySelector('canvas'); if (cv) { const q = cv.getBoundingClientRect(); ['pointerdown', 'pointermove', 'pointerup'].forEach((t, k) => cv.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: q.left + q.width * (.2 + k * .2), clientY: q.top + q.height * .5 }))); }
    const l = [...st.querySelectorAll('[data-v]:not(:disabled)')].filter(x => x.dataset.v !== 'tablet:' && !/^(c:|g:|borra|vacia)/.test(x.dataset.v)); if (l.length) l[Math.random() * l.length | 0].click();
    return { mal: /undefined|NaN|\[object/.test(st.textContent), ancho: st.scrollWidth > st.clientWidth + 2, hubo: !!l.length };
  });
  for (const id of ids) {
    const usos = new Set(); let pasadas = 0, fin = false, foto = false;
    await host.evaluate(() => { inicio(); }); await host.waitForTimeout(40); await host.click(`[data-v="j:${id}"]`); await host.waitForTimeout(40);
    if (await host.locator('[data-v="o:voto:secreta"]').count()) await host.click('[data-v="o:voto:secreta"]');
    if (id === 'oculta') await host.evaluate(() => { const c = [...document.querySelectorAll('[data-v^="o:modo:"]')].find(x => x.dataset.v !== 'o:modo:auto'); if (c) c.click(); });
    await host.waitForTimeout(40); await host.click('[data-v=ya]');
    for (let k = 0; k < 900 && !fin; k++) {
      await host.waitForTimeout(25);
      const e = await host.evaluate(() => ({ cl: $('#stage').className, pid: oyente && oyente.pid, t: $('#stage').textContent.slice(0, 90) }));
      if (e.cl === 'fin') { fin = true; break; }
      if (e.cl.includes('pasa') && !(id === 'unica' && /Ya tienes tus pistas/.test(e.t))) { pasadas++; errs.push(id + ' pasa la tablet: ' + e.t); }
      if (e.pid) {
        const i = +e.pid.slice(1); usos.add(i); await tel[i].waitForTimeout(25);
        if (cap && !foto) { foto = true; await tel[i].screenshot({ path: path.join(cap, 's_' + id + '.png') }); }
        const r = await toca(tel[i]); if (r.mal || r.ancho) errs.push(`${id} móvil ${JSON.stringify(r)}`);
      } else { const r = await toca(host); if (r.mal) errs.push(id + ' tablet mal'); }
    }
    if (!fin) errs.push(id + ' no acaba');
    if (!usos.size && !['mimica', 'prohibida'].includes(id)) errs.push(id + ' no usa los móviles');
    await host.waitForTimeout(60); for (const t of tel) if (!/Enlazado/.test(await t.textContent('#stage'))) errs.push(id + ' deja algo en un móvil al acabar');
    console.log(id, fin ? 'acaba' : 'NO ACABA', 'móviles usados', usos.size);
  }
  await b.close(); if (errs.length) { console.log('FALLO', [...new Set(errs)].slice(0, 12)); process.exit(1); } console.log('SECRETOS OK');
})().catch(e => { console.error('FALLO', e.message); process.exit(1); });
