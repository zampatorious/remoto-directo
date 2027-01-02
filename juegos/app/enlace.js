/* Enlace con los móviles por Bluetooth, por la señal WiFi que crea la tablet o por la de casa: escanean un código QR y juegan en su navegador, sin instalar nada.
   La tablet es la mesa; cada móvil enseña la mano de su dueño.
   El servidor está en Java (objeto Nativo); aquí van los mensajes, siempre datos y nunca HTML. */
'use strict';
const hayMoviles = () => !!window.Nativo;
const moviles = {};      // conexión -> id de jugador, o null si aún no ha elegido nombre
const ultima = {};       // id de jugador -> última vista enviada
let oyente = null;       // turno que espera respuesta de un móvil
let numVista = 0;
let pintaMoviles = null; // repinta la pantalla de enlace si está abierta
let red = null, avisoRed = ''; // señal propia: {ssid, clave, l}
let azul = null, avisoBt = ''; // emisión por Bluetooth: {nombre, url}
let urls = null;         // direcciones de la tablet; null hasta que contesta

const conexion = p => Object.keys(moviles).find(c => moviles[c] === p.id);
const enlazados = () => jugadores.filter(conexion);
const envia = (c, m) => Nativo.envia(String(c), JSON.stringify(m));
const listaJug = () => ({ t: 'jugadores', l: jugadores.map(p => ({ id: p.id, nombre: p.nombre, color: p.color })) });
const ESPERA = { tit: 'Enlazado', sub: 'Aquí verás tus cartas, tu palabra o tu papel cuando te toque.' };

function manda(p, v) {
  const s = JSON.stringify(v);
  if (ultima[p.id] === s) return;
  ultima[p.id] = s;
  const c = conexion(p); if (c) envia(c, { t: 'vista', v });
}
/* Sin partida en marcha: los móviles dejan de enseñar cartas. */
function reposo() { oyente = null; if (hayMoviles()) jugadores.forEach(p => manda(p, ESPERA)); }
/* Tras cambiar los jugadores, los móviles de quien ya no está vuelven a elegir nombre. */
function saludaMoviles() {
  Object.keys(moviles).forEach(c => { if (!jugadores.some(p => p.id === moviles[c])) moviles[c] = null; envia(c, listaJug()); });
}

/* Mensajes que llegan a la tablet. Vienen de fuera: solo se acepta lo que se estaba ofreciendo. */
function delMovil(c, m) {
  if (!m || typeof m !== 'object' || !(c in moviles)) return;
  if (m.t === 'soy') {
    const p = jugadores.find(x => x.id === m.p); if (!p) return envia(c, listaJug());
    const otro = conexion(p); if (otro && otro !== c) { moviles[otro] = null; envia(otro, listaJug()); }
    moviles[c] = p.id; guarda('manos', 'movil');
    envia(c, { t: 'vista', v: ultima[p.id] ? JSON.parse(ultima[p.id]) : ESPERA });
    if (pintaMoviles) pintaMoviles();
  } else if (m.t === 'toca' && oyente && moviles[c] === oyente.pid && m.n === oyente.n && oyente.val.indexOf(m.v) >= 0) {
    const f = oyente.fin; oyente = null; f(m.v, Array.isArray(m.c) ? m.c.slice(0, 5).map(x => String(x).replace(/[\u0000-\u001f]/g, ' ').slice(0, 90)) : []);
  }
}

/* Eventos que manda la parte nativa. */
window.enlaceEvento = txt => {
  const e = JSON.parse(txt); let m = null;
  if (e.t === 'msg') { try { m = JSON.parse(e.m); } catch (_) { return; } }
  if (window.WEB) return eventoMovil(e, m);
  if (e.t === 'entra') { moviles[e.id] = null; envia(e.id, listaJug()); }
  if (e.t === 'sale') delete moviles[e.id];
  if (e.t === 'msg') return delMovil(String(e.id), m);
  if (e.t === 'wifi') urls = e.l;
  if (e.t === 'bt') { azul = e; avisoBt = ''; }
  if (e.t === 'sinbt') { azul = null; avisoBt = e.m; }
  if (e.t === 'zona') { red = e; avisoRed = ''; }
  if (e.t === 'sinzona') { red = null; avisoRed = e.m; }
  if (e.t === 'aviso') avisoRed = e.m;
  if (pintaMoviles) pintaMoviles();
};

/* ---------- cartas: la misma pintura sirve en el móvil y en la tablet ---------- */
const PALOS = ['oros', 'copas', 'espadas', 'bastos'], FIG = { 1: 'As', 10: 'Sota', 11: 'Caballo', 12: 'Rey' };
const nomCarta = c => `${FIG[c.n] || c.n} de ${PALOS[c.p]}`;
/* Carta española {p: palo, n: número}, recortada de baraja.webp (12 columnas, 5 filas). Con v se puede tocar. */
function cartaES(c, v, extra) {
  const p = +c.p, n = +c.n, et = v === undefined ? 'span' : 'button';
  if (!PALOS[p]) return '';
  return `<${et} class="naipe ${extra || ''}" style="--x:${n - 1};--y:${p}" ${v === undefined ? 'role="img"' : `data-v="${esc(v)}"`} aria-label="${nomCarta({ p, n })}"></${et}>`;
}
const cartaProp = c => `<div class="prop"><b style="background:${esc(c.col)}">${esc(c.nombre)}</b><ul>${c.lineas.map(l => `<li class="${l[2] ? 'si' : ''}"><span>${esc(l[0])}</span><span>${esc(l[1])}</span></li>`).join('')}</ul>${c.nota ? `<em>${esc(c.nota)}</em>` : ''}</div>`;
function pintaVista(v) {
  return `<h1>${esc(v.tit)}</h1>${v.sub ? `<p>${esc(v.sub)}</p>` : ''}` +
    (v.mesa ? `<div class="tapete">${v.mesa.map(m => `<figure>${cartaES(m.c)}<figcaption>${esc(m.q)}</figcaption></figure>`).join('')}</div>` : '') +
    (v.cartas ? `<div class="mano">${v.cartas.map(c => c.t === 'prop' ? cartaProp(c) : cartaES(c, c.v)).join('')}</div>` : '') +
    (v.bot && v.bot.length ? botones(...v.bot.map(b => boton(b[0], esc(b[1]), 'suave'))) : '');
}
/* Pide una jugada privada a p: en su móvil si está enlazado y, si no, pasando la tablet.
   mesa es lo que ve todo el mundo en la tablet mientras tanto. */
async function pideMano(p, v, mesa) {
  if (conexion(p) && lee('manos', 'tablet') === 'movil') {
    const n = ++numVista, val = (v.cartas || []).filter(c => c.v !== undefined).map(c => c.v).concat((v.bot || []).map(b => b[0]));
    manda(p, Object.assign({ n }, v));
    const r = await pide(`${mesa}<p>📱 ${nom(p)} elige en su móvil. Si no responde, puede jugar aquí.</p>` + botones(boton('tablet:', 'Jugar en la tablet', 'suave')), { turno: p, monta: (s, fin) => { oyente = { pid: p.id, n, val, fin }; } });
    oyente = null;
    if (r !== 'tablet:') return r;
  }
  await pasa(p);
  return pide(pintaVista(v), { clase: 'secreta', turno: p });
}

/* ---------- cualquier pantalla privada: palabras, papeles, votos, textos ---------- */
const remoto = p => hayMoviles() && !!conexion(p) && lee('manos', 'tablet') === 'movil';
const campos = () => $$('#stage input').map(x => x.value.trim());
const valores = html => { const d = new DOMParser().parseFromString(html, 'text/html'); return $$('[data-v]:not([disabled])', d).map(b => b.dataset.v); };
/* Enseña html solo a p, en su móvil o pasándole la tablet. Devuelve {v: lo que toca, c: lo que escribe}.
   o.valida(v, c) puede devolver un error; o.pasa es el aviso al pasar la tablet; o.sin no la vuelve a pasar;
   o.queda deja lo secreto a mano en el móvil hasta el final de la ronda. */
async function privado(p, html, o) {
  o = o || {};
  const mal = (v, c) => (o.valida && o.valida(v, c)) || '';
  for (let err = ''; remoto(p);) {
    const n = ++numVista; let c = [];
    manda(p, { n, tit: 'Te toca', h: html, err });
    const v = await pide(`${ficha(p, 'grande')}<h1>📱 ${esc(p.nombre)}, mira tu móvil</h1><p>Si no te sale nada, puedes hacerlo aquí.</p>` + botones(boton('tablet:', 'Hacerlo en la tablet', 'suave')), { turno: p, monta: (s, fin) => { oyente = { pid: p.id, n, val: valores(html), fin: (x, t) => { c = t; fin(x); } }; } });
    oyente = null;
    if (v === 'tablet:') { manda(p, MIRA); break; }
    err = mal(v, c); if (err) continue;
    manda(p, o.queda ? Object.assign({}, MIRA, { h: `<details><summary>Ver otra vez lo mío</summary>${o.queda}</details>` }) : MIRA);
    return { v, c };
  }
  if (!o.sin) await pasa(p, o.pasa);
  let c = [];
  const v = await pide(`${html}<p class="error" role="alert"></p>`, {
    clase: 'secreta', turno: p, hoja: o.hoja,
    monta: st => { const i = $$('.txt', st); if (i.length === 1) i[0].onkeydown = e => { if (e.key === 'Enter' && $('.bt', st)) $('.bt', st).click(); }; },
    al: x => { c = campos(); const e = mal(x, c); if (e) { $('#stage .error').textContent = e; return undefined; } return x; },
  });
  return { v, c };
}
const MIRA = { tit: 'Mira la mesa', sub: 'Cuando te toque otra vez, saldrá aquí.' };
/* Ofrece además en el móvil de p lo que ya se ve en la tablet; contesta quien toque primero. */
function ofrece(p, html, fin) {
  if (!remoto(p)) return;
  const n = ++numVista; manda(p, { n, tit: 'Te toca', h: html });
  oyente = { pid: p.id, n, val: valores(html), fin: v => fin(v) };
}
/* Enseña algo en el móvil de p sin esperar respuesta. */
const ensena = (p, html) => manda(p, html ? { tit: 'Solo para ti', h: html } : MIRA);

/* ---------- tablet: pantalla para enlazar ---------- */
function dibujaQR(t) {
  const q = qrcode(0, 'M'); q.addData(t); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Código QR para unirse"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path d="${d}"/></svg>`;
}
/* Texto del QR que conecta un móvil a una WiFi. */
const qrWifi = r => `WIFI:T:WPA;S:${r.ssid.replace(/([\\;,:"])/g, '\\$1')};P:${r.clave.replace(/([\\;,:"])/g, '\\$1')};;`;
async function pantallaMoviles() {
  const antes = vista; vista = 'moviles'; cabecera('Móviles');
  let via = lee('via', 'bt');
  const dir = l => `<b class="url">${l.map(esc).join(' o ')}</b>`;
  const propia = () => red
    ? `<div class="pasos"><div><h2>1. Conéctate</h2>${dibujaQR(qrWifi(red))}<p>WiFi <b class="url">${esc(red.ssid)}</b><br>Contraseña <b class="url">${esc(red.clave)}</b></p></div><div><h2>2. Abre la página</h2>${red.l.length ? `${dibujaQR(red.l[0])}<p>O escribe en el navegador<br>${dir(red.l)}</p>` : '<p class="nota">La señal está creada, pero falta la dirección. Toca «Actualizar».</p>'}</div></div><p>Escanea los dos códigos con la cámara, en orden, y elige tu nombre. Si el móvil avisa de que esta red no tiene internet, sigue conectado.</p>`
    : `<p>La tablet crea una señal WiFi solo para jugar. No hace falta router ni internet, y en los móviles no se instala nada.</p>${avisoRed ? `<p class="nota" role="alert">${esc(avisoRed)}</p>` : ''}${botones(boton('crea', 'Crear la señal'))}`;
  const blue = () => azul
    ? `<div class="pasos"><div><h2>1. Escanea</h2>${dibujaQR(azul.url)}</div><div><h2>2. Conéctate</h2><ol class="reglas"><li>Se abre una página en Chrome.</li><li>Toca <b>Conectar</b> y elige ${azul.nombre ? `<b class="url">${esc(azul.nombre)}</b>` : 'la tablet'}.</li><li>Elige tu nombre y listo: ahí verás lo tuyo.</li></ol></div></div><p>Solo la primera vez, cada móvil necesita internet para abrir la página. En iPhone usa «La tablet crea la señal».</p>`
    : `<p>Los móviles Android se conectan a la tablet como a unos auriculares, sin WiFi y sin instalar nada. En iPhone usa «La tablet crea la señal».</p>${avisoBt ? `<p class="nota" role="alert">${esc(avisoBt)}</p>` : ''}${botones(boton('emite', 'Emitir por Bluetooth'))}`;
  const casa = () => !urls ? '<p>Preparando el código…</p>' : urls.length
    ? `<div class="union">${dibujaQR(urls[0])}<ol class="reglas"><li>Conecta el móvil a la misma WiFi que la tablet.</li><li>Abre la cámara y apunta al código.</li><li>Elige tu nombre.</li></ol></div><p>O escribe en el navegador ${dir(urls)}</p>`
    : '<p class="nota">La tablet no está en ninguna WiFi. Conéctala o usa «La tablet crea la señal».</p>';
  const cuerpo = () => (via === 'bt' ? blue() : via === 'zona' ? propia() : casa()) +
    `<ul class="lista">${jugadores.map(p => `<li>${ficha(p)}<span>${esc(p.nombre)}</span><b>${conexion(p) ? '📱 Enlazado' : '—'}</b></li>`).join('')}</ul>`;
  const pide1 = () => { if (via === 'casa') Nativo.wifi(); else if (red) Nativo.zona(); };
  const chip = (v, t) => `<button class="chip ${via === v ? 'si' : ''}" data-v="via:${v}">${t}</button>`;
  await pide(`<h1>Cada uno en su móvil</h1><div class="opciones">${chip('bt', 'Bluetooth')}${chip('zona', 'La tablet crea la señal')}${chip('casa', 'Usar la WiFi actual')}</div><div id="union"></div>` + botones(boton('ok', 'Volver'), boton('otra', 'Actualizar', 'suave')), {
    hoja: 'ancha',
    monta: () => { pintaMoviles = () => { const d = $('#union'); if (d) d.innerHTML = cuerpo(); }; pintaMoviles(); pide1(); },
    al: (v, b) => {
      if (v === 'ok') return v;
      if (v === 'crea') { avisoRed = 'Creando la señal…'; Nativo.zona(); }
      if (v === 'emite' || (v === 'otra' && via === 'bt')) { azul = null; avisoBt = 'Encendiendo…'; Nativo.bt(); } else if (v === 'otra') pide1();
      if (v.slice(0, 4) === 'via:') { via = v.slice(4); guarda('via', via); $$('.chip', b.parentNode).forEach(c => c.classList.toggle('si', c === b)); pide1(); }
      pintaMoviles(); return undefined;
    },
  });
  pintaMoviles = null; vista = antes;
}

/* ---------- móvil ---------- */
let yoSoy = null;
const textoCorte = '<h1>Conectando…</h1><p>Comprueba que el móvil sigue conectado a la tablet y que la app sigue abierta en ella.</p>';
function pantallaNombre(l) {
  pide(`<h1>¿Quién eres?</h1><div class="opciones">${l.map((p, i) => `<button class="op jug" data-v="${i}">${ficha(p)}${esc(p.nombre)}</button>`).join('')}</div>`)
    .then(v => { yoSoy = l[+v].id; try { sessionStorage.setItem('yo', yoSoy); } catch (e) { /* sin almacenamiento */ } envia(0, { t: 'soy', p: yoSoy }); });
}
/* Lo que llega de la tablet se limpia: solo texto, botones y casillas, nunca código ni direcciones. */
function limpio(html) {
  const ETIQ = 'P,B,EM,H1,H2,DIV,SPAN,UL,OL,LI,BR,BUTTON,INPUT,DETAILS,SUMMARY'.split(','), ATR = 'class,data-v,disabled,maxlength,placeholder,aria-label,aria-pressed,min,max,value,autocomplete,spellcheck,role'.split(',');
  const d = new DOMParser().parseFromString(String(html), 'text/html');
  $$('*', d.body).forEach(e => {
    if (ETIQ.indexOf(e.tagName) < 0) return e.remove();
    Array.from(e.attributes).forEach(a => { if (ATR.indexOf(a.name) < 0 && !(a.name === 'type' && a.value === 'range') && !(a.name === 'style' && /^[-\w:;#%., ]*$/.test(a.value))) e.removeAttribute(a.name); });
  });
  return d.body.innerHTML;
}
function pantallaVista(v) {
  let c = [];
  const html = v.h === undefined ? pintaVista(v) : (v.sub ? pintaVista(v) : '') + limpio(v.h) + `<p class="error" role="alert">${esc(v.err || '')}</p>`;
  pide(html, { clase: 'secreta', al: k => { c = campos(); return k; } }).then(k => {
    envia(0, { t: 'toca', n: v.n, v: k, c });
    pide('<h1>Enviado</h1><p>Mira la mesa.</p>', { clase: 'secreta' });
  });
}
function eventoMovil(e, m) {
  if (e.t === 'corte') pide(textoCorte);
  if (!m) return;
  if (m.t === 'jugadores' && Array.isArray(m.l)) {
    if (m.l.some(p => p.id === yoSoy)) envia(0, { t: 'soy', p: yoSoy }); else pantallaNombre(m.l);
  }
  if (m.t === 'vista' && m.v) pantallaVista(m.v);
}
