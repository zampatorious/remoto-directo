/* Mando en el navegador de un móvil. Hace de Nativo por WiFi (iPhone o Android) o por Bluetooth (Chrome en Android). */
'use strict';
window.WEB = true;
/* ---------- WiFi: lo sirve la propia tablet ---------- */
function porWifi(clave) {
  const yo = sessionStorage.getItem('c') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem('c', yo);
  const q = `?k=${encodeURIComponent(clave)}&c=${yo}`;
  let es = null, reintento = 0, cadena = Promise.resolve();
  const abre = () => {
    clearTimeout(reintento); if (es) es.close();
    es = new EventSource('/ev' + q);
    es.onmessage = e => enlaceEvento(JSON.stringify({ t: 'msg', m: e.data }));
    es.onerror = () => { es.close(); enlaceEvento('{"t":"corte"}'); clearTimeout(reintento); reintento = setTimeout(abre, 1500); };
  };
  window.Nativo = {
    // En fila, para que los mensajes lleguen en orden.
    envia: (_, m) => { cadena = cadena.then(() => fetch('/di' + q, { method: 'POST', body: m })).catch(() => {}); },
  };
  // iOS corta la conexión al bloquear la pantalla: al volver se abre otra.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) abre(); });
  pide(textoCorte); abre();
}
/* ---------- Bluetooth: la página viene de internet la primera vez y luego queda guardada ---------- */
function porBluetooth(clave) {
  const U = n => `6f0c1b5${n}-8a3e-4d1b-9c57-2e7a4b90d3a1`; // los mismos que en Azul.java
  let sube = null, cadena = Promise.resolve(), resto = [], fallos = 0;
  if (navigator.serviceWorker) navigator.serviceWorker.register('movil-sw.js').catch(() => {});
  if (!navigator.bluetooth) return pide(/iPhone|iPad|Macintosh/.test(navigator.userAgent)
    ? '<h1>En iPhone, por WiFi</h1><p>Los navegadores de iPhone no pueden usar el Bluetooth. En la tablet, toca «La tablet crea la señal» y escanea los códigos que salen allí.</p>'
    : '<h1>Abre esta página en Chrome</h1><p>Este navegador no puede usar el Bluetooth. Copia la dirección y pégala en Chrome.</p>');
  const llega = v => { // un mensaje por línea, en trozos
    for (const b of new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) if (b !== 10) resto.push(b); else { const m = new TextDecoder().decode(new Uint8Array(resto)); resto = []; enlaceEvento(JSON.stringify({ t: 'msg', m })); }
  };
  const oye = e => llega(e.target.value); // siempre la misma, para no oír dos veces tras reconectar
  const escribe1 = txt => {
    const a = sube, b = new TextEncoder().encode(txt + '\n');
    cadena = cadena.then(async () => { for (let i = 0; a && a === sube && i < b.length; i += 20) { const t = b.slice(i, i + 20); await (a.writeValueWithResponse ? a.writeValueWithResponse(t) : a.writeValue(t)); } }).catch(() => {});
  };
  window.Nativo = { envia: (_, m) => escribe1(m) };
  const enchufa = async d => {
    resto = []; const s = await (await d.gatt.connect()).getPrimaryService(U(2)), baja = await s.getCharacteristic(U(3)), su = await s.getCharacteristic(U(4));
    baja.addEventListener('characteristicvaluechanged', oye); await baja.startNotifications();
    sube = su; cadena = Promise.resolve(); fallos = 0; escribe1('clave:' + clave);
  };
  const otra = d => setTimeout(() => enchufa(d).catch(() => { if (++fallos < 8) otra(d); else empieza('Se ha perdido la conexión. Acerca el móvil a la tablet.'); }), 1200);
  async function empieza(aviso) {
    for (;;) {
      await pide(`<h1>Conectar con la tablet</h1><p>Enciende el Bluetooth, toca el botón y elige la tablet en la lista.</p>${aviso ? `<p class="nota" role="alert">${aviso}</p>` : ''}` + botones(boton('ok', 'Conectar')));
      let d = null;
      try { d = await navigator.bluetooth.requestDevice({ filters: [{ services: [U(2)] }] }); } catch (e) { aviso = 'Si la tablet no sale en la lista, comprueba que su pantalla enseña el código QR. En móviles con Android 11 o anterior, enciende también la ubicación.'; continue; }
      pide('<h1>Conectando…</h1><p>Deja el móvil cerca de la tablet.</p>');
      d.addEventListener('gattserverdisconnected', () => { sube = null; pide('<h1>Conectando otra vez…</h1><p>Deja el móvil cerca de la tablet.</p>'); otra(d); });
      try { await enchufa(d); return; } catch (e) { aviso = 'No se ha podido conectar. Prueba otra vez.'; }
    }
  }
  return empieza('');
}
{
  const clave = location.hash.slice(1);
  cabecera('Mi pantalla'); yoSoy = sessionStorage.getItem('yo');
  if (clave.slice(0, 3) === 'bt.') porBluetooth(clave.slice(3)); else if (clave) porWifi(clave);
  else pide('<h1>Falta el código</h1><p>Vuelve a escanear el código QR de la tablet.</p>');
}
