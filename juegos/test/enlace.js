// Prueba el enlace de verdad: servidor de la app, una tablet y dos móviles jugando a la brisca y al Magnate.
// Uso: node juegos/test/enlace.js [carpeta de capturas]   (necesita JDK 17+)
const { chromium } = require('playwright'), { execFileSync, spawn } = require('child_process'), path = require('path'), fs = require('fs'), os = require('os'), assert = require('assert');
const raiz = path.join(__dirname, '..'), app = path.join(raiz, 'app'), src = path.join(raiz, 'android/src/com/familia/juegos'), cap = process.argv[2];
(async () => {
  const obra = fs.mkdtempSync(path.join(os.tmpdir(), 'mesa-'));
  execFileSync('javac', ['-encoding', 'UTF-8', '-d', obra, path.join(src, 'Movil.java'), path.join(src, 'Servidor.java'), path.join(src, 'Tubo.java'), path.join(__dirname, 'Mesa.java')], { stdio: ['ignore', 'ignore', 'pipe'] });
  const java = spawn('java', ['-cp', obra, 'com.familia.juegos.Mesa', app], { stdio: ['pipe', 'pipe', 'ignore'] });
  const b = await chromium.launch(), errs = [], duerme = ms => new Promise(r => setTimeout(r, ms));
  let host = null, puerto = 0, resto = '', cola = Promise.resolve();
  const ev = e => { cola = cola.then(() => host.evaluate(t => window.enlaceEvento(t), JSON.stringify(e))).catch(x => errs.push(x.message)); };
  java.stdout.setEncoding('utf8'); java.stdout.on('data', d => { resto += d; const l = resto.split('\n'); resto = l.pop(); l.forEach(x => { const [t, i, m] = x.split('\t'); if (t === 'puerto') puerto = +i; else if (t === 'baja' || t === 'cierra') aire(t, +i, m); else ev(t === 'msg' ? { t, id: +i, m } : { t, id: +i }); }); });
  // Bluetooth de mentira: el navegador ve navigator.bluetooth y los trozos pasan por Tubo.java.
  const aires = {}; let nAire = 0;
  const aire = (t, i, m) => { if (t === 'cierra') aires[i].evaluate(() => window.corta()).catch(() => {}); else aires[i].evaluate(x => window.baja(x), m).then(() => java.stdin.write(`bta\t${i}\n`)).catch(() => {}); };
  const ponAire = async p => {
    await p.exposeFunction('haz', (que, i, x) => { if (que === 'bt+') { i = ++nAire; aires[i] = p; } java.stdin.write(`${que}\t${i}${x ? '\t' + x : ''}\n`); return i; });
    await p.addInitScript(() => {
      let id = 0, con = false; const d = new EventTarget(), car = new EventTarget(), b64 = b => btoa(String.fromCharCode(...b));
      window.baja = x => { car.value = new DataView(Uint8Array.from(atob(x), c => c.charCodeAt(0)).buffer); car.dispatchEvent(new Event('characteristicvaluechanged')); };
      window.corta = () => { if (!con) return; con = false; haz('bt-', id); d.dispatchEvent(new Event('gattserverdisconnected')); };
      car.startNotifications = async () => {};
      d.gatt = { connect: async () => { id = await haz('bt+', 0); con = true; return { getPrimaryService: async u => ({ getCharacteristic: async c => c[7] === '3' ? car : { writeValueWithResponse: async b => { if (b.length > 20) throw Error('trozo'); await haz('btx', id, b64(b)); } } }) }; } };
      Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async o => { window.pidio = o; return d; } } });
    });
  };
  const vigila = p => { p.on('pageerror', e => errs.push(e.message)); return p; };
  while (!puerto) await duerme(50);
  const url = `http://127.0.0.1:${puerto}/#clave123`;
  host = vigila(await b.newPage({ viewport: { width: 1280, height: 800 } }));
  await host.exposeFunction('aJava', (i, m) => java.stdin.write(i + '\t' + m + '\n')); await host.exposeFunction('daRed', t => ev(t === 'zona' ? { t, ssid: 'AndroidShare_12;34', clave: 'abcd1234efgh', l: [url] } : { t, l: [url], nombre: 'Tablet de casa', url: url.replace('#', '#bt.') }));
  await host.addInitScript(() => {
    window.Nativo = { bt: () => { daRed('bt'); }, envia: (i, m) => { aJava(i, m); }, wifi: () => { daRed('wifi'); }, zona: () => { daRed('zona'); } };
    if (!localStorage.jf_jugadores) localStorage.jf_jugadores = JSON.stringify([['Ana', '#d6452b'], ['Luis', '#1f6fb8'], ['Nora', '#2e8b3d']].map(([nombre, color], i) => ({ id: 'p' + i, nombre, color })));
  });
  await host.goto('file://' + path.join(app, 'index.html'));
  const foto = (p, n) => cap ? p.screenshot({ path: path.join(cap, n + '.png') }) : null;
  const toca = async (p, s) => { await p.waitForTimeout(320); await p.locator(s).first().click({ timeout: 5000 }); };
  await toca(host, '[data-v=moviles]'); await toca(host, '[data-v=emite]'); await host.waitForSelector('.pasos .qr'); await foto(host, 'm0_bt'); await toca(host, '[data-v="via:zona"]'); await toca(host, '[data-v=crea]'); await host.waitForSelector('.pasos .qr');
  assert.equal(await host.evaluate(() => qrWifi(red)), 'WIFI:T:WPA;S:AndroidShare_12\\;34;P:abcd1234efgh;;');
  const movil = async (n, bt) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = vigila(await c.newPage()); if (bt) await ponAire(p); await p.goto(bt ? url.replace('#', '#bt.') : url); if (bt) await toca(p, '[data-v=ok]'); await p.waitForSelector('.jug'); await toca(p, `.jug:has-text("${n}")`); await p.waitForSelector('h1:has-text("Enlazado")'); return p; };
  let ana = await movil('Ana'), luis = await movil('Luis', true); await host.waitForFunction(() => enlazados().length === 2); await foto(host, 'm1_enlazar');
  // Sin la clave no se entra, y solo se sirven los ficheros del mando.
  const est = (r, o) => fetch(`http://127.0.0.1:${puerto}${r}`, o).then(x => x.status);
  assert.equal(await est('/baraja.webp'), 200);
  assert.deepEqual([await est('/ev?k=mala&c=x'), await est('/di?c=x', { method: 'POST', body: '{}' }), await est('/data.js'), await est('/../AndroidManifest.xml'), await est('/di?k=clave123&c=nadie', { method: 'POST', body: '{}' })], [403, 403, 404, 404, 410]);

  await toca(host, '[data-v=ok]'); await toca(host, '[data-v="j:brisca"]'); await toca(host, '[data-v=ya]');
  const jug = { Ana: ana, Luis: luis }; let movidas = 0, pases = 0; const cortes = {};
  for (let k = 0; k < 900 && !(await host.evaluate(() => $('#stage').className === 'fin')); k++) {
    await host.waitForTimeout(40);
    const t = await host.evaluate(() => ({ quien: oyente && jugadores.find(p => p.id === oyente.pid).nombre, cl: $('#stage').className, ok: !!$('#stage [data-v=ok]'), carta: !!$('#stage .mano [data-v]') }));
    if (t.quien) {
      const p = jug[t.quien]; await p.waitForSelector('.mano button.naipe', { timeout: 5000 });
      if (movidas === 4) { await foto(host, 'm2_mesa'); await foto(p, 'm3_mano'); }
      if (movidas > 5 && !cortes[t.quien]) { cortes[t.quien] = true; if (t.quien === 'Luis') await p.evaluate(() => corta()); else await p.reload(); await p.waitForTimeout(200); await p.waitForSelector('.mano button.naipe', { timeout: 8000 }); } // se corta y vuelve con su mano
      const otro = jug[t.quien === 'Ana' ? 'Luis' : 'Ana']; assert.equal(await otro.locator('.mano button').count(), 0, 'solo toca quien tiene el turno');
      await toca(p, '.mano button.naipe'); movidas++; await host.waitForFunction(q => !oyente || jugadores.find(p => p.id === oyente.pid).nombre !== q || $('#stage [data-v=ok]'), t.quien, { timeout: 5000 });
    } else if (t.cl === 'pasa' || (t.ok && !t.carta)) { if (t.cl === 'pasa') { pases++; assert(/Nora/.test(await host.textContent('#stage'))); } await host.waitForTimeout(300); await host.evaluate(() => $('#stage [data-v=ok]').click()); }
    else if (t.carta) { await host.waitForTimeout(300); await host.evaluate(() => $('#stage .mano button.naipe').click()); }
  }
  assert.equal(Object.keys(cortes).length, 2); assert.equal(movidas, 26); assert.equal(pases, 13); await foto(host, 'm4_fin');
  const pts = (await host.textContent('.hoja p')).match(/: (\d+)/g).reduce((s, x) => s + +x.slice(2), 0); assert.equal(pts, 120);

  await toca(host, '[data-v=fin]'); await toca(host, '[data-v="j:magnate"]'); await toca(host, '[data-v=ya]');
  for (let k = 0; k < 90; k++) { await host.waitForTimeout(310); if (await host.evaluate(() => { if (M_ok()) return true; const q = ['compra', 'tirar', 'ok', 'pasa', 'dobles', 'paso'].map(v => $(`#stage [data-v=${v}]`)).find(Boolean); if (q) q.click(); return false; function M_ok() { const s = lee('s_magnate', null); return s && Object.values(s.estado.due).filter(x => x === jugadores.findIndex(p => p.nombre === 'Ana')).length > 1 && s.ids[0] === 'p0'; } }).catch(() => false)) break; }
  await host.waitForTimeout(300); const sal = await ana.textContent('h1'); assert(/^\d+ €$/.test(sal), sal); await foto(host, 'm5_magnate'); await foto(ana, 'm6_props');
  await toca(host, '[data-t=salir]'); await toca(host, '#modal [data-v=si]'); await ana.waitForSelector('h1:has-text("Enlazado")');
  await toca(host, '[data-v="j:magnate"]'); assert.equal(await host.locator('[data-v=sigue]').count(), 1);
  // Con la opción de la tablet nadie usa su móvil, aunque esté enlazado.
  await toca(host, '[data-v="manos:tablet"]'); await toca(host, '[data-t=salir]'); await toca(host, '[data-v="j:brisca"]'); await foto(host, 'm7_donde'); await toca(host, '[data-v=ya]');
  await host.waitForSelector('.pasa'); await toca(host, '[data-v=ok]'); await host.waitForSelector('.secreta .mano button.naipe'); await foto(host, 'm8_tablet');
  // Por Bluetooth, sin la clave no se entra.
  const malo = vigila(await b.newPage()); await ponAire(malo); await malo.goto(url.replace('#clave', '#bt.mala')); await toca(malo, '[data-v=ok]'); await malo.waitForSelector('h1:has-text("otra vez")'); assert.equal(await malo.locator('.jug').count(), 0); await malo.close();
  await ana.close(); await host.waitForFunction(() => enlazados().length === 1, null, { timeout: 15000 });
  assert.deepEqual(errs, []); console.log('ENLACE OK'); java.stdin.end(); await b.close();
})().catch(e => { console.error('FALLO', e); process.exit(1); });
