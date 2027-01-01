/* Enlace con los móviles por la señal WiFi que crea la tablet, o por la de casa: escanean un código QR y juegan en su navegador, sin instalar nada.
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
let urlBt = null, tablet = ''; // dirección por Bluetooth y nombre con el que se ve la tablet
let urls = null;         // direcciones de la tablet; null hasta que contesta

const conexion = p => Object.keys(moviles).find(c => moviles[c] === p.id);
const enlazados = () => jugadores.filter(conexion);
const envia = (c, m) => Nativo.envia(String(c), JSON.stringify(m));
const listaJug = () => ({ t: 'jugadores', l: jugadores.map(p => ({ id: p.id, nombre: p.nombre, color: p.color })) });
const ESPERA = { tit: 'Enlazado', sub: 'Tus cartas aparecerán aquí cuando empiece un juego de cartas.' };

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
    moviles[c] = p.id;
    envia(c, { t: 'vista', v: ultima[p.id] ? JSON.parse(ultima[p.id]) : ESPERA });
    if (pintaMoviles) pintaMoviles();
  } else if (m.t === 'toca' && oyente && moviles[c] === oyente.pid && m.n === oyente.n && oyente.val.indexOf(m.v) >= 0) {
    const f = oyente.fin; oyente = null; f(m.v);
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
  if (e.t === 'bt') { if (urlBt && e.l.join() === urlBt.join()) return; urlBt = e.l; tablet = e.nombre || ''; }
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
  if (conexion(p)) {
    const n = ++numVista, val = (v.cartas || []).filter(c => c.v !== undefined).map(c => c.v).concat((v.bot || []).map(b => b[0]));
    manda(p, Object.assign({ n }, v));
    const r = await pide(`${mesa}<p>📱 ${nom(p)} elige en su móvil. Si no responde, puede jugar aquí.</p>` + botones(boton('tablet:', 'Jugar en la tablet', 'suave')), { turno: p, monta: (s, fin) => { oyente = { pid: p.id, n, val, fin }; } });
    oyente = null;
    if (r !== 'tablet:') return r;
  }
  await pasa(p);
  return pide(pintaVista(v), { clase: 'secreta', turno: p });
}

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
    ? `<div class="pasos"><div><h2>1. Conéctate</h2>${dibujaQR(qrWifi(red))}<p>WiFi <b class="url">${esc(red.ssid)}</b><br>Contraseña <b class="url">${esc(red.clave)}</b></p></div><div><h2>2. Abre tus cartas</h2>${red.l.length ? `${dibujaQR(red.l[0])}<p>O escribe en el navegador<br>${dir(red.l)}</p>` : '<p class="nota">La señal está creada, pero falta la dirección. Toca «Actualizar».</p>'}</div></div><p>Escanea los dos códigos con la cámara, en orden, y elige tu nombre. Si el móvil avisa de que esta red no tiene internet, sigue conectado.</p>`
    : `<p>La tablet crea una señal WiFi solo para jugar. No hace falta router ni internet, y en los móviles no se instala nada.</p>${avisoRed ? `<p class="nota" role="alert">${esc(avisoRed)}</p>` : ''}${botones(boton('crea', 'Crear la señal'))}`;
  const blue = () => `<div class="pasos"><div><h2>1. En la tablet</h2><p>Enciende el Bluetooth y activa <b>Compartir por Bluetooth</b>. También puede llamarse «Anclaje a red Bluetooth».</p>${botones(boton('ajbt', 'Abrir ajustes', urlBt && urlBt.length ? 'suave' : ''))}</div>` +
    `<div><h2>2. En cada móvil</h2><p>Apaga la WiFi y los datos. En Bluetooth, empareja ${tablet ? `<b class="url">${esc(tablet)}</b>` : 'la tablet'}. Si aparece <b>Acceso a Internet</b> junto a su nombre, actívalo.</p>${botones(boton('ajpar', 'Hacer visible la tablet', 'suave'))}</div>` +
    `<div><h2>3. Abre tus cartas</h2>${urlBt && urlBt.length ? `${dibujaQR(urlBt[0])}<p>O escribe en el navegador<br>${dir(urlBt)}</p>` : '<p class="nota">El código sale aquí en cuanto actives el paso 1.</p>'}</div></div><p>En iPhone este camino no suele funcionar: usa «La tablet crea la señal».</p>`;
  const casa = () => !urls ? '<p>Preparando el código…</p>' : urls.length
    ? `<div class="union">${dibujaQR(urls[0])}<ol class="reglas"><li>Conecta el móvil a la misma WiFi que la tablet.</li><li>Abre la cámara y apunta al código.</li><li>Elige tu nombre.</li></ol></div><p>O escribe en el navegador ${dir(urls)}</p>`
    : '<p class="nota">La tablet no está en ninguna WiFi. Conéctala o usa «La tablet crea la señal».</p>';
  const cuerpo = () => (via === 'bt' ? blue() : via === 'zona' ? propia() : casa()) +
    `<ul class="lista">${jugadores.map(p => `<li>${ficha(p)}<span>${esc(p.nombre)}</span><b>${conexion(p) ? '📱 Enlazado' : '—'}</b></li>`).join('')}</ul>`;
  const pide1 = () => { if (via === 'bt') Nativo.bt(); else if (via === 'casa') Nativo.wifi(); else if (red) Nativo.zona(); };
  const chip = (v, t) => `<button class="chip ${via === v ? 'si' : ''}" data-v="via:${v}">${t}</button>`;
  const mira = setInterval(() => { if (via === 'bt' && $('#union')) Nativo.bt(); }, 2000);
  await pide(`<h1>Cada uno con sus cartas</h1><div class="opciones">${chip('bt', 'Bluetooth')}${chip('zona', 'La tablet crea la señal')}${chip('casa', 'Usar la WiFi actual')}</div><div id="union"></div>` + botones(boton('ok', 'Volver'), boton('otra', 'Actualizar', 'suave')), {
    hoja: 'ancha',
    monta: () => { pintaMoviles = () => { const d = $('#union'); if (d) d.innerHTML = cuerpo(); }; pintaMoviles(); pide1(); },
    al: (v, b) => {
      if (v === 'ok') return v;
      if (v === 'crea') { avisoRed = 'Creando la señal…'; Nativo.zona(); }
      if (v === 'otra') { urlBt = null; pide1(); }
      if (v === 'ajbt') Nativo.ajustes('anclaje');
      if (v === 'ajpar') Nativo.ajustes('bluetooth');
      if (v.slice(0, 4) === 'via:') { via = v.slice(4); guarda('via', via); $$('.chip', b.parentNode).forEach(c => c.classList.toggle('si', c === b)); pide1(); }
      pintaMoviles(); return undefined;
    },
  });
  clearInterval(mira); pintaMoviles = null; vista = antes;
}

/* ---------- móvil ---------- */
let yoSoy = null;
const textoCorte = '<h1>Conectando…</h1><p>Comprueba que el móvil sigue conectado a la tablet y que la app sigue abierta en ella.</p>';
function pantallaNombre(l) {
  pide(`<h1>¿Quién eres?</h1><div class="opciones">${l.map((p, i) => `<button class="op jug" data-v="${i}">${ficha(p)}${esc(p.nombre)}</button>`).join('')}</div>`)
    .then(v => { yoSoy = l[+v].id; try { sessionStorage.setItem('yo', yoSoy); } catch (e) { /* sin almacenamiento */ } envia(0, { t: 'soy', p: yoSoy }); });
}
function pantallaVista(v) {
  pide(pintaVista(v), { clase: 'secreta' }).then(k => {
    envia(0, { t: 'toca', n: v.n, v: k });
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
