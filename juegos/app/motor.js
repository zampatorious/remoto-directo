/* Motor común: jugadores, turnos, pantallas secretas, votaciones, tiempo y marcador. */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const azar = n => Math.floor(Math.random() * n);
const uno = l => l[azar(l.length)];
const baraja = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rota = (l, n) => l.map((_, i) => l[(i + n) % l.length]);
const norma = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

/* ---------- guardado ---------- */
const guarda = (k, v) => { try { localStorage.setItem('jf_' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } };
const lee = (k, d) => { try { const v = JSON.parse(localStorage.getItem('jf_' + k)); return v === null ? d : v; } catch (e) { return d; } };
/* Saca un elemento sin repetir hasta agotar la lista. */
function saca(clave, lista) {
  let usados = lee('u_' + clave, []).filter(i => i < lista.length);
  if (usados.length >= lista.length) usados = usados.slice(-1);
  const libres = lista.map((_, i) => i).filter(i => usados.indexOf(i) < 0);
  const i = libres.length ? uno(libres) : 0;
  usados.push(i); guarda('u_' + clave, usados);
  return lista[i];
}

/* ---------- jugadores ---------- */
const COLORES = ['#d6452b', '#1f6fb8', '#e0a100', '#7a3fa0', '#2e8b3d', '#d4488e', '#0f8f94', '#8a5a2b', '#4a4fc4', '#6f7d12', '#b02a4c', '#4d5a63'];
const MAX = 12;
let jugadores = lee('jugadores', []);
const puntosNoche = p => lee('noche', {})[p.nombre] || 0;
const ficha = (p, c) => `<span class="ficha ${c || ''}" style="--c:${p.color}">${esc(Array.from(p.nombre)[0].toUpperCase())}</span>`;
const nom = p => `<b class="nom" style="--c:${p.color}">${esc(p.nombre)}</b>`;

/* ---------- pantallas ---------- */
let partida = null;   // {juego, ps, pts, ronda}
let resuelve = null;  // continuación de la pantalla actual
let relojes = [];
let vista = 'inicio';
const cada = (fn, ms) => { const t = setInterval(fn, ms); relojes.push(t); return t; };
const limpia = () => { relojes.forEach(clearInterval); relojes = []; resuelve = null; if (window.THREE) Tres.limpia(); };

/* Muestra una pantalla y espera a que se toque algo con data-v.
   o.al(v, el): si devuelve undefined la pantalla sigue abierta. */
function pide(html, o) {
  o = o || {};
  resuelve = null;
  const st = $('#stage');
  st.className = o.clase || '';
  st.innerHTML = `<div class="hoja ${o.hoja || ''}">${html}</div>`;
  st.scrollTop = 0;
  pintaTira(o.turno);
  const nace = Date.now();
  return new Promise(ok => {
    const fin = v => { if (resuelve === fin) { resuelve = null; st.onclick = null; ok(v); } };
    resuelve = fin;
    st.onclick = e => {
      const b = e.target.closest('[data-v]');
      // El margen evita que un doble toque se salte una pantalla secreta.
      if (!b || b.disabled || Date.now() - nace < 300) return;
      const v = b.dataset.v;
      if (o.al) { const r = o.al(v, b); if (r !== undefined) fin(r); } else fin(v);
    };
    if (o.monta) o.monta(st, fin);
  });
}
const boton = (v, t, c) => `<button class="bt ${c || ''}" data-v="${esc(v)}">${t}</button>`;
const botones = (...b) => `<div class="fila">${b.join('')}</div>`;
const elige = (l, vFn, tFn) => `<div class="opciones">${l.map((x, i) => `<button class="op" data-v="${i}">${tFn ? tFn(x) : esc(x)}</button>`).join('')}</div>`;
const caras = l => `<div class="opciones">${l.map(p => `<button class="op jug" data-v="${p.id}">${ficha(p)}${esc(p.nombre)}</button>`).join('')}</div>`;
const di = (html, t, o) => pide(html + botones(boton('ok', t || 'Seguir')), o);

const pasa = (p, txt) => pide(
  `<p class="antes">Pásale la tablet a</p>${ficha(p, 'grande')}<h1>${esc(p.nombre)}</h1><p>${txt || 'Que nadie más mire la pantalla.'}</p>` +
  botones(boton('ok', `Soy ${esc(p.nombre)}`)), { clase: 'pasa', turno: p });
async function secreto(p, html, txt) {
  await pasa(p);
  await pide(`<p class="antes">Solo para ${nom(p)}</p>${html}` + botones(boton('ok', txt || 'Entendido, ocultar')), { clase: 'secreta', turno: p });
}
/* Turno con texto libre. valida(t) devuelve un mensaje de error o nada. */
function escribe(p, html, o) {
  o = o || {};
  return pide(`${html}<input class="txt" maxlength="${o.max || 40}" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${esc(o.pista || 'Escribe aquí')}"><p class="error" role="alert"></p>` + botones(boton('ok', o.boton || 'Listo')), {
    clase: 'secreta', turno: p,
    monta: (st, fin) => { $('.txt', st).onkeydown = e => { if (e.key === 'Enter') $('.bt', st).click(); }; },
    al: () => {
      const t = $('.txt').value.trim();
      const err = !t ? 'Escribe algo antes de seguir.' : o.valida && o.valida(t);
      if (err) { $('.error').textContent = err; return undefined; }
      return t;
    },
  });
}

/* ---------- tiempo y sonido ---------- */
let audio = null;
function pita(f, d, tipo) {
  if (!lee('sonido', true)) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = tipo || 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(audio.destination); o.start(); o.stop(t + d);
  } catch (e) { /* sin audio */ }
}
const sonBien = () => { pita(660, .15); setTimeout(() => pita(880, .25), 110); };
const sonMal = () => pita(170, .4, 'sawtooth');
const sonFin = () => { [0, 180, 360].forEach(d => setTimeout(() => pita(440, .16, 'square'), d)); };
const crono = s => ({ fin: Date.now() + s * 1000, total: s * 1000 });
const relojHTML = '<div class="reloj"><i></i><span></span></div>';
/* Pinta el cronómetro en .reloj y llama a acaba() al llegar a cero. */
function corre(c, acaba) {
  let antes = null;
  const paso = () => {
    const q = Math.max(0, c.fin - Date.now()), s = Math.ceil(q / 1000), r = $('.reloj');
    if (r) {
      $('span', r).textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      $('i', r).style.width = (100 * q / c.total) + '%';
      r.classList.toggle('poco', s <= 10);
    }
    if (antes !== null && s !== antes && s <= 5 && s > 0) pita(520, .08);
    antes = s;
    if (q <= 0) { clearInterval(t); sonFin(); acaba(); }
  };
  const t = cada(paso, 200); paso();
  return () => clearInterval(t);
}
/* Pantalla con tiempo: devuelve 'tiempo' si se agota. */
async function conTiempo(c, html, o) {
  o = o || {};
  let para = () => {};
  const r = await pide(relojHTML + html, Object.assign({}, o, {
    monta: (st, fin) => { if (o.monta) o.monta(st, fin); para = corre(c, () => fin('tiempo')); },
  }));
  para();
  return r;
}

/* ---------- puntos y votaciones ---------- */
function suma(p, n) { if (n) partida.pts[p.id] = (partida.pts[p.id] || 0) + n; }
/* Devuelve el jugador más votado, o null si hay empate o nadie. */
async function vota(votantes, candidatos, titulo, modo) {
  if (modo !== 'secreta') {
    const v = await pide(`<h1>${titulo}</h1><p>Contad tres y señalad todos a la vez. Tocad a quien tenga más dedos.</p>${caras(candidatos)}` +
      botones(boton('nadie', 'Empate o nadie', 'suave')));
    return { elegido: candidatos.find(p => p.id === v) || null };
  }
  const votos = {};
  for (const p of votantes) {
    await pasa(p, 'Tu voto es secreto.');
    votos[p.id] = await pide(`<h1>${titulo}</h1><p>Vota ${nom(p)}</p>${caras(candidatos.filter(x => x.id !== p.id))}`, { clase: 'secreta', turno: p });
  }
  const n = p => Object.keys(votos).filter(k => votos[k] === p.id).length;
  const orden = candidatos.slice().sort((a, b) => n(b) - n(a));
  await di(`<h1>Recuento</h1><ul class="lista">${orden.map(p => `<li>${ficha(p)}<span>${esc(p.nombre)}</span><b>${n(p)}</b></li>`).join('')}</ul>`, 'Ver qué pasa');
  return { elegido: orden.length > 1 && n(orden[0]) === n(orden[1]) ? null : orden[0], votos, n };
}

/* ---------- lienzo para dibujar ---------- */
function lienzo(caja, trazos, color, soloUno, grosor) {
  const cv = document.createElement('canvas'); caja.appendChild(cv);
  const x = cv.getContext('2d'); let act = null, hechos = 0;
  const pinta = () => {
    const r = caja.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    x.clearRect(0, 0, w, h); x.lineCap = x.lineJoin = 'round'; const base = Math.max(4, Math.min(w, h) / 90);
    trazos.forEach(t => {
      x.strokeStyle = t.c; x.lineWidth = base * (t.g || 1); x.beginPath();
      t.p.forEach((q, i) => i ? x.lineTo(q[0] * w, q[1] * h) : x.moveTo(q[0] * w, q[1] * h));
      if (t.p.length === 1) x.lineTo(t.p[0][0] * w + .1, t.p[0][1] * h);
      x.stroke();
    });
  };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  cv.onpointerdown = e => {
    if (act || (soloUno && hechos)) return;
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* puntero ya soltado */ }
    act = { id: e.pointerId, t: { c: color(), g: grosor ? grosor() : 1, p: [pos(e)] } }; trazos.push(act.t); pinta();
  };
  cv.onpointermove = e => { if (act && act.id === e.pointerId) { act.t.p.push(pos(e)); pinta(); } };
  cv.onpointerup = cv.onpointercancel = e => { if (act && act.id === e.pointerId) { act = null; hechos++; } };
  window.onresize = pinta; pinta();
  return { borra: () => { if (hechos) { trazos.pop(); hechos--; pinta(); } }, vacia: () => { trazos.length = 0; hechos = 0; pinta(); }, hechos: () => hechos };
}

/* ---------- marco ---------- */
function pintaTira(turno) {
  const ps = partida ? partida.orden : [];
  $('#strip').innerHTML = ps.map(p => `<span class="${turno === p ? 'toca' : ''}">${ficha(p)}<em>${esc(p.nombre)}</em></span>`).join('');
  const t = $('#strip .toca');
  if (t) $('#strip').scrollLeft = t.offsetLeft - $('#strip').clientWidth / 2 + t.clientWidth / 2;
}
function cabecera(titulo, conAyuda) {
  const son = lee('sonido', true);
  $('#top').innerHTML = (vista === 'inicio' || window.WEB ? '' : '<button class="ic" data-t="salir" aria-label="Salir">✕</button>') +
    `<strong>${esc(titulo)}</strong>` + (conAyuda ? '<button class="ic" data-t="ayuda" aria-label="Cómo se juega">?</button>' : '') +
    `<button class="ic" data-t="son" aria-label="${son ? 'Quitar' : 'Poner'} sonido">${son ? '🔊' : '🔇'}</button>`;
  $('#top').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    if (b.dataset.t === 'salir') volver();
    if (b.dataset.t === 'ayuda') modal(reglasHTML(conAyuda), [['ok', 'Cerrar']]);
    if (b.dataset.t === 'son') { guarda('sonido', !son); cabecera(titulo, conAyuda); }
  };
}
const reglasHTML = j => `<h2>${j.nombre}</h2><ol class="reglas">${j.reglas.map(r => `<li>${r}</li>`).join('')}</ol>`;
let cierraModal = null;
function modal(html, bs) {
  const m = $('#modal'); m.hidden = false;
  m.innerHTML = `<div class="caja" role="dialog" aria-modal="true">${html}${botones(...bs.map(([v, t, c]) => boton(v, t, c)))}</div>`;
  return new Promise(ok => {
    cierraModal = v => { m.hidden = true; m.innerHTML = ''; cierraModal = null; ok(v); };
    m.onclick = e => { const b = e.target.closest('[data-v]'); if (b) cierraModal(b.dataset.v); };
  });
}
/* Botón ✕ y botón Atrás de Android. Devuelve false si ya estamos en el inicio. */
function volver() {
  if (cierraModal) { cierraModal(null); return true; }
  if (vista === 'inicio') return false;
  if (vista === 'juego') {
    modal('<h2>¿Salir de la partida?</h2><p>' + (partida.juego.guarda ? 'La partida queda guardada y podréis seguirla otro día.' : 'La ronda a medias se pierde. Los puntos de las rondas terminadas se conservan.') + '</p>', [['no', 'Seguir jugando'], ['si', 'Salir', 'suave']])
      .then(v => { if (v === 'si') inicio(); });
  } else inicio();
  return true;
}
window.atras = volver;

/* ---------- inicio ---------- */
async function inicio() {
  limpia(); partida = null; vista = 'inicio'; cabecera('Juegos en familia'); reposo();
  if (jugadores.length < 1) return pantallaJugadores();
  const n = jugadores.length;
  const html = `<section class="mesa"><div class="sentados">${jugadores.map(p => `<span>${ficha(p)}<em>${esc(p.nombre)}</em></span>`).join('')}</div>` +
    `<div class="fila">${boton('jugadores', 'Cambiar jugadores', 'suave')}${boton('marcador', 'Marcador', 'suave')}${hayMoviles() ? boton('moviles', '📱 Móviles', 'suave') : ''}</div></section>` +
    GRUPOS.map(g => `<section><h2 class="grupo">${g.nombre}</h2><div class="cartas">${JUEGOS.filter(j => j.grupo === g.id).map(j => {
      const falta = n < j.min;
      return `<button class="carta g-${g.id} ${falta ? 'falta' : ''}" data-v="j:${j.id}"><span class="dib">${j.icono}</span><b>${j.nombre}</b><span>${j.lema}</span><em>${falta ? `Faltan jugadores: mínimo ${j.min}` : `${j.min}${j.max ? (j.max === j.min ? '' : ' a ' + j.max) : ' o más'} ${j.max === 1 ? 'jugador' : 'jugadores'}`}</em></button>`;
    }).join('')}</div></section>`).join('');
  const v = await pide(html, { clase: 'inicio' });
  if (v === 'jugadores') return pantallaJugadores();
  if (v === 'marcador') return pantallaMarcador();
  if (v === 'moviles') { await pantallaMoviles(); return inicio(); }
  const j = JUEGOS.find(x => 'j:' + x.id === v);
  if (n < j.min) {
    const r = await modal(`<h2>${j.nombre}</h2><p>Hacen falta al menos ${j.min} jugadores y ahora sois ${n}.</p>`, [['mas', 'Añadir jugadores'], ['no', 'Elegir otro juego', 'suave']]);
    return r === 'mas' ? pantallaJugadores() : inicio();
  }
  return prepara(j);
}

async function pantallaJugadores() {
  vista = 'jugadores'; cabecera('¿Quién juega?');
  let l = jugadores.slice();
  const filas = () => l.map((p, i) => `<li>${ficha(p)}<span>${esc(p.nombre)}</span>` +
    `<button class="mini" data-v="sube:${i}" ${i ? '' : 'disabled'} aria-label="Subir a ${esc(p.nombre)}">↑</button><button class="mini" data-v="quita:${i}" aria-label="Quitar a ${esc(p.nombre)}">✕</button></li>`).join('');
  const mete = () => {
    const c = $('.txt'), t = c.value.trim().replace(/\s+/g, ' ');
    let err = '';
    if (!t) return true;
    if (l.length >= MAX) err = `Máximo ${MAX} jugadores.`;
    else if (l.some(p => p.nombre.toLowerCase() === t.toLowerCase())) err = `Ya hay alguien llamado ${t}. Añade una inicial para distinguirlos.`;
    $('.error').textContent = err;
    if (err) return false;
    const libre = COLORES.find(k => !l.some(p => p.color === k));
    l.push({ id: 'p' + Date.now() + azar(1e6), nombre: t, color: libre });
    c.value = ''; repinta(); return true;
  };
  const repinta = () => {
    $('.lista').innerHTML = filas();
    $('#listos').disabled = l.length < 1;
    $('#cuantos').textContent = l.length < 2 ? 'Añade a todos los que vais a jugar. Con una sola persona solo hay solitario.' : `Sois ${l.length}. Poned los nombres en el orden en que estáis sentados.`;
  };
  await pide(`<h1>¿Quién juega?</h1><div class="alta"><input class="txt" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Nombre" aria-label="Nombre del jugador">${boton('mete', 'Añadir')}</div><p class="error" role="alert"></p><p id="cuantos"></p><ul class="lista"></ul>` +
    `<div class="fila"><button class="bt" id="listos" data-v="listos">A jugar</button></div>`, {
    monta: st => { repinta(); $('.txt', st).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); mete(); } }; },
    al: v => {
      const [a, i] = v.split(':');
      if (a === 'mete') { mete(); $('.txt').focus(); }
      if (a === 'quita') { l.splice(+i, 1); repinta(); }
      if (a === 'sube') { [l[i - 1], l[i]] = [l[i], l[i - 1]]; repinta(); }
      if (a === 'listos' && mete() && l.length) return 'ok';
    },
  });
  jugadores = l; guarda('jugadores', l); saludaMoviles();
  return inicio();
}

const tabla = (ps, f) => {
  const o = ps.slice().sort((a, b) => f(b) - f(a));
  return `<ul class="lista">${o.map(p => `<li class="${f(p) && f(p) === f(o[0]) ? 'lider' : ''}">${ficha(p)}<span>${esc(p.nombre)}</span><b>${f(p)}</b></li>`).join('')}</ul>`;
};
async function pantallaMarcador() {
  vista = 'marcador'; cabecera('Marcador');
  const v = await pide(`<h1>Marcador</h1><p>Puntos sumados en todos los juegos.</p>${tabla(jugadores, puntosNoche)}` + botones(boton('ok', 'Volver a los juegos'), boton('cero', 'Poner a cero', 'suave')));
  if (v === 'cero' && await modal('<h2>¿Poner el marcador a cero?</h2><p>Se borran los puntos de todos.</p>', [['no', 'Conservar'], ['si', 'Poner a cero', 'suave']]) === 'si') guarda('noche', {});
  return v === 'cero' ? pantallaMarcador() : inicio();
}

/* ---------- ciclo de un juego ---------- */
/* Un juego con max menor que la mesa pregunta quiénes juegan.
   ronda() recibe guarda(estado) para poder seguir otro día; al reanudar recibe ese estado. */
async function prepara(j) {
  limpia(); partida = null; vista = 'prepara'; cabecera(j.nombre, j);
  const def = lee('o_' + j.id, {}), ops = {}, sobran = j.max && jugadores.length > j.max;
  (j.opciones || []).forEach(o => { ops[o.id] = o.valores.some(v => v[0] === def[o.id]) ? def[o.id] : o.def; });
  let mesa = jugadores.map(p => p.id);
  if (sobran) { mesa = lee('m_' + j.id, []).filter(id => mesa.indexOf(id) >= 0).slice(0, j.max); if (mesa.length < j.min) mesa = jugadores.slice(0, j.max).map(p => p.id); }
  let sal = lee('s_' + j.id, null);
  if (sal && !sal.ids.every(id => jugadores.some(p => p.id === id))) sal = null;
  const cuantos = j.min === j.max ? (j.min === 1 ? 'Elige a una persona.' : `Elegid a ${j.min} personas.`) : `Elegid de ${j.min} a ${j.max} personas.`;
  const v = await pide(`<div class="dib gr">${j.icono}</div><h1>${j.nombre}</h1>` +
    (j.movil && hayMoviles() ? `<div class="ajuste"><b>¿Dónde ve cada uno sus cartas?</b><div>${[['tablet', 'Todos en esta tablet'], ['movil', `📱 Cada uno en su móvil${enlazados().length ? ` (${enlazados().length})` : ''}`]].map(v => `<button class="chip ${(lee('manos', 'tablet') === 'movil' && enlazados().length ? 'movil' : 'tablet') === v[0] ? 'si' : ''}" data-v="manos:${v[0]}">${v[1]}</button>`).join('')}</div><p>${j.pista || 'En la tablet, cada uno la coge en su turno y solo ve sus cartas.'}</p></div>` : '') +
    `<ol class="reglas">${j.reglas.map(r => `<li>${r}</li>`).join('')}</ol>` +
    (sobran ? `<div class="ajuste"><b>¿Quién juega?</b> ${cuantos}<div>${jugadores.map(p => `<button class="chip ${mesa.indexOf(p.id) >= 0 ? 'si' : ''}" aria-pressed="${mesa.indexOf(p.id) >= 0}" data-v="q:${p.id}">${esc(p.nombre)}</button>`).join('')}</div></div>` : '') +
    (j.opciones || []).map(o => `<div class="ajuste"><b>${o.nombre}</b><div>${o.valores.map(v => `<button class="chip ${ops[o.id] === v[0] ? 'si' : ''}" aria-pressed="${ops[o.id] === v[0]}" data-v="o:${o.id}:${esc(v[0])}">${v[1]}</button>`).join('')}</div></div>`).join('') +
    (j.tres && window.THREE ? `<div class="ajuste"><b>Vista</b><div>${[[true, 'En 3D'], [false, 'Plana']].map(v => `<button class="chip ${Tres.quiere() === v[0] ? 'si' : ''}" data-v="vista:${v[0]}">${v[1]}</button>`).join('')}</div></div>` : '') +
    '<p class="error" role="alert"></p>' +
    botones(sal ? boton('sigue', 'Seguir la partida guardada', 'bien') : '', boton('ya', sal ? 'Empezar otra' : 'Empezar')), {
    al: (v, b) => {
      const k = v.split(':');
      if (k[0] === 'o') {
        ops[k[1]] = k.slice(2).join(':');
        $$('.chip', b.parentNode).forEach(c => { c.classList.toggle('si', c === b); c.setAttribute('aria-pressed', c === b); });
      } else if (k[0] === 'manos') {
        guarda('manos', k[1]); if (k[1] === 'movil') return 'moviles';
        $$('.chip', b.parentNode).forEach(c => c.classList.toggle('si', c === b));
      } else if (k[0] === 'vista') {
        guarda('vista3d', k[1] === 'true'); $$('.chip', b.parentNode).forEach(c => c.classList.toggle('si', c === b));
      } else if (k[0] === 'q') {
        if (mesa.indexOf(k[1]) >= 0) mesa = mesa.filter(x => x !== k[1]); else mesa.push(k[1]);
        while (mesa.length > j.max) mesa.shift();
        $$('.chip', b.parentNode).forEach(c => { const si = mesa.indexOf(c.dataset.v.slice(2)) >= 0; c.classList.toggle('si', si); c.setAttribute('aria-pressed', si); });
      } else if (v === 'ya' && mesa.length < j.min) $('.error').textContent = cuantos;
      else return v;
    },
  });
  if (v === 'moviles') { await pantallaMoviles(); return prepara(j); }
  const sigue = v === 'sigue';
  if (!sigue) { guarda('o_' + j.id, ops); if (sobran) guarda('m_' + j.id, mesa); guarda('s_' + j.id, null); }
  const op = sigue ? sal.ops : ops, sillas = jugadores.filter(p => (sigue ? sal.mesa : mesa).indexOf(p.id) >= 0);
  vista = 'juego';
  partida = { juego: j, orden: sillas, pts: sigue ? sal.pts : {} };
  const ini = azar(sillas.length);
  for (let ronda = 0; ; ronda++) {
    const antes = Object.assign({}, partida.pts), vieja = sigue && ronda === 0;
    partida.orden = vieja ? sal.ids.map(id => sillas.find(p => p.id === id)) : rota(sillas, (ini + ronda) % sillas.length);
    const orden = partida.orden, mesaIds = sillas.map(p => p.id);
    const fin = await j.ronda({
      ps: orden.slice(), o: op, ronda, estado: vieja ? sal.estado : null,
      guarda: e => guarda('s_' + j.id, { ids: orden.map(p => p.id), mesa: mesaIds, pts: antes, ops: op, estado: e }),
    });
    guarda('s_' + j.id, null);
    relojes.forEach(clearInterval); relojes = [];
    const noche = lee('noche', {});
    sillas.forEach(p => { const d = (partida.pts[p.id] || 0) - (antes[p.id] || 0); if (d) noche[p.nombre] = (noche[p.nombre] || 0) + d; });
    guarda('noche', noche);
    const v = await pide(`${fin}<h2>Puntos de esta partida</h2>${tabla(sillas, p => partida.pts[p.id] || 0)}` + botones(boton('otra', 'Otra ronda'), boton('fin', 'Cambiar de juego', 'suave')), { clase: 'fin', hoja: fin.indexOf('tablero') >= 0 ? 'ancha' : '' });
    if (v === 'fin') return inicio();
  }
}
