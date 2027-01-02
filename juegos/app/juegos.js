/* Los juegos. Cada ronda() juega una ronda completa y devuelve el HTML del resultado. */
'use strict';
const GRUPOS = [
  { id: 'oculto', nombre: '¿Quién miente?' },
  { id: 'actua', nombre: 'Actuar, dibujar y adivinar' },
  { id: 'palabra', nombre: 'Palabras y pistas' },
  { id: 'charla', nombre: 'Para conocerse y picarse' },
  { id: 'mesa', nombre: 'De mesa de toda la vida' },
  { id: 'cartas', nombre: 'Cartas' },
];
const espera = ms => new Promise(ok => { const t = cada(() => { clearInterval(t); ok(); }, ms); });
const lista = l => l.map(nom).join(', ').replace(/, ([^,]*)$/, ' y $1');
const LO_SUYO = '¿Dónde ve cada uno lo secreto?';
const OP_VOTO = { id: 'voto', nombre: 'Votación', def: 'juntos', valores: [['juntos', 'Señalando todos a la vez'], ['secreta', 'Secreta']] };
const opTiempo = (def, ...v) => ({ id: 't', nombre: 'Tiempo', def: String(def), valores: v.map(x => [String(x), x < 120 ? x + ' s' : x / 60 + ' min']) });
const CATS = Object.keys(PALABRAS);
const OP_CAT = { id: 'cat', nombre: 'Palabras', def: 'todas', valores: [['todas', 'De todo']].concat(CATS.map(c => [c, c])) };
const sacaPalabra = cat => { const c = PALABRAS[cat] ? cat : uno(CATS); return { c, w: saca('pal_' + c, PALABRAS[c]) }; };

/* Recorre la mesa por turnos. Devuelve true si se corta para votar. */
async function vueltas(ps, n, html, corta) {
  for (let v = 0; v < n; v++) for (const p of ps) {
    const r = await pide(`<p class="antes">${n > 1 ? `Vuelta ${v + 1} de ${n}` : 'Turno de'}</p>${ficha(p, 'grande')}<h1>${esc(p.nombre)}</h1>${html(p)}` +
      botones(boton('ok', 'Siguiente'), corta ? boton('ya', corta, 'suave') : ''), { turno: p });
    if (r === 'ya') return true;
  }
  return false;
}

/* Pistas y eliminaciones hasta que gana un bando. */
async function caza({ ps, malos, o, pista, alCaer, titulo }) {
  let vivos = ps.slice();
  for (;;) {
    await vueltas(vivos, +o.v || 1, pista, 'Votar ya');
    const { elegido } = await vota(vivos, vivos, titulo, o.voto);
    if (!elegido) { await di('<h1>Nadie queda eliminado</h1><p>Otra vuelta de pistas y se vuelve a votar.</p>'); continue; }
    vivos = vivos.filter(p => p !== elegido);
    if (await alCaer(elegido, malos.indexOf(elegido) >= 0) === 'robo') return 'robo';
    const m = vivos.filter(p => malos.indexOf(p) >= 0).length;
    if (!m) return 'buenos';
    if (m >= vivos.length - m) return 'malos';
  }
}

/* Turnos con tiempo en los que se toca el nombre de quien acierta. */
async function adivinanzas(ps, o, cfg) {
  const resumen = [];
  for (const p of ps) {
    const lejos = remoto(p);
    if (lejos) await di(`${ficha(p, 'grande')}<h1>Turno de ${esc(p.nombre)}</h1><p>Lo que sale lo verás en tu móvil. El tiempo empieza al tocar el botón.</p>`, 'Empezar', { turno: p }); else await pasa(p, cfg.intro);
    const c = crono(+o.t), otros = ps.filter(x => x !== p); let ok = 0;
    for (;;) {
      const carta = cfg.carta(); if (lejos) ensena(p, carta);
      const v = await conTiempo(c, `${lejos ? `<h1>📱 ${esc(p.nombre)} lo ve en su móvil</h1>` : carta}<p><b>¿Quién lo ha acertado?</b> Toca su nombre.</p>${caras(otros)}` +
        botones(boton('paso', 'Pasar a otra', 'suave'), cfg.falta ? boton('falta', cfg.falta, 'suave') : ''), { turno: p, clase: 'secreta' });
      if (v === 'tiempo') break;
      if (v === 'falta') { suma(p, -1); sonMal(); continue; }
      const q = otros.find(x => x.id === v);
      if (q) { ok++; suma(p, 1); suma(q, 1); sonBien(); }
    }
    if (lejos) ensena(p);
    resumen.push(`${nom(p)}: ${ok}`);
    await di(`<h1>¡Tiempo!</h1><p>${nom(p)} ha conseguido ${ok} ${ok === 1 ? 'acierto' : 'aciertos'}.</p>`);
  }
  return `<h1>Fin de la ronda</h1><p>Aciertos por turno. ${resumen.join(' · ')}</p>`;
}

/* ---------- Oca: casillas en espiral 9×7 ---------- */
const OCAS = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59, 63];
const ESPIRAL = (() => {
  const r = []; let x0 = 0, y0 = 0, x1 = 8, y1 = 6;
  while (x0 <= x1 && y0 <= y1) {
    for (let x = x0; x <= x1; x++) r.push([x, y1]);
    for (let y = y1 - 1; y >= y0; y--) r.push([x1, y]);
    if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) r.push([x, y0]);
    if (x1 > x0) for (let y = y0 + 1; y < y1; y++) r.push([x0, y]);
    x0++; y0++; x1--; y1--;
  }
  return r;
})();
/* Aplica las reglas a la casilla en la que se cae tras tirar. */
function casillaOca(n) {
  if (n > 63) n = 126 - n;
  if (n === 63) return { n, gana: true };
  if (OCAS.indexOf(n) >= 0) { const s = OCAS.find(k => k > n); return { n: s, gana: s === 63, otra: true, txt: 'De oca a oca y tiro porque me toca.' }; }
  if (n === 6) return { n: 12, otra: true, txt: 'De puente a puente y tiro porque me lleva la corriente.' };
  if (n === 12) return { n: 6, otra: true, txt: 'De puente a puente y tiro porque me lleva la corriente.' };
  if (n === 19) return { n, pierde: 1, txt: 'La posada: un turno descansando.' };
  if (n === 31) return { n, pierde: 2, txt: 'El pozo: dos turnos sin tirar.' };
  if (n === 42) return { n: 30, txt: 'El laberinto: vuelves a la casilla 30.' };
  if (n === 52) return { n, pierde: 2, txt: 'La cárcel: dos turnos sin tirar.' };
  if (n === 58) return { n: 1, txt: 'La calavera: vuelves a la casilla 1.' };
  return { n };
}
/* Devuelve las cuatro casillas ganadoras [columna, fila] o null. */
function cuatroEnRaya(t, c, f) {
  const k = t[c][f];
  for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const l = [[c, f]];
    for (const s of [1, -1]) for (let i = 1; t[c + a * i * s] && t[c + a * i * s][f + b * i * s] === k; i++) l.push([c + a * i * s, f + b * i * s]);
    if (l.length >= 4) return l;
  }
  return null;
}

const JUEGOS = [
/* ================= ¿QUIÉN MIENTE? ================= */
{
  id: 'impostor', movil: LO_SUYO, grupo: 'oculto', nombre: 'El Impostor', icono: '🕵️', min: 3, lema: 'Todos saben la palabra menos uno.',
  reglas: ['La tablet pasa de mano en mano y cada uno ve la palabra secreta. El impostor no la tiene.', 'Por turnos, decid una sola palabra relacionada. Ni muy clara ni muy rara.', 'Votad quién es el impostor.', 'Si lo pilláis, aún puede ganar adivinando la palabra.', 'Puntos: 1 para cada inocente si ganan, 3 para cada impostor si gana.'],
  opciones: [
    { id: 'n', nombre: 'Impostores', def: '1', valores: [['1', '1'], ['2', '2 (desde 5 jugadores)'], ['3', '3 (desde 7 jugadores)']] },
    { id: 'ayuda', nombre: 'El impostor ve', def: 'cat', valores: [['cat', 'La categoría'], ['nada', 'Nada de nada']] },
    { id: 'v', nombre: 'Vueltas de pistas', def: '2', valores: [['1', '1'], ['2', '2'], ['3', '3']] }, OP_VOTO, OP_CAT],
  async ronda({ ps, o }) {
    const n = Math.min(+o.n, Math.floor((ps.length - 1) / 2)), { c, w } = sacaPalabra(o.cat);
    const malos = baraja(ps).slice(0, n);
    for (const p of ps) await secreto(p, malos.indexOf(p) >= 0
      ? `<p class="palabra mal">Eres el impostor</p>${o.ayuda === 'cat' ? `<p class="nota">La categoría es <b>${c}</b></p>` : ''}<p>Disimula y averigua la palabra.</p>`
      : `<p>La palabra secreta es</p><p class="palabra">${w}</p>`);
    const r = await caza({
      ps, malos, o, titulo: '¿Quién es el impostor?',
      pista: () => '<p>Di en voz alta una sola palabra relacionada con la secreta.</p>',
      alCaer: async (p, malo) => {
        if (!malo) { sonMal(); await di(`<h1>${esc(p.nombre)} era inocente</h1><p>Queda fuera de esta ronda.</p>`); return; }
        sonBien();
        await di(`<h1>¡${esc(p.nombre)} era impostor!</h1><p>Última oportunidad, ${nom(p)}: di en voz alta cuál crees que es la palabra.</p>`, 'Ver la palabra');
        if (await pide(`<p>La palabra era</p><p class="palabra">${w}</p><h2>¿La ha acertado?</h2>` + botones(boton('si', 'Sí, la ha clavado'), boton('no', 'No', 'suave'))) === 'si') return 'robo';
      },
    });
    const g = r === 'buenos'; ps.forEach(p => suma(p, malos.indexOf(p) >= 0 ? (g ? 0 : 3) : (g ? 1 : 0)));
    return `<h1>${g ? 'Ganan los inocentes' : r === 'robo' ? 'El impostor roba la victoria' : 'Gana el impostor'}</h1><p>La palabra era <b>${w}</b>. Impostor: ${lista(malos)}.</p>`;
  },
},
{
  id: 'infiltrado', movil: LO_SUYO, grupo: 'oculto', nombre: 'El Infiltrado', icono: '🎭', min: 3, lema: 'Dos palabras parecidas y nadie sabe de qué bando es.',
  reglas: ['Casi todos reciben la misma palabra. El infiltrado recibe una muy parecida, pero no lo sabe.', 'Don Nadie no recibe palabra y tiene que improvisar.', 'Por turnos, describid vuestra palabra con una pista corta.', 'Votad y eliminad hasta que caigan todos los intrusos. Si Don Nadie cae, puede ganar adivinando la palabra.', 'Puntos: 1 para cada aldeano si ganan, 3 para cada intruso si ganan ellos.'],
  opciones: [{ id: 'nadie', nombre: 'Don Nadie', def: 'si', valores: [['si', 'Sí (desde 5 jugadores)'], ['no', 'No']] }, { id: 'v', nombre: 'Vueltas de pistas', def: '1', valores: [['1', '1'], ['2', '2']] }, OP_VOTO],
  async ronda({ ps, o }) {
    const [a, b] = baraja(saca('parejas', PAREJAS)), m = baraja(ps), inf = m[0], nadie = o.nadie === 'si' && ps.length >= 5 ? m[1] : null;
    const malos = nadie ? [inf, nadie] : [inf];
    for (const p of ps) await secreto(p, p === nadie ? '<p class="palabra mal">Eres Don Nadie</p><p>No tienes palabra. Escucha e improvisa.</p>' : `<p>Tu palabra es</p><p class="palabra">${p === inf ? b : a}</p>`);
    // Don Nadie no abre la ronda: no tendría ninguna pista.
    const orden = ps[0] === nadie ? rota(ps, 1) : ps;
    const r = await caza({
      ps: orden, malos, o, titulo: '¿Quién es el intruso?', pista: () => '<p>Describe tu palabra con una pista corta.</p>',
      alCaer: async (p, malo) => {
        if (p === nadie) {
          await di(`<h1>¡${esc(p.nombre)} era Don Nadie!</h1><p>${nom(p)}, di en voz alta la palabra de los aldeanos.</p>`, 'Ver la palabra');
          return await pide(`<p class="palabra">${a}</p><h2>¿La ha acertado?</h2>` + botones(boton('si', 'Sí'), boton('no', 'No', 'suave'))) === 'si' ? 'robo' : undefined;
        }
        malo ? sonBien() : sonMal();
        await di(`<h1>${esc(p.nombre)} era ${malo ? 'el infiltrado' : 'aldeano'}</h1>`);
      },
    });
    const g = r === 'buenos'; ps.forEach(p => suma(p, r === 'robo' ? (p === nadie ? 3 : 0) : malos.indexOf(p) >= 0 ? (g ? 0 : 3) : (g ? 1 : 0)));
    return `<h1>${g ? 'Ganan los aldeanos' : r === 'robo' ? 'Gana Don Nadie' : 'Ganan los intrusos'}</h1><p>Aldeanos: <b>${a}</b>. Infiltrado: ${nom(inf)}, con <b>${b}</b>.${nadie ? ` Don Nadie: ${nom(nadie)}.` : ''}</p>`;
  },
},
{
  id: 'espia', movil: LO_SUYO, grupo: 'oculto', nombre: 'El Espía', icono: '🗺️', min: 3, lema: 'Todos sabéis dónde estáis. El espía, no.',
  reglas: ['Todos ven el mismo lugar y un papel, menos el espía.', 'Por turnos, haced una pregunta a quien queráis: «¿Vienes mucho por aquí?».', 'En cualquier momento podéis votar. El espía también puede descubrirse y elegir el lugar.', 'Puntos: 1 para cada uno si cazáis al espía, 3 para el espía si se libra o acierta el lugar.'],
  opciones: [opTiempo(360, 240, 360, 480), OP_VOTO],
  async ronda({ ps, o }) {
    const ks = Object.keys(SITIOS), s = saca('sitios', ks), papeles = baraja(SITIOS[s]), esp = uno(ps);
    const mapa = `<div class="nota"><b>Lugares posibles:</b> ${ks.join(', ')}.</div>`;
    for (const [i, p] of ps.entries()) await secreto(p, p === esp ? `<p class="palabra mal">Eres el espía</p><p>Averigua dónde están los demás.</p>${mapa}` : `<p>Estáis en</p><p class="palabra">${s}</p><p>Tu papel: <b>${papeles[i % papeles.length]}</b></p>`);
    const c = crono(+o.t); let v, t = 0;
    do {
      const p = ps[t++ % ps.length];
      v = await conTiempo(c, `${ficha(p, 'grande')}<h1>Pregunta ${esc(p.nombre)}</h1><p>Elige a alguien y hazle una pregunta sobre el lugar.</p>` + botones(boton('ok', 'Siguiente turno'), boton('votar', 'Votar', 'suave'), boton('soy', 'Soy el espía y sé dónde estamos', 'suave')) + mapa, { turno: p });
    } while (v === 'ok');
    let gana;
    if (v === 'soy') {
      const k = ks[await pide(`<h1>¿Dónde están?</h1><p>El espía se descubre: era ${nom(esp)}. Elige el lugar.</p>${elige(ks)}`, { turno: esp })];
      gana = k === s;
    } else gana = (await vota(ps, ps, '¿Quién es el espía?', o.voto)).elegido !== esp;
    gana ? sonMal() : sonBien();
    ps.forEach(p => suma(p, p === esp ? (gana ? 3 : 0) : (gana ? 0 : 1)));
    return `<h1>${gana ? 'Gana el espía' : '¡Espía cazado!'}</h1><p>El espía era ${nom(esp)} y estabais en: <b>${s}</b>.</p>`;
  },
},
{
  id: 'lobo', movil: LO_SUYO, grupo: 'oculto', nombre: 'Hombres Lobo', icono: '🐺', min: 5, lema: 'De noche cazan los lobos, de día vota el pueblo.',
  reglas: ['Cada uno recibe un papel secreto: lobo, vidente, médica o aldeano.', 'De noche la tablet pasa por todos. Todos tocan algo, así nadie sabe quién es quién.', 'Los lobos eligen víctima, la vidente descubre a alguien y la médica protege a alguien.', 'De día, debatid por turnos y votad a quién echar.', 'Gana el pueblo si no quedan lobos. Ganan los lobos si igualan en número al pueblo.', 'Puntos: 1 para cada vecino si gana el pueblo, 3 para cada lobo si ganan ellos.'],
  opciones: [{ id: 'suave', nombre: 'Primera noche', def: 'si', valores: [['si', 'Sin víctima'], ['no', 'Con víctima']] }, OP_VOTO],
  async ronda({ ps, o }) {
    const n = ps.length, nl = n < 7 ? 1 : n < 11 ? 2 : 3, m = baraja(ps), rol = {};
    m.forEach((p, i) => { rol[p.id] = i < nl ? 'lobo' : i === nl ? 'vidente' : i === nl + 1 ? 'médica' : 'aldeano'; });
    const lobos = m.slice(0, nl); let vivos = ps.slice(), gana = null, prot = null;
    for (const p of ps) { const r = rol[p.id]; await secreto(p, `<p>Tu papel es</p><p class="palabra ${r === 'lobo' ? 'mal' : ''}">${r[0].toUpperCase() + r.slice(1)}</p>${r === 'lobo' && nl > 1 ? `<p>Tu manada: ${lista(lobos)}.</p>` : ''}`); }
    const mira = () => { const k = vivos.filter(p => rol[p.id] === 'lobo').length; gana = !k ? 'pueblo' : k >= vivos.length - k ? 'lobos' : null; };
    for (let noche = 1; !gana; noche++) {
      await di(`<div class="dib gr">🌙</div><h1>Noche ${noche}</h1><p>La tablet pasará por todos los que siguen en juego.</p>`, 'Empezar la noche', { clase: 'secreta' });
      let presa = null, nuevaProt = null; const caza1 = noche > 1 || o.suave === 'no';
      for (const p of vivos) {
        const r = rol[p.id], otros = vivos.filter(x => x !== p);
        const busca = id => vivos.find(x => x.id === id), solo = async (h, sin) => (await privado(p, h, { sin })).v;
        if (r === 'lobo' && caza1) presa = busca(await solo(`<h1>Lobo, elige víctima</h1>${presa ? `<p>Tu compañero ha elegido a ${nom(presa)}. Manda el último que elija.</p>` : ''}${caras(vivos.filter(x => rol[x.id] !== 'lobo'))}`));
        else if (r === 'vidente') {
          const q = busca(await solo(`<h1>Vidente, ¿a quién miras?</h1>${caras(otros)}`));
          await solo(`<h1>${esc(q.nombre)} ${rol[q.id] === 'lobo' ? 'es lobo 🐺' : 'no es lobo'}</h1>` + botones(boton('ok', 'Entendido, ocultar')), true);
        } else if (r === 'médica') nuevaProt = busca(await solo(`<h1>Médica, ¿a quién proteges?</h1><p>No puedes repetir la persona de anoche.</p>${caras(vivos.filter(x => x !== prot))}`));
        else await solo(`<h1>${r === 'lobo' ? 'Lobo, esta noche no hay caza' : 'Aldeano, duerme'}</h1><p>Para disimular, toca a quien te parezca más sospechoso. No tiene efecto.</p>${caras(otros)}`);
      }
      prot = nuevaProt;
      const cae = presa && presa !== prot ? presa : null;
      if (cae) vivos = vivos.filter(p => p !== cae);
      await di(`<div class="dib gr">☀️</div><h1>${cae ? `Esta noche ha caído ${esc(cae.nombre)}` : 'Nadie ha caído esta noche'}</h1><p>${cae ? `Era ${rol[cae.id]}. No puede hablar más.` : 'El pueblo amanece al completo.'}</p>`);
      mira(); if (gana) break;
      await vueltas(vivos, 1, () => '<p>Defiéndete o acusa a alguien.</p>', 'Votar ya');
      const { elegido } = await vota(vivos, vivos, '¿A quién echáis del pueblo?', o.voto);
      if (elegido) { vivos = vivos.filter(p => p !== elegido); rol[elegido.id] === 'lobo' ? sonBien() : sonMal(); }
      await di(elegido ? `<h1>${esc(elegido.nombre)} era ${rol[elegido.id]}</h1>` : '<h1>Nadie se va hoy</h1>');
      mira();
    }
    ps.forEach(p => suma(p, rol[p.id] === 'lobo' ? (gana === 'lobos' ? 3 : 0) : (gana === 'pueblo' ? 1 : 0)));
    return `<h1>${gana === 'lobos' ? 'Ganan los lobos' : 'Gana el pueblo'}</h1><p>Lobos: ${lista(lobos)}.</p>`;
  },
},
{
  id: 'artista', movil: LO_SUYO, grupo: 'oculto', nombre: 'El Artista Impostor', icono: '🎨', min: 4, lema: 'Un dibujo entre todos y un impostor que no sabe qué es.',
  reglas: ['Todos ven qué hay que dibujar menos el impostor, que solo ve la categoría.', 'Por turnos, cada uno añade un solo trazo de su color, sin levantar el dedo.', 'Tras dos vueltas, votad quién es el impostor.', 'Si lo pilláis, puede ganar adivinando el dibujo.', 'Puntos: 1 para cada artista si ganan, 3 para el impostor si gana.'],
  opciones: [{ id: 'v', nombre: 'Vueltas', def: '2', valores: [['1', '1'], ['2', '2'], ['3', '3']] }, OP_VOTO],
  async ronda({ ps, o }) {
    const { c, w } = sacaPalabra(uno(['Animales', 'Comida', 'Objetos', 'Lugares', 'Transportes'])), imp = uno(ps), tr = [];
    for (const p of ps) await secreto(p, p === imp ? `<p class="palabra mal">Eres el impostor</p><p class="nota">La categoría es <b>${c}</b></p>` : `<p>Entre todos vais a dibujar</p><p class="palabra">${w}</p>`);
    for (let v = 0; v < +o.v; v++) for (const p of ps) {
      let z;
      await pide(`<p>Vuelta ${v + 1} de ${o.v}. ${nom(p)}, un solo trazo. Categoría: <b>${c}</b></p><div class="papel"></div><p class="error" role="alert"></p>` + botones(boton('ok', 'Listo'), boton('borra', 'Repetir mi trazo', 'suave')), {
        hoja: 'ancha', turno: p, monta: st => { z = lienzo($('.papel', st), tr, () => p.color, true); },
        al: k => { if (k === 'borra') { z.borra(); return undefined; } if (!z.hechos()) { $('.error').textContent = 'Dibuja un trazo antes de pasar.'; return undefined; } return 'ok'; },
      });
    }
    await pide('<h1>Mirad bien el dibujo</h1><div class="papel"></div>' + botones(boton('ok', 'Votar')), { hoja: 'ancha', monta: st => { lienzo($('.papel', st), tr.slice(), () => '#000', true).hechos(); $('canvas', st).style.pointerEvents = 'none'; } });
    const { elegido } = await vota(ps, ps, '¿Quién es el impostor?', o.voto);
    let gana = elegido !== imp;
    if (!gana) {
      await di(`<h1>¡Pillado, ${esc(imp.nombre)}!</h1><p>Di en voz alta qué crees que era el dibujo.</p>`, 'Ver la palabra');
      gana = await pide(`<p class="palabra">${w}</p><h2>¿Lo ha acertado?</h2>` + botones(boton('si', 'Sí'), boton('no', 'No', 'suave'))) === 'si';
    }
    ps.forEach(p => suma(p, p === imp ? (gana ? 3 : 0) : (gana ? 0 : 1)));
    return `<h1>${gana ? 'Gana el impostor' : 'Ganan los artistas'}</h1><p>El impostor era ${nom(imp)} y el dibujo era <b>${w}</b>.</p>`;
  },
},
{
  id: 'pregunta', movil: LO_SUYO, grupo: 'oculto', nombre: 'La Pregunta Trampa', icono: '❓', min: 3, lema: 'A uno le ha tocado una pregunta distinta.',
  reglas: ['Cada uno lee una pregunta y escribe su respuesta en secreto. A uno le toca otra pregunta parecida.', 'Se enseñan todas las respuestas junto a la pregunta verdadera.', 'Por turnos, explicad vuestra respuesta. Quien tenga la trampa, que disimule.', 'Puntos: 1 para cada uno si lo cazáis, 3 para el de la trampa si se libra.'],
  opciones: [OP_VOTO],
  async ronda({ ps, o }) {
    const [a, b] = baraja(saca('pregimp', PREGUNTAS_IMP)), imp = uno(ps), r = {};
    for (const p of ps) { r[p.id] = await escribe(p, `<p>Contesta sin decir nada en voz alta</p><h1>${p === imp ? b : a}</h1>`, { pista: 'Tu respuesta' }); }
    const tab = `<h1>${a}</h1><ul class="lista">${ps.map(p => `<li>${ficha(p)}<span>${esc(p.nombre)}: <b>${esc(r[p.id])}</b></span></li>`).join('')}</ul>`;
    await di(`<p class="antes">La pregunta verdadera era</p>${tab}`, 'Explicarse por turnos');
    await vueltas(ps, 1, p => `<p>Has contestado <b>${esc(r[p.id])}</b>. Explícate.</p><p class="nota">${a}</p>`, 'Votar ya');
    const { elegido } = await vota(ps, ps, '¿Quién tenía otra pregunta?', o.voto), gana = elegido !== imp;
    ps.forEach(p => suma(p, p === imp ? (gana ? 3 : 0) : (gana ? 0 : 1)));
    return `<h1>${gana ? `${esc(imp.nombre)} os ha engañado` : `¡Cazasteis a ${esc(imp.nombre)}!`}</h1><p>Su pregunta era: <b>${b}</b></p>`;
  },
},
/* ================= ACTUAR ================= */
{
  id: 'mimica', movil: LO_SUYO, grupo: 'actua', nombre: 'Mímica', icono: '🤹', min: 3, lema: 'Sin hablar y sin hacer ruidos.',
  reglas: ['En tu turno coges la tablet y representas lo que salga, solo con gestos.', 'Cuando alguien acierte, toca su nombre y aparece otra.', 'Puntos: 1 para quien actúa y 1 para quien acierta.'],
  opciones: [opTiempo(60, 45, 60, 90), OP_CAT],
  ronda: ({ ps, o }) => adivinanzas(ps, o, { intro: 'Te toca actuar. El tiempo empieza al tocar el botón.', carta: () => { const { c, w } = sacaPalabra(o.cat); return `<p class="antes">${c}</p><p class="palabra">${w}</p>`; } }),
},
{
  id: 'prohibida', movil: LO_SUYO, grupo: 'actua', nombre: 'Palabra Prohibida', icono: '🤐', min: 3, lema: 'Explícalo sin decir lo evidente.',
  reglas: ['Explica la palabra sin decirla y sin usar ninguna de las cinco prohibidas.', 'La persona de al lado vigila la pantalla.', 'Cuando alguien acierte, toca su nombre.', 'Puntos: 1 para quien explica y 1 para quien acierta. Decir una prohibida resta 1.'],
  opciones: [opTiempo(60, 45, 60, 90)],
  ronda: ({ ps, o }) => adivinanzas(ps, o, { intro: 'Te toca explicar. El tiempo empieza al tocar el botón.', falta: 'Ha dicho una prohibida', carta: () => { const k = saca('tabu', TABU); return `<p class="palabra">${k.w}</p><ul class="prohibidas">${k.f.map(x => `<li>${x}</li>`).join('')}</ul>`; } }),
},
{
  id: 'dibuja', movil: LO_SUYO, grupo: 'actua', nombre: 'Dibuja y Adivina', icono: '✏️', min: 3, lema: 'Dibuja en la tablet, sin letras ni números.',
  reglas: ['Por turnos, cada uno ve una palabra en secreto y la dibuja en la pantalla.', 'Los demás dicen en voz alta lo que creen que es.', 'Toca el nombre de quien acierte.', 'Puntos: 2 para quien acierta y 1 para quien dibuja.'],
  opciones: [opTiempo(90, 60, 90, 120), OP_CAT],
  async ronda({ ps, o }) {
    for (const p of ps) {
      const { c, w } = sacaPalabra(o.cat);
      await secreto(p, `<p class="antes">${c}</p><p>Dibuja</p><p class="palabra">${w}</p>`, 'Empezar a dibujar');
      const cs = ['#1d2b27', '#d6452b', '#1f6fb8', '#2e8b3d', '#e0a100', '#8a5a2b']; let col = cs[0], z;
      const v = await conTiempo(crono(+o.t), `<div class="papel"></div><div class="colores">${cs.map((k, i) => `<button class="${i ? '' : 'si'}" style="background:${k}" data-v="c:${k}" aria-label="Color ${i + 1}"></button>`).join('')}<button class="bt suave" style="width:auto;border-radius:14px;border:0" data-v="vacia">Borrar todo</button></div><p>¿Quién lo ha acertado?</p>${caras(ps.filter(x => x !== p))}`, {
        hoja: 'ancha', turno: p, monta: st => { z = lienzo($('.papel', st), [], () => col); },
        al: (k, b) => {
          if (k === 'vacia') { z.vacia(); return undefined; }
          if (k.slice(0, 2) === 'c:') { col = k.slice(2); $$('.colores .si').forEach(x => x.classList.remove('si')); b.classList.add('si'); return undefined; }
          return k;
        },
      });
      const q = ps.find(x => x.id === v); if (q) { suma(q, 2); suma(p, 1); sonBien(); }
      await di(`<h1>${q ? `¡Bien, ${esc(q.nombre)}!` : 'Se acabó el tiempo'}</h1><p>Era</p><p class="palabra">${w}</p>`);
    }
    return '<h1>Fin de la ronda</h1>';
  },
},
{
  id: 'pinturillo', movil: LO_SUYO, grupo: 'actua', nombre: 'Pinturillo', icono: '🖍️', min: 3, lema: 'Elige palabra, dibuja y que corran las pistas.',
  reglas: ['En tu turno ves tres palabras en secreto y eliges cuál dibujar.', 'Deja la tablet en la mesa y dibuja, sin letras ni números. Los demás ven cuántas letras tiene.', 'Con el tiempo van apareciendo letras de pista.', 'Decid las respuestas en voz alta y tocad el nombre de quien acierte primero.', 'Puntos: de 5 a 1 para quien acierta, más cuanto antes. 2 para quien dibuja.'],
  opciones: [opTiempo(90, 60, 90, 120), { id: 'v', nombre: 'Vueltas', def: '1', valores: [['1', '1'], ['2', '2'], ['3', '3']] }, { id: 'pis', nombre: 'Letras de pista', def: 'si', valores: [['si', 'Sí'], ['no', 'No']] }],
  async ronda({ ps, o }) {
    const COL = [['#1d2b27', 'Negro'], ['#d6452b', 'Rojo'], ['#f07f2e', 'Naranja'], ['#f4c81f', 'Amarillo'], ['#2e8b3d', 'Verde'], ['#1f6fb8', 'Azul'], ['#7a3fa0', 'Morado'], ['#e57fb0', 'Rosa'], ['#8a5a2b', 'Marrón']];
    for (let vu = 0; vu < +o.v; vu++) for (const p of ps) {
      const tres = baraja(CATS).slice(0, 3).map(c => sacaPalabra(c).w);
      const w = tres[+(await privado(p, `<p class="antes">Solo para ${nom(p)}</p><h1>¿Qué vas a dibujar?</h1>${elige(tres)}<p>El tiempo empieza al elegir.</p>`, { pasa: 'Te toca dibujar. Que nadie más mire.' })).v];
      const ls = Array.from(w), hay = ls.map((c, i) => c === ' ' || c === '-' ? -1 : i).filter(i => i >= 0);
      // Como mucho un tercio de las letras, repartidas desde el 40 % del tiempo.
      const pistas = o.pis === 'si' ? baraja(hay).slice(0, Math.min(4, Math.floor(hay.length / 3))) : [];
      const c = crono(+o.t); let col = COL[0][0], g = 1, z, t;
      const pintaHuecos = () => {
        const gastado = 1 - Math.max(0, c.fin - Date.now()) / c.total;
        const n = pistas.filter((_, i) => gastado >= .4 + .5 * i / pistas.length).length, ver = pistas.slice(0, n);
        const h = $('.huecos'); if (!h || h.dataset.n === String(n)) return;
        h.dataset.n = n;
        h.innerHTML = ls.map((x, i) => x === ' ' ? '&nbsp; ' : hay.indexOf(i) < 0 || ver.indexOf(i) >= 0 ? esc(x) : '_').join('');
      };
      const marca = b => { $$('.si', b.parentNode).forEach(x => x.classList.remove('si')); b.classList.add('si'); };
      const v = await conTiempo(c, `<p class="huecos pq"></p><div class="papel"></div><div class="util"><div class="colores">${COL.map((k, i) => `<button class="${i ? '' : 'si'}" style="background:${k[0]}" data-v="c:${k[0]}" aria-label="${k[1]}"></button>`).join('')}<button class="goma" data-v="c:#ffffff" aria-label="Goma">🧽</button></div>` +
        `<div class="colores">${[[.7, 'fino'], [1, 'medio'], [3, 'grueso']].map(k => `<button class="goma ${k[0] === 1 ? 'si' : ''}" data-v="g:${k[0]}" aria-label="Trazo ${k[1]}"><i style="width:${6 + k[0] * 7}px;height:${6 + k[0] * 7}px"></i></button>`).join('')}</div>` +
        `<div class="colores"><button class="chip" data-v="borra">Deshacer</button><button class="chip" data-v="vacia">Borrar todo</button></div></div><p>¿Quién lo ha acertado?</p>${caras(ps.filter(x => x !== p))}`, {
        hoja: 'ancha', turno: p,
        monta: st => { z = lienzo($('.papel', st), [], () => col, false, () => g); pintaHuecos(); t = cada(pintaHuecos, 500); },
        al: (k, b) => {
          if (k === 'borra') { z.borra(); return undefined; }
          if (k === 'vacia') { z.vacia(); return undefined; }
          if (k.slice(0, 2) === 'c:') { col = k.slice(2); marca(b); return undefined; }
          if (k.slice(0, 2) === 'g:') { g = +k.slice(2); marca(b); return undefined; }
          return k;
        },
      });
      clearInterval(t);
      const q = ps.find(x => x.id === v), pt = Math.min(5, Math.max(1, Math.ceil(5 * (c.fin - Date.now()) / c.total)));
      if (q) { suma(q, pt); suma(p, 2); sonBien(); }
      await di(`<h1>${q ? `¡Bien, ${esc(q.nombre)}!` : 'Se acabó el tiempo'}</h1><p>Era</p><p class="palabra">${w}</p>${q ? `<p>${nom(q)} +${pt} · ${nom(p)} +2</p>` : ''}`);
    }
    return '<h1>¡Fin del Pinturillo!</h1>';
  },
},
{
  id: 'quiensoy', grupo: 'actua', nombre: '¿Quién soy?', icono: '🤔', min: 2, lema: 'Todos ven tu personaje menos tú.',
  reglas: ['En tu turno, sujeta la tablet con la pantalla hacia los demás, sin mirar.', 'Haz preguntas de sí o no: «¿Soy real?», «¿Salgo en una película?».', 'Un compañero toca «Acertado» o «Pasar» por ti.', 'Puntos: 1 por cada personaje acertado.'],
  opciones: [opTiempo(90, 60, 90, 120, 180)],
  async ronda({ ps, o }) {
    for (const p of ps) {
      await pasa(p, 'Cuando toques el botón, gira la pantalla hacia los demás sin mirarla.');
      for (let i = 3; i > 0; i--) { pide(`<h1>¡Gira la pantalla!</h1><p class="palabra">${i}</p>`, { turno: p }); pita(440, .1); await espera(1000); }
      const c = crono(+o.t); let n = 0, v;
      do {
        v = await conTiempo(c, `<p class="antes">${nom(p)} es</p><p class="palabra">${saca('quien', QUIEN)}</p>` + botones(boton('si', 'Acertado', 'bien'), boton('no', 'Pasar', 'suave')), { turno: p });
        if (v === 'si') { n++; suma(p, 1); sonBien(); }
      } while (v !== 'tiempo');
      await di(`<h1>¡Tiempo!</h1><p>${nom(p)} ha acertado ${n}.</p>`);
    }
    return '<h1>Fin de la ronda</h1>';
  },
},
/* ================= PALABRAS ================= */
{
  id: 'unica', movil: LO_SUYO, grupo: 'palabra', nombre: 'Pista Única', icono: '💡', min: 3, lema: 'Las pistas repetidas se borran.',
  reglas: ['Uno adivina. Los demás ven la palabra y escriben en secreto una pista de una sola palabra.', 'Si dos pistas coinciden, desaparecen.', 'Quien adivina ve las que quedan y tiene un intento.', 'Si acierta, 1 punto para quien adivina y 1 para cada pista que sobrevivió.'],
  opciones: [OP_CAT],
  async ronda({ ps, o }) {
    const [q, ...r] = ps, { w } = sacaPalabra(o.cat), pis = {};
    await di(`${ficha(q, 'grande')}<h1>Adivina ${esc(q.nombre)}</h1><p>Los demás escribirán una pista cada uno.</p>`, 'Seguir', { turno: q });
    for (const p of r) {
      pis[p.id] = await escribe(p, `<p>La palabra es</p><p class="palabra">${w}</p><p>Escribe una pista de una sola palabra.</p>`, { max: 20, pasa: `Que no mire ${esc(q.nombre)}.`, pista: 'Tu pista', valida: t => /\s/.test(t) ? 'Tiene que ser una sola palabra.' : norma(t) === norma(w) ? 'No puedes escribir la palabra secreta.' : !norma(t) ? 'Usa letras o números.' : '' });
    }
    const k = p => norma(pis[p.id]).replace(/(es|s)$/, ''), vale = p => r.filter(x => k(x) === k(p)).length === 1;
    await pasa(q, 'Ya tienes tus pistas.');
    await di(`<p class="antes">Pistas para ${nom(q)}</p><div class="opciones">${r.map(p => `<span class="op">${ficha(p)}${vale(p) ? esc(pis[p.id]) : '— repetida —'}</span>`).join('')}</div><h2>Di tu respuesta en voz alta</h2>`, 'Ver la palabra', { turno: q });
    const ok = await pide(`<p>La palabra era</p><p class="palabra">${w}</p><h2>¿Ha acertado?</h2>` + botones(boton('si', 'Sí', 'bien'), boton('no', 'No', 'suave'))) === 'si';
    if (ok) { suma(q, 1); r.filter(vale).forEach(p => suma(p, 1)); sonBien(); } else sonMal();
    return `<h1>${ok ? `¡Bravo, ${esc(q.nombre)}!` : 'Esta vez no'}</h1><p>Pistas: ${r.map(p => `${nom(p)} ${esc(pis[p.id])}`).join(' · ')}</p>`;
  },
},
{
  id: 'sintonia', movil: LO_SUYO, grupo: 'palabra', nombre: 'Sintonía', icono: '🎚️', min: 2, lema: 'Una pista para dar en el punto exacto.',
  reglas: ['Uno ve un punto secreto entre dos extremos, por ejemplo entre «Frío» y «Caliente».', 'Da una pista en voz alta que caiga justo ahí: «una sopa de ayer».', 'Los demás, por turnos, colocan su marca sin ver las otras.', 'Puntos: 3, 2 o 1 según lo cerca que quede. Quien da la pista se lleva lo mismo que el mejor.'],
  async ronda({ ps }) {
    const [q, ...r] = ps, [a, b] = saca('sintonia', SINTONIA), meta = 4 + azar(93), m = {};
    const polos = `<div class="polos"><span>${a}</span><span>${b}</span></div>`, linea = `<span class="pin meta" style="left:${meta}%"></span>`;
    await secreto(q, `<h1>Tu punto secreto</h1><div class="dial">${polos}<div class="barra"><span class="zona" style="left:${Math.max(0, meta - 10)}%;right:${Math.max(0, 90 - meta)}%"></span>${linea}</div></div><p>Piensa una pista que caiga en ese punto y dila en voz alta. Sin números ni las palabras de los extremos.</p>`, 'Ya he dado la pista');
    for (const p of r) {
      m[p.id] = Math.max(0, Math.min(100, +(await privado(p, `<h1>¿Dónde cae la pista?</h1><div class="dial">${polos}<div class="barra"><input type="range" min="0" max="100" value="50" aria-label="De ${a} a ${b}"></div></div>` + botones(boton('ok', 'Aquí')), { pasa: 'Coloca tu marca sin que la vean.' })).c[0] || 0));
    }
    const pt = p => { const d = Math.abs(m[p.id] - meta); return d <= 4 ? 3 : d <= 10 ? 2 : d <= 18 ? 1 : 0; };
    r.forEach(p => suma(p, pt(p))); suma(q, Math.max(...r.map(pt)));
    return `<h1>El punto estaba aquí</h1><div class="dial">${polos}<div class="barra">${linea}${r.map((p, i) => `<span class="pin" style="left:${m[p.id]}%;top:${[30, 70][i % 2]}%">${ficha(p)}</span>`).join('')}</div></div><p>${r.map(p => `${nom(p)} +${pt(p)}`).join(' · ')}</p>`;
  },
},
{
  id: 'codigo', movil: LO_SUYO, grupo: 'palabra', nombre: 'Código Secreto', icono: '🔐', min: 4, lema: 'Dos equipos, 25 palabras y un asesino.',
  reglas: ['La tablet reparte dos equipos, rojo y azul. Cada uno tiene un jefe, el único que ve la clave.', 'El jefe da una palabra y un número: «mar, 2» son dos palabras de su equipo.', 'El equipo toca palabras. Si falla, pierde el turno. Puede tocar una más que el número.', 'Gana quien descubra todas las suyas. Tocar la negra pierde la partida.', 'Puntos: 2 para cada uno del equipo ganador.'],
  async ronda({ ps }) {
    const eq = [ps.filter((_, i) => i % 2 === 0), ps.filter((_, i) => i % 2)], NE = ['Rojo', 'Azul'];
    const pal = baraja([].concat(...CATS.filter(c => ['Animales', 'Comida', 'Lugares', 'Objetos', 'Profesiones', 'Transportes'].indexOf(c) >= 0).map(c => PALABRAS[c]))).filter(w => w.length < 14).slice(0, 25);
    let t = azar(2);
    const cl = baraja([].concat(Array(9).fill(t), Array(8).fill(1 - t), Array(7).fill(2), [3])), vis = Array(25).fill(false);
    const quedan = e => cl.filter((k, i) => k === e && !vis[i]).length;
    const tab = todo => `<div class="clave">${pal.map((w, i) => `<button data-v="p:${i}" class="${todo || vis[i] ? 'k' + cl[i] : ''}" ${todo || vis[i] ? 'disabled' : ''} ${todo && vis[i] ? 'style="opacity:.3"' : ''}>${w}</button>`).join('')}</div>`;
    await di(`<h1>Equipos</h1>${[0, 1].map(e => `<p class="nota"><b>${NE[e]}</b>: ${lista(eq[e])}. Jefe: ${nom(eq[e][0])}</p>`).join('')}<p>Sentaos de forma que solo los jefes vean la clave cuando toque.</p>`, 'Empezar');
    let gana = null;
    while (gana === null) {
      const jefe = eq[t][0], dada = await privado(jefe, `<p><b>Equipo ${NE[t]}</b>: te quedan ${quedan(t)}. Rojo y azul son los equipos, la negra es el asesino.</p>${tab(true)}<input class="txt" maxlength="24" autocomplete="off" spellcheck="false" placeholder="Tu pista, una palabra"><p>¿Para cuántas palabras vale? Toca el número y la pista queda dada.</p>` + botones(...[1, 2, 3, 4, 5].map(n => boton('n:' + n, n))), {
        hoja: 'ancha', pasa: `Jefe del equipo ${NE[t].toLowerCase()}. Solo tú ves la clave.`, valida: (v, [x]) => !x ? 'Escribe una pista.' : /\s/.test(x) ? 'La pista es una sola palabra.' : pal.some((w, i) => !vis[i] && norma(w) === norma(x)) ? 'Esa palabra está en la mesa.' : '',
      }), pista = dada.c[0].slice(0, 24), num = +dada.v.slice(2);
      let quedanToques = num + 1, sigue = true, primero = true;
      while (sigue && gana === null) {
        const v = await pide(`<p>Equipo <b>${NE[t]}</b> (${lista(eq[t].slice(1))}). Pista:</p><h1>${esc(pista)}, ${num}</h1>${tab(false)}<p>Rojo: quedan ${quedan(0)} · Azul: quedan ${quedan(1)} · Toques: ${quedanToques}</p>` + (primero ? '' : botones(boton('paso', 'Plantarse', 'suave'))), { hoja: 'ancha', turno: eq[t][1] || jefe });
        if (v === 'paso') break;
        const i = +v.slice(2); vis[i] = true; primero = false; quedanToques--;
        if (cl[i] === 3) gana = 1 - t; else if (!quedan(t)) gana = t; else if (!quedan(1 - t)) gana = 1 - t;
        sigue = cl[i] === t && quedanToques > 0; cl[i] === t ? sonBien() : sonMal();
        if (gana === null && !sigue) await di(`<h1>${pal[i]}: ${cl[i] === t ? '¡vuestra!' : cl[i] === 2 ? 'no es de nadie' : 'era del otro equipo'}</h1><p>Turno del equipo ${NE[1 - t].toLowerCase()}.</p>`);
      }
      t = 1 - t;
    }
    eq[gana].forEach(p => suma(p, 2));
    return `<h1>Gana el equipo ${NE[gana].toLowerCase()}</h1><p>${lista(eq[gana])}</p>`;
  },
},
{
  id: 'stop', grupo: 'palabra', nombre: 'Stop', icono: '🔤', min: 2, lema: 'Una letra y a escribir. Con papel y boli.',
  reglas: ['Cada uno coge papel y boli.', 'Sale una letra y varias categorías: escribid una palabra para cada una.', 'El primero en terminar toca «¡Stop!», o se acaba el tiempo.', 'Repasad por turnos y apuntad: 10 si es única, 5 si está repetida, 0 si no vale.'],
  opciones: [opTiempo(120, 60, 120, 180), { id: 'n', nombre: 'Categorías', def: '5', valores: [['4', '4'], ['5', '5'], ['6', '6']] }],
  async ronda({ ps, o }) {
    const le = saca('letras', STOP_LETRAS), cs = baraja(STOP_CATS).slice(0, +o.n), n = {};
    await di('<h1>¿Tenéis papel y boli?</h1><p>La letra aparecerá al tocar el botón.</p>', 'Sacar letra');
    await conTiempo(crono(+o.t), `<p>Con la letra</p><p class="palabra">${le}</p><ul class="prohibidas">${cs.map(c => `<li>${c}</li>`).join('')}</ul>` + botones(boton('stop', '¡Stop!')));
    sonFin();
    for (const p of ps) {
      n[p.id] = cs.map(() => 0);
      await pide(`${ficha(p, 'grande')}<h1>${esc(p.nombre)} lee sus palabras</h1><p>Con la letra <b>${le}</b>. Toca los puntos para cambiarlos: 0, 5 o 10.</p><div class="stop"><table>${cs.map((c, i) => `<tr><th>${c}</th><td><button data-v="${i}" aria-label="Puntos de ${c}">0</button></td></tr>`).join('')}</table></div>` + botones(boton('ok', 'Apuntar')), {
        turno: p, al: (v, b) => { if (v === 'ok') return v; n[p.id][v] = (n[p.id][v] + 5) % 15; b.textContent = n[p.id][v]; },
      });
      suma(p, n[p.id].reduce((a, b) => a + b, 0));
    }
    return `<h1>Letra ${le}</h1>`;
  },
},
{
  id: 'bomba', grupo: 'palabra', nombre: 'La Bomba', icono: '💣', min: 2, lema: 'Di una palabra y pásala antes de que explote.',
  reglas: ['Sale un tema. En tu turno, di algo que encaje y toca «¡Dicho!» para pasar la tablet.', 'No vale repetir.', 'Nadie sabe cuándo va a explotar.', 'Puntos: 1 para todos menos para quien tenga la bomba.'],
  async ronda({ ps }) {
    const tema = saca('bomba', BOMBA);
    await di(`<p class="antes">Empieza ${nom(ps[0])}. El tema es</p><p class="palabra">${tema}</p>`, 'Encender la mecha', { turno: ps[0] });
    const fin = Date.now() + 15000 + azar(35000); let i = 0, pum = false, avisa = () => {};
    const t = cada(() => { pita(900, .05, 'square'); if (Date.now() >= fin) { clearInterval(t); pum = true; avisa('pum'); } }, 500);
    while (!pum) { const p = ps[i % ps.length]; const v = await pide(`<div class="bomba">💣</div><h1>${esc(p.nombre)}</h1><h2>${tema}</h2>` + botones(boton('ok', '¡Dicho!')), { turno: p, monta: (s, f) => { avisa = f; } }); if (v === 'ok') i++; }
    sonMal(); const k = ps[i % ps.length]; ps.forEach(p => { if (p !== k) suma(p, 1); });
    return `<div class="dib gr">💥</div><h1>¡Le ha explotado a ${esc(k.nombre)}!</h1>`;
  },
},
{
  id: 'oculta', movil: LO_SUYO, grupo: 'palabra', nombre: 'La Palabra Oculta', icono: '🎈', min: 2, lema: 'Letra a letra, antes de quedaros sin globos.',
  reglas: ['Uno escribe una palabra secreta, o deja que la ponga la tablet.', 'Los demás dicen una letra por turnos. Cada fallo explota un globo.', 'Puntos: 1 por cada letra acertada y 2 más por completar la palabra.', 'Si os quedáis sin globos, quien la escribió gana 3.'],
  opciones: [{ id: 'modo', nombre: 'La palabra la pone', def: 'jug', valores: [['jug', 'Un jugador'], ['auto', 'La tablet']] }],
  async ronda({ ps, o }) {
    let w, aut = null, r = ps;
    if (o.modo === 'auto') w = sacaPalabra('todas').w;
    else { aut = ps[0]; r = ps.slice(1); w = await escribe(aut, '<h1>Escribe una palabra secreta</h1>', { max: 22, pista: 'Palabra o frase corta', valida: t => (t.match(/\p{L}/gu) || []).length < 3 ? 'Necesita al menos 3 letras.' : /^[\p{L} -]+$/u.test(t) ? '' : 'Solo letras y espacios.' }); await di('<h1>Palabra guardada</h1><p>Pon la tablet en el centro de la mesa.</p>'); }
    const plano = c => c.toLowerCase().replace('ñ', '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('\u0001', 'ñ');
    const ls = Array.from(w).map(plano), abc = [...'abcdefghijklmnñopqrstuvwxyz'], dichas = []; let vidas = 7, i = 0;
    const hay = c => abc.indexOf(c) >= 0, falta = () => ls.some(c => hay(c) && dichas.indexOf(c) < 0);
    while (vidas && falta()) {
      const p = r[i++ % r.length];
      const c = await pide(`<div class="globos">${'🎈'.repeat(vidas)}</div><p class="huecos">${Array.from(w).map((c, k) => c === ' ' ? '&nbsp; ' : hay(ls[k]) && dichas.indexOf(ls[k]) < 0 ? '_' : esc(c)).join('')}</p><p>${nom(p)}, elige una letra</p><div class="teclas">${abc.map(c => `<button data-v="${c}" ${dichas.indexOf(c) >= 0 ? 'disabled' : ''}>${c.toUpperCase()}</button>`).join('')}</div>`, { turno: p });
      dichas.push(c);
      if (ls.indexOf(c) >= 0) { suma(p, 1); sonBien(); if (!falta()) suma(p, 2); } else { vidas--; sonMal(); }
    }
    if (!vidas && aut) suma(aut, 3);
    return `<h1>${vidas ? '¡Palabra completa!' : 'Sin globos'}</h1><p class="palabra">${esc(w)}</p>`;
  },
},
/* ================= CHARLA ================= */
{
  id: 'trivia', movil: '¿Dónde contesta cada uno?', grupo: 'charla', nombre: 'Trivial Familiar', icono: '🧠', min: 2, lema: 'Preguntas por turnos de ciencia, cine, deporte…',
  reglas: ['Por turnos, cada uno contesta una pregunta con cuatro opciones.', 'La tablet se queda en el centro: leed en voz alta.', 'Puntos: 1 por acierto.'],
  opciones: [{ id: 'n', nombre: 'Preguntas por persona', def: '3', valores: [['2', '2'], ['3', '3'], ['5', '5'], ['10', '10']] },
    { id: 'niv', nombre: 'Nivel', def: 'facil', valores: [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']] },
    { id: 'cat', nombre: 'Tema', def: 'todas', valores: [['todas', 'De todo']].concat(TRIVIA_INDICE.map(t => [t.id, t.c])) }],
  async ronda({ ps, o }) {
    for (let k = 0; k < +o.n; k++) for (const p of ps) {
      const q = await preguntaTrivia(o.cat, o.niv), r = baraja(q.r);
      const html = (v, fin) => `<p class="antes">${q.c} · Pregunta ${k + 1} de ${o.n} para ${nom(p)}</p><h1>${esc(q.q)}</h1><div class="opciones dos">${r.map((x, i) => `<button class="op ${fin ? (x === q.r[0] ? 'bien' : i === v ? 'mal' : '') : ''}" ${fin ? 'disabled' : ''} data-v="${i}">${esc(x)}</button>`).join('')}</div>`;
      const v = +await pide(html(-1), { turno: p, monta: (s, fin) => ofrece(p, html(-1), fin) }), ok = r[v] === q.r[0]; if (remoto(p)) ensena(p);
      if (ok) { suma(p, 1); sonBien(); } else sonMal();
      await di(html(v, true) + `<h2>${ok ? '¡Correcto!' : `Era: ${esc(q.r[0])}`}</h2>`, 'Siguiente', { turno: p });
    }
    return '<h1>Fin de las preguntas</h1>';
  },
},
{
  id: 'mentira', movil: LO_SUYO, grupo: 'charla', nombre: 'Dos Verdades y una Mentira', icono: '🤥', min: 3, lema: '¿Cuánto os conocéis de verdad?',
  reglas: ['En tu turno escribes dos cosas verdaderas sobre ti y una mentira.', 'Los demás, por turnos, eligen cuál creen que es la mentira.', 'Puntos: 1 por cazar la mentira y 1 para el mentiroso por cada engañado.', 'En cada ronda le toca a una persona.'],
  async ronda({ ps }) {
    const [q, ...r] = ps;
    const f = (await privado(q, `<h1>Dos verdades y una mentira</h1>${['Una verdad', 'Otra verdad', 'La mentira'].map(t => `<input class="txt" maxlength="90" autocomplete="off" placeholder="${t}" aria-label="${t}">`).join('')}` + botones(boton('ok', 'Mezclar y enseñar')), { pasa: 'Te toca escribir.', valida: (_, c) => c.length === 3 && c.every(Boolean) ? '' : 'Rellena las tres frases.' })).c;
    const m = baraja([0, 1, 2]), v = {};
    for (const p of r) { const h = `<p class="antes">Sobre ${nom(q)}. Contesta ${nom(p)}</p><h1>¿Cuál es la mentira?</h1><div class="opciones">${m.map((k, i) => `<button class="op" style="width:100%" data-v="${i}">${esc(f[k])}</button>`).join('')}</div>`; v[p.id] = m[await pide(h, { turno: p, monta: (s, fin) => ofrece(p, h, fin) })]; if (remoto(p)) ensena(p); }
    const ok = r.filter(p => v[p.id] === 2); ok.forEach(p => suma(p, 1)); suma(q, r.length - ok.length);
    return `<p>La mentira de ${nom(q)} era</p><h1>${esc(f[2])}</h1><p>${ok.length ? `La han cazado: ${lista(ok)}.` : 'No la ha cazado nadie.'}</p>`;
  },
},
{
  id: 'probable', movil: '¿Dónde vota cada uno?', grupo: 'charla', nombre: '¿Quién es más probable…?', icono: '👉', min: 3, lema: 'Votad en secreto y a reír.',
  reglas: ['Sale una frase: ¿quién es más probable que…?', 'La tablet pasa y cada uno vota en secreto. Vale votarse a uno mismo.', 'Puntos: 1 para quienes coincidan con la mayoría.'],
  async ronda({ ps }) {
    const f = saca('probable', PROBABLE), v = {};
    await di(`<p>¿Quién es más probable que…</p><h1>${f}?</h1>`, 'Votar');
    for (const p of ps) { v[p.id] = (await privado(p, `<h1>¿Quién es más probable que ${f}?</h1>${caras(ps)}`, { pasa: 'Tu voto es secreto.' })).v; }
    const n = p => ps.filter(x => v[x.id] === p.id).length, mx = Math.max(...ps.map(n)), g = ps.filter(p => n(p) === mx);
    ps.forEach(p => { if (g.some(x => x.id === v[p.id])) suma(p, 1); });
    return `<p>Es más probable que ${f}</p><h1>${g.map(p => esc(p.nombre)).join(' y ')}</h1>${tabla(ps.filter(n), n)}`;
  },
},
{
  id: 'reto', grupo: 'charla', nombre: 'Verdad o Reto', icono: '🎲', min: 2, lema: 'Versión familiar, para todas las edades.',
  reglas: ['En tu turno eliges verdad o reto.', 'Los demás deciden si lo has cumplido.', 'Puntos: 1 por verdad y 2 por reto.'],
  async ronda({ ps }) {
    for (const p of ps) {
      const v = await pide(`${ficha(p, 'grande')}<h1>${esc(p.nombre)}</h1>` + botones(boton('v', 'Verdad'), boton('r', 'Reto'), boton('a', 'Que decida la suerte', 'suave')), { turno: p });
      const reto = v === 'r' || (v === 'a' && azar(2) === 1), txt = reto ? saca('retos', RETOS) : saca('verdades', VERDADES);
      if (await pide(`<p class="antes">${reto ? 'Reto' : 'Verdad'} para ${nom(p)}</p><h1>${txt}</h1>` + botones(boton('si', 'Cumplido', 'bien'), boton('no', 'Se ha rajado', 'suave')), { turno: p }) === 'si') { suma(p, reto ? 2 : 1); sonBien(); }
    }
    return '<h1>Vuelta completa</h1>';
  },
},
/* ================= MESA ================= */
{
  id: 'oca', grupo: 'mesa', nombre: 'La Oca', icono: '🦢', min: 2, tres: true, lema: 'De oca a oca y tiro porque me toca.',
  reglas: ['Tirad el dado por turnos y avanzad hasta la casilla 63.', 'Oca 🦢 y puente 🌉: saltas y vuelves a tirar.', 'Posada 🏠: un turno sin tirar. Pozo 🕳️ y cárcel 🔒: dos turnos.', 'Laberinto 🌀: vuelves a la 30. Calavera 💀: vuelves a la 1.', 'Hay que llegar justo: si te pasas, rebotas. Puntos: 3 para quien gane.'],
  async ronda({ ps }) {
    const pos = {}, pena = {}, D = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']; ps.forEach(p => { pos[p.id] = 1; pena[p.id] = 0; });
    const S = { 6: '🌉', 12: '🌉', 19: '🏠', 31: '🕳️', 42: '🌀', 52: '🔒', 58: '💀', 63: '🏁' }; OCAS.slice(0, -1).forEach(k => { S[k] = '🦢'; });
    const tab = () => `<div class="oca">${ESPIRAL.map(([x, y], i) => `<div style="grid-column:${x + 1};grid-row:${y + 1}" class="${i === 62 ? 'meta' : S[i + 1] ? 'esp' : ''}">${i + 1}<span class="s">${S[i + 1] || ''}</span><span class="f">${ps.filter(p => pos[p.id] === i + 1).map(p => ficha(p)).join('')}</span></div>`).join('')}</div>`;
    const E = Tres.quiere() && Tres.oca(ps, pos, S);
    const pan = (p, txt, bot, dado) => E ? pide(`<div class="lado"><div class="tb"></div><div class="panel"><h2>${nom(p)}</h2><p>${txt}</p>${botones(boton('ok', bot))}</div></div>`, { hoja: 'ancha', turno: p, monta: () => E.pon($('.tb')) })
      : di(`${tab()}<div class="fila" style="align-items:center">${dado ? `<span class="dado">${D[dado - 1]}</span>` : ''}<p>${txt}</p></div>`, bot, { hoja: 'ancha', turno: p });
    for (let i = 0; ;) {
      const p = ps[i % ps.length];
      if (pena[p.id]) { pena[p.id]--; i++; await pan(p, `${nom(p)} pierde este turno.`, 'Siguiente'); continue; }
      await pan(p, `Turno de ${nom(p)}`, 'Tirar el dado');
      const d = 1 + azar(6), de = pos[p.id], c = casillaOca(de + d); if (E) await E.tira(d); else pita(330 + d * 40, .15);
      pos[p.id] = c.n; if (E) await E.mueve(ps.indexOf(p), de, d, pos);
      if (c.pierde) pena[p.id] = c.pierde;
      if (c.gana) { suma(p, 3); sonBien(); return `${tab()}<h1>¡Gana ${esc(p.nombre)}!</h1>`; }
      await pan(p, `${nom(p)} saca un <b>${d}</b>. ${c.txt || `Va a la casilla ${c.n}.`}`, c.otra ? 'Volver a tirar' : 'Siguiente', d);
      if (!c.otra) i++;
    }
  },
},
{
  id: 'parejas', grupo: 'mesa', nombre: 'Parejas', icono: '🃏', min: 2, lema: 'Memoria para pequeños y mayores.',
  reglas: ['En tu turno, levanta dos cartas.', 'Si son iguales te llevas 1 punto y sigues.', 'Si no, se tapan y juega el siguiente.'],
  opciones: [{ id: 'n', nombre: 'Cartas', def: '20', valores: [['12', '12'], ['20', '20'], ['30', '30']] }],
  async ronda({ ps, o }) {
    const n = +o.n, k = baraja(CARAS).slice(0, n / 2), m = baraja(k.concat(k)), ya = Array(n).fill(null); let i = 0, col = n === 12 ? 4 : n === 20 ? 5 : 6;
    const tab = ab => `<div class="parejas" style="grid-template-columns:repeat(${col},1fr)">${m.map((c, j) => { const v = ya[j] || ab.indexOf(j) >= 0; return `<button data-v="${j}" class="${ya[j] ? 'ab ya' : v ? 'ab' : ''}" ${v ? 'disabled' : ''} aria-label="${v ? c : 'Carta ' + (j + 1)}">${v ? c : ''}</button>`; }).join('')}</div>`;
    while (ya.some(x => !x)) {
      const p = ps[i % ps.length], cab = `<h2>Turno de ${nom(p)}</h2>`, ab = [];
      ab.push(+await pide(cab + tab(ab), { turno: p })); ab.push(+await pide(cab + tab(ab), { turno: p }));
      if (m[ab[0]] === m[ab[1]]) { ab.forEach(j => { ya[j] = p; }); suma(p, 1); sonBien(); } else { i++; await di(cab + tab(ab), 'Tapar y pasar', { turno: p }); }
    }
    return '<h1>¡Todas las parejas encontradas!</h1>';
  },
},
{
  id: 'cuatro', grupo: 'mesa', nombre: 'Cuatro en Raya', icono: '🔴', min: 2, tres: true, lema: 'Duelo de dos; en cada ronda rota la mesa.',
  reglas: ['Juegan dos personas. En la siguiente ronda entra el siguiente de la mesa.', 'Por turnos, tocad una columna para soltar una ficha.', 'Gana quien junte cuatro en línea, también en diagonal.', 'Puntos: 2 para quien gane, 1 para cada uno si empatan.'],
  async ronda({ ps }) {
    const d = ps.slice(0, 2), t = Array.from({ length: 7 }, () => Array(6).fill(null)); let i = 0, g = null;
    const tab = () => `<div class="cuatro">${t.map((c, x) => `<button data-v="${x}" aria-label="Columna ${x + 1}" ${g || c[5] ? 'disabled' : ''}>${[5, 4, 3, 2, 1, 0].map(y => `<i class="${g && g.some(k => k[0] === x && k[1] === y) ? 'gana' : ''}" ${c[y] ? `style="background:${c[y].color}"` : ''}></i>`).join('')}</button>`).join('')}</div>`;
    const E = Tres.quiere() && Tres.cuatro();
    while (!g && t.some(c => !c[5])) {
      const p = d[i++ % 2], cab = `<h2>${nom(d[0])} contra ${nom(d[1])}</h2><p>Suelta ${nom(p)}</p>`;
      const x = +await pide(E ? `<div class="lado"><div class="tb"></div><div class="panel">${cab}<p>Toca una columna.</p></div></div>` : cab + tab(), { turno: p, hoja: E ? 'ancha' : '', monta: () => { if (E) E.pon($('.tb')); }, al: v => t[+v][5] ? undefined : v }), y = t[x].indexOf(null);
      t[x][y] = p; if (E) await E.suelta(x, y, p.color); pita(300, .1); g = cuatroEnRaya(t, x, y);
      if (g && E) await E.gana(g);
      if (g) { suma(p, 2); sonBien(); return `<h1>¡Gana ${esc(p.nombre)}!</h1>${tab()}`; }
    }
    d.forEach(p => suma(p, 1)); return `<h1>Empate</h1>${tab()}`;
  },
},
];
