/* Mando en el navegador de un móvil (iPhone o Android). Hace de Nativo usando la conexión WiFi con la tablet. */
'use strict';
window.WEB = true;
(() => {
  const clave = location.hash.slice(1), yo = sessionStorage.getItem('c') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden && clave) abre(); });
  cabecera('Mis cartas');
  yoSoy = sessionStorage.getItem('yo');
  if (clave) { pide(textoCorte); abre(); } else pide('<h1>Falta el código</h1><p>Vuelve a escanear el código QR de la tablet.</p>');
})();
