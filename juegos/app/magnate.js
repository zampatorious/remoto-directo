/* Magnate: comprar ciudades, cobrar alquileres y construir, al estilo del juego de propiedades de siempre. */
'use strict';
const Magnate = (() => {
  const GR = ['#8a5a33', '#57b4d8', '#c64a95', '#e88425', '#d0342c', '#d9b310', '#2f8f46', '#28479b'];
  const C = (n, g, p) => ({ n, t: 'calle', g, p }), E = n => ({ n, t: 'est', p: 200 }), S = n => ({ n, t: 'ser', p: 150 }), X = (n, t, k) => ({ n, t, k });
  const T = [X('Salida', 'nada'), C('Teruel', 0, 60), X('Buzón', 'buzon'), C('Cuenca', 0, 60), X('Impuesto', 'tasa', 200), E('Estación Norte'), C('Huesca', 1, 100), X('Suerte', 'suerte'), C('Soria', 1, 100), C('Ávila', 1, 120),
    X('Cárcel', 'nada'), C('Cáceres', 2, 140), S('Eléctrica'), C('Badajoz', 2, 140), C('Mérida', 2, 160), E('Estación Este'), C('León', 3, 180), X('Buzón', 'buzon'), C('Burgos', 3, 180), C('Salamanca', 3, 200),
    X('Descanso', 'nada'), C('Murcia', 4, 220), X('Suerte', 'suerte'), C('Alicante', 4, 220), C('Cartagena', 4, 240), E('Estación Sur'), C('Vigo', 5, 260), C('Gijón', 5, 260), S('Aguas'), C('Santander', 5, 280),
    X('A la cárcel', 'preso'), C('Málaga', 6, 300), C('Granada', 6, 300), X('Buzón', 'buzon'), C('Sevilla', 6, 320), E('Estación Oeste'), X('Suerte', 'suerte'), C('Barcelona', 7, 350), X('Impuesto de lujo', 'tasa', 100), C('Madrid', 7, 400)];
  const SUERTE = [['Te toca un viaje a la Salida. Cobras 200.', { ir: 0 }], ['Concierto en Madrid. Ve hasta allí.', { ir: 39 }], ['Feria de Sevilla. Ve hasta allí.', { ir: 34 }], ['Fin de semana en Cáceres. Ve hasta allí.', { ir: 11 }], ['Pierdes el tren. Ve a la estación siguiente.', { est: 1 }], ['Te has dejado las llaves. Retrocede 3 casillas.', { pasos: -3 }], ['Te pillan haciendo trampas. Vas a la cárcel.', { preso: 1 }], ['Guarda esta carta: sirve para salir de la cárcel.', { llave: 1 }], ['Arreglas las goteras: 25 por casa y 100 por hotel.', { obra: [25, 100] }], ['Multa por correr con el patinete.', { din: -15 }], ['Ganas el concurso de tortillas.', { din: 150 }], ['Tu inversión da beneficios.', { din: 50 }], ['Invitas a merendar: das 50 a cada jugador.', { cada: -50 }]];
  const BUZON = [['Vuelves a la Salida. Cobras 200.', { ir: 0 }], ['Error del banco a tu favor.', { din: 200 }], ['Factura del dentista.', { din: -50 }], ['Vendes trastos en el mercadillo.', { din: 50 }], ['Es tu cumpleaños: cada jugador te da 10.', { cada: 10 }], ['Te denuncia el vecino. Vas a la cárcel.', { preso: 1 }], ['Guarda esta carta: sirve para salir de la cárcel.', { llave: 1 }], ['Devolución de Hacienda.', { din: 20 }], ['Heredas de una tía lejana.', { din: 100 }], ['Matrícula del curso.', { din: -50 }], ['Revisión del tejado: 40 por casa y 115 por hotel.', { obra: [40, 115] }], ['Segundo premio en un concurso de disfraces.', { din: 10 }], ['Seguro del coche.', { din: -100 }]];
  const comprable = c => T[c].p !== undefined, grupo = g => T.map((x, i) => x.g === g ? i : -1).filter(i => i >= 0);
  const obra = g => 50 * (1 + (g >> 1));
  const nivel = c => Math.round(T[c].p * (.05 + T[c].p / 8000)), rentas = c => [1, 5, 14, 32, 38, 44].map(k => nivel(c) * k);
  const nueva = n => ({ din: Array(n).fill(1500), pos: Array(n).fill(0), preso: Array(n).fill(0), llave: Array(n).fill(0), fuera: Array(n).fill(false), due: {}, casas: {}, hip: {}, t: 0, ms: 0, suerte: [], buzon: [] });
  const de = (e, i) => Object.keys(e.due).map(Number).filter(c => e.due[c] === i).sort((a, b) => a - b);
  const todo = (e, c) => { const o = e.due[c]; return o !== undefined && grupo(T[c].g).every(x => e.due[x] === o); };
  function alquiler(e, c, dados) {
    const o = e.due[c], x = T[c]; if (o === undefined || e.hip[c]) return 0;
    if (x.t === 'est') return 25 * 2 ** (de(e, o).filter(k => T[k].t === 'est').length - 1);
    if (x.t === 'ser') return dados * (de(e, o).filter(k => T[k].t === 'ser').length === 2 ? 10 : 4);
    const n = e.casas[c] || 0; return n ? rentas(c)[n] : rentas(c)[0] * (todo(e, c) ? 2 : 1);
  }
  const casasDe = (e, g) => grupo(g).map(c => e.casas[c] || 0);
  /* Se construye y se vende por igual en todo el grupo. */
  const puedeObra = (e, c) => T[c].t === 'calle' && todo(e, c) && !grupo(T[c].g).some(x => e.hip[x]) && (e.casas[c] || 0) < 5 && (e.casas[c] || 0) === Math.min(...casasDe(e, T[c].g)) && e.din[e.due[c]] >= obra(T[c].g);
  const puedeVender = (e, c) => (e.casas[c] || 0) > 0 && e.casas[c] === Math.max(...casasDe(e, T[c].g));
  const sinCasas = (e, c) => T[c].t !== 'calle' || casasDe(e, T[c].g).every(n => !n);
  const puedeHip = (e, c) => !e.hip[c] && sinCasas(e, c), rescate = c => Math.ceil(T[c].p * .55);
  const liquido = (e, i) => de(e, i).reduce((s, c) => s + (e.hip[c] ? 0 : T[c].p / 2) + (e.casas[c] || 0) * obra(T[c].g) / 2, 0);
  const valor = (e, i) => e.din[i] + de(e, i).reduce((s, c) => s + (e.hip[c] ? T[c].p / 2 : T[c].p) + (e.casas[c] || 0) * obra(T[c].g), 0);
  const ficha = (c, e) => {
    const x = T[c], n = e ? e.casas[c] || 0 : -1, eur = k => k + ' €';
    const lineas = x.t === 'calle' ? [['Alquiler', eur(rentas(c)[0]), n === 0 && !(e && todo(e, c))], ['Con todo el color', eur(rentas(c)[0] * 2), n === 0 && !!e && todo(e, c)]].concat([1, 2, 3, 4, 5].map(k => [k === 5 ? 'Hotel' : k === 1 ? '1 casa' : k + ' casas', eur(rentas(c)[k]), n === k]), [['Cada casa cuesta', eur(obra(x.g))]])
      : x.t === 'est' ? [1, 2, 3, 4].map(k => [k === 1 ? '1 estación' : k + ' estaciones', eur(25 * 2 ** (k - 1)), !!e && de(e, e.due[c]).filter(q => T[q].t === 'est').length === k]) : [['1 servicio', '4 × dados'], ['2 servicios', '10 × dados']];
    return { t: 'prop', nombre: x.n, col: x.t === 'calle' ? GR[x.g] : x.t === 'est' ? '#333c40' : '#7d8a90', lineas: lineas.concat([['Hipoteca', eur(x.p / 2)]]), nota: e && e.hip[c] ? 'Hipotecada: no cobra' : '' };
  };
  return { T, GR, SUERTE, BUZON, comprable, grupo, obra, rentas, nueva, de, todo, alquiler, puedeObra, puedeVender, puedeHip, sinCasas, rescate, liquido, valor, ficha };
})();

JUEGOS.push({
  id: 'magnate', grupo: 'mesa', nombre: 'Magnate', icono: '🏘️', min: 2, max: 6, guarda: true, tres: true, movil: true, pista: 'En la tablet se juega entero. En el móvil, además, cada uno ve su dinero y sus propiedades.', lema: 'Compra ciudades, construye y arruina a la familia.',
  reglas: ['Tirad los dados y avanzad. Si caes en una propiedad libre, puedes comprarla; si no la quieres, sale a subasta.', 'Si es de otro, pagas alquiler. Con todo el color se cobra el doble y se pueden construir casas, siempre por igual.', 'Al pasar por la Salida cobras 200. Con dobles repites; al tercer doble vas a la cárcel.', 'De la cárcel se sale con dobles, pagando 50 o con una carta. Al tercer intento se paga.', 'En tu turno puedes construir, hipotecar y hacer tratos.', 'Gana el último en pie, o el más rico al acabar el tiempo. Puntos: 3 para quien gane.'],
  opciones: [{ id: 'min', nombre: 'Duración', def: '60', valores: [['30', '30 min'], ['60', '1 hora'], ['120', '2 horas'], ['0', 'Hasta que quede uno']] }],
  async ronda({ ps, o, estado, guarda }) {
    const M = Magnate, T = M.T, e = estado || M.nueva(ps.length), DD = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'], eur = n => `<b>${n} €</b>`;
    let reloj = Date.now(), dados = null;
    const icono = c => ({ suerte: '❔', buzon: '✉️', est: '🚉', ser: T[c].n === 'Aguas' ? '💧' : '💡', tasa: '💸', preso: '👮' }[T[c].t] || { 0: '➡️', 10: '🚔', 20: '🛋️' }[c] || ''), E = Tres.quiere() && Tres.magnate(ps, e, icono);
    const vivos = () => ps.map((_, i) => i).filter(i => !e.fuera[i]);
    const avisa = () => ps.forEach((p, i) => manda(p, { tit: `${e.din[i]} €`, sub: e.fuera[i] ? 'Estás en bancarrota.' : `${p.nombre}${e.llave[i] ? ` · ${e.llave[i]} carta${e.llave[i] > 1 ? 's' : ''} para salir de la cárcel` : ''}${M.de(e, i).length ? '' : ' · Aún no tienes propiedades'}`, cartas: M.de(e, i).map(c => M.ficha(c, e)) }));
    const tab = centro => {
      const xy = c => c <= 10 ? [11 - c, 11] : c <= 20 ? [1, 21 - c] : c <= 30 ? [c - 19, 1] : [11, c - 29];
      return `<div class="tablero magnate">${T.map((x, c) => {
        const [a, b] = xy(c), d = e.due[c], n = e.casas[c] || 0;
        return `<button data-v="ver:${c}" style="grid-column:${a};grid-row:${b}" class="${e.hip[c] ? 'hip' : ''}">${x.t === 'calle' ? `<u style="background:${M.GR[x.g]}">${n === 5 ? '🏨' : '▪'.repeat(n)}</u>` : ''}<span>${icono(c)}</span><em>${x.n}</em>${d !== undefined ? `<s style="background:${ps[d].color}"></s>` : ''}<span class="f">${vivos().filter(i => e.pos[i] === c).map(i => ficha(ps[i])).join('')}</span></button>`;
      }).join('')}<div class="centro">${dados ? `<span class="dado">${DD[dados[0] - 1]}${DD[dados[1] - 1]}</span>` : '<h2>Magnate</h2>'}${centro || ''}</div></div>`;
    };
    const saldos = () => `<ul class="lista saldos">${ps.map((p, i) => `<li class="${i === e.t ? 'lider' : ''}">${ficha(p)}<span>${esc(p.nombre)}</span><b>${e.fuera[i] ? 'Fuera' : e.din[i] + ' €'}</b></li>`).join('')}</ul>`;
    /* Tablero a un lado y decisión al otro. Tocar una casilla enseña su carta. */
    const pan = async (i, txt, bots) => { avisa(); if (E) await E.sincroniza(); return pide(`<div class="lado"><div class="tb">${E ? '' : tab()}</div><div class="panel"><h2>${nom(ps[i])}</h2><div>${txt}</div>${botones(...bots.map(b => boton(b[0], b[1], b[2])))}${saldos()}</div></div>`, {
      hoja: 'ancha', turno: ps[i], monta: () => { if (E) E.pon($('.tb')); }, al: v => {
        if (v.slice(0, 4) !== 'ver:') return v;
        const c = +v.slice(4); if (M.comprable(c)) modal(`${cartaProp(M.ficha(c, e.due[c] === undefined ? null : e))}<p>${e.due[c] === undefined ? `Libre. Cuesta ${eur(T[c].p)}` : `Es de ${nom(ps[e.due[c]])}`}</p>`, [['ok', 'Cerrar']]); return undefined;
      },
    }); };
    const sigue = (i, txt) => pan(i, txt, [['ok', 'Seguir']]);

    async function gestiona(i, deuda) {
      for (;;) {
        const mias = M.de(e, i), falta = deuda ? deuda - e.din[i] : 0; if (deuda && falta <= 0) return;
        avisa();
        const v = await pide(`<h1>${deuda ? `${esc(ps[i].nombre)}, te faltan ${falta} €` : `Propiedades de ${esc(ps[i].nombre)}`}</h1><p>Tienes ${eur(e.din[i])}.${deuda ? ' Vende casas o hipoteca para pagar.' : ''}</p><ul class="lista obras">${mias.map(c => {
          const n = e.casas[c] || 0, x = T[c], b = [];
          if (!deuda && M.puedeObra(e, c)) b.push(['mas', `${n === 4 ? 'Hotel' : 'Casa'} −${M.obra(x.g)}`]);
          if (M.puedeVender(e, c)) b.push(['menos', `Vender ${n === 5 ? 'hotel' : 'casa'} +${M.obra(x.g) / 2}`]);
          if (M.puedeHip(e, c)) b.push(['hip', `Hipotecar +${x.p / 2}`]);
          if (!deuda && e.hip[c] && e.din[i] >= M.rescate(c)) b.push(['des', `Levantar hipoteca −${M.rescate(c)}`]);
          return `<li><i style="background:${x.t === 'calle' ? M.GR[x.g] : '#7d8a90'}"></i><span>${x.n}${n === 5 ? ' · hotel' : n ? ` · ${n} ${n > 1 ? 'casas' : 'casa'}` : ''}${e.hip[c] ? ' · hipotecada' : ''}</span>${b.map(k => `<button class="chip" data-v="${k[0]}:${c}">${k[1]}</button>`).join('')}</li>`;
        }).join('') || '<li>Aún no tienes propiedades.</li>'}</ul>` + (deuda ? '' : botones(boton('ok', 'Volver'))), { turno: ps[i], hoja: 'ancha' });
        if (v === 'ok') return;
        const [k, c] = [v.split(':')[0], +v.split(':')[1]], ob = M.obra(T[c].g);
        if (k === 'mas') { e.din[i] -= ob; e.casas[c] = (e.casas[c] || 0) + 1; }
        if (k === 'menos') { e.din[i] += ob / 2; e.casas[c]--; }
        if (k === 'hip') { e.din[i] += T[c].p / 2; e.hip[c] = true; }
        if (k === 'des') { e.din[i] -= M.rescate(c); delete e.hip[c]; }
        pita(500, .08);
      }
    }
    /* Paga al acreedor (o al banco si es null). Devuelve false si quiebra. */
    async function paga(i, n, a) {
      if (e.din[i] < n && e.din[i] + M.liquido(e, i) >= n) await gestiona(i, n);
      if (e.din[i] >= n) { e.din[i] -= n; if (a !== null) e.din[a] += n; return true; }
      M.de(e, i).forEach(c => { e.din[i] += (e.casas[c] || 0) * M.obra(T[c].g) / 2; delete e.casas[c]; if (a !== null) e.due[c] = a; else { delete e.due[c]; delete e.hip[c]; } });
      if (a !== null) { e.din[a] += e.din[i]; e.llave[a] += e.llave[i]; }
      e.din[i] = 0; e.llave[i] = 0; e.fuera[i] = true; sonMal();
      await sigue(i, `<h1>¡Bancarrota!</h1><p>${nom(ps[i])} no puede pagar ${eur(n)}. ${a !== null ? `Todo pasa a ${nom(ps[a])}.` : 'Sus propiedades vuelven al banco.'}</p>`);
      return false;
    }
    async function subasta(c, desde) {
      let puja = 0, gana = null, l = rota(ps.map((_, i) => i), desde).filter(i => !e.fuera[i] && e.din[i] >= 10);
      while (l.length && !(l.length === 1 && gana === l[0])) {
        const i = l.shift();
        const v = await pan(i, `<h1>Subasta: ${T[c].n}</h1><p>${gana === null ? 'Aún no hay pujas.' : `Gana ${nom(ps[gana])} con ${eur(puja)}.`} Tienes ${eur(e.din[i])}.</p>`, [10, 50, 100].filter(k => puja + k <= e.din[i]).map(k => ['p:' + k, `Ofrecer ${puja + k}`]).concat([['paso', 'Me retiro', 'suave']]));
        if (v !== 'paso') { puja += +v.slice(2); gana = i; l.push(i); }
      }
      if (gana === null) return sigue(e.t, `<p>Nadie quiere ${T[c].n}. Sigue libre.</p>`);
      e.din[gana] -= puja; e.due[c] = gana; sonBien(); return sigue(gana, `<h1>¡Adjudicada!</h1><p>${T[c].n} es de ${nom(ps[gana])} por ${eur(puja)}.</p>`);
    }
    async function trato(i) {
      const otros = vivos().filter(k => k !== i), v = await pide(`<h1>¿Con quién haces el trato?</h1>${caras(otros.map(k => ps[k]))}` + botones(boton('no', 'Volver', 'suave')), { turno: ps[i] });
      const j = otros.find(k => ps[k].id === v); if (j === undefined) return;
      const da = { [i]: [], [j]: [] }; let din = 0; // positivo: i paga a j
      const libres = k => M.de(e, k).filter(c => M.sinCasas(e, c));
      const col = k => `<div><h2>${nom(ps[k])} da</h2><div class="opciones">${libres(k).map(c => `<button class="chip" data-v="x:${k}:${c}"><i class="punto" style="background:${T[c].t === 'calle' ? M.GR[T[c].g] : '#7d8a90'}"></i>${T[c].n}${e.hip[c] ? ' (hip.)' : ''}</button>`).join('') || 'Nada que ofrecer'}</div></div>`;
      const dinTxt = () => din > 0 ? `${nom(ps[i])} paga ${eur(din)}` : din < 0 ? `${nom(ps[j])} paga ${eur(-din)}` : 'Sin dinero de por medio';
      const r = await pide(`<h1>Trato</h1><div class="trato">${col(i)}${col(j)}</div><p id="din">${dinTxt()}</p><div class="opciones">${[-100, -50, -10, 10, 50, 100].map(k => `<button class="chip" data-v="d:${k}">${k > 0 ? '+' : '−'}${Math.abs(k)}</button>`).join('')}</div><p>${nom(ps[j])} tiene la última palabra.</p>` + botones(boton('si', `${esc(ps[j].nombre)} acepta`, 'bien'), boton('no', 'No hay trato', 'suave')), {
        hoja: 'ancha', turno: ps[i], al: (v, b) => {
          const k = v.split(':');
          if (k[0] === 'x') { const l = da[k[1]], q = l.indexOf(+k[2]); if (q >= 0) l.splice(q, 1); else l.push(+k[2]); b.classList.toggle('si', q < 0); return undefined; }
          if (k[0] === 'd') { din = Math.max(-e.din[j], Math.min(e.din[i], din + +k[1])); $('#din').innerHTML = dinTxt(); return undefined; }
          return v;
        },
      });
      if (r !== 'si' || (!din && !da[i].length && !da[j].length)) return;
      da[i].forEach(c => { e.due[c] = j; }); da[j].forEach(c => { e.due[c] = i; }); e.din[i] -= din; e.din[j] += din; sonBien();
    }
    const encierra = i => { e.pos[i] = 10; e.preso[i] = 1; };
    /* Lleva a i hasta la casilla c, cobrando si pasa por la Salida. */
    const lleva = (i, c) => { if (c < e.pos[i]) e.din[i] += 200; e.pos[i] = c; };
    async function carta(i, tipo) {
      const l = tipo === 'suerte' ? M.SUERTE : M.BUZON; if (!e[tipo].length) e[tipo] = baraja(l.map((_, k) => k));
      const [txt, q] = l[e[tipo].pop()];
      await sigue(i, `<div class="nota"><h2>${tipo === 'suerte' ? '❔ Suerte' : '✉️ Buzón'}</h2><p>${txt}</p>${q.din ? `<p>${q.din > 0 ? 'Cobras' : 'Pagas'} ${eur(Math.abs(q.din))}</p>` : ''}</div>`);
      if (q.din > 0) e.din[i] += q.din; if (q.din < 0) await paga(i, -q.din, null);
      if (q.llave) e.llave[i]++; if (q.preso) encierra(i);
      if (q.obra) { const n = M.de(e, i).reduce((s, c) => { const k = e.casas[c] || 0; return s + (k === 5 ? q.obra[1] : k * q.obra[0]); }, 0); if (n) await paga(i, n, null); }
      if (q.cada) for (const j of vivos()) { if (j === i || e.fuera[i]) continue; if (q.cada > 0) await paga(j, q.cada, i); else await paga(i, -q.cada, j); }
      if (q.ir !== undefined) { lleva(i, q.ir); await cae(i); }
      if (q.est) { lleva(i, [5, 15, 25, 35].find(c => c > e.pos[i]) || 5); await cae(i); }
      if (q.pasos) { e.pos[i] += q.pasos; await cae(i); }
    }
    async function cae(i) {
      const c = e.pos[i], x = T[c];
      if (x.t === 'preso') { sonMal(); encierra(i); return sigue(i, '<h1>¡A la cárcel!</h1>'); }
      if (x.t === 'tasa') { await sigue(i, `<h1>${x.n}</h1><p>Pagas ${eur(x.k)}.</p>`); return paga(i, x.k, null); }
      if (x.t === 'suerte' || x.t === 'buzon') return carta(i, x.t);
      if (!M.comprable(c)) return sigue(i, `<h1>${x.n}</h1><p>${c === 10 ? 'Solo de visita.' : 'Aquí no pasa nada.'}</p>`);
      const d = e.due[c];
      if (d === undefined) {
        const v = await pan(i, `${cartaProp(M.ficha(c))}<p>${x.n} está libre. Cuesta ${eur(x.p)}.</p>`, (e.din[i] >= x.p ? [['compra', `Comprar por ${x.p} €`]] : []).concat([['sub', 'Sacar a subasta', 'suave']]));
        if (v === 'compra') { e.din[i] -= x.p; e.due[c] = i; sonBien(); return; }
        return subasta(c, i);
      }
      if (d === i) return sigue(i, `<h1>${x.n}</h1><p>Es tuya. Descansa.</p>`);
      const a = M.alquiler(e, c, dados[0] + dados[1]);
      if (!a) return sigue(i, `<h1>${x.n}</h1><p>Está hipotecada: no pagas nada.</p>`);
      sonMal(); await sigue(i, `<h1>${x.n}</h1><p>Es de ${nom(ps[d])}. Pagas ${eur(a)} de alquiler.</p>`); return paga(i, a, d);
    }
    const EXTRA = [['gest', 'Construir o hipotecar', 'suave'], ['trato', 'Hacer un trato', 'suave']];
    /* Opciones del turno hasta que se elige una que no sea gestionar. */
    async function menu(i, txt, bots) {
      for (;;) {
        const v = await pan(i, txt, bots.concat(EXTRA, [['acaba', 'Terminar y contar', 'suave']]).filter(b => b[0] !== 'pagar' || e.din[i] >= 50));
        if (v === 'gest') await gestiona(i); else if (v === 'trato') await trato(i);
        else if (v === 'acaba') { if (await modal('<h2>¿Terminar la partida?</h2><p>Gana quien tenga más, sumando dinero, propiedades y casas.</p>', [['no', 'Seguir jugando'], ['si', 'Terminar y contar', 'suave']]) === 'si') return v; } else return v;
      }
    }
    const tira = async () => { dados = [1 + azar(6), 1 + azar(6)]; if (E) await E.tira(dados); else pita(420, .1); return dados[0] === dados[1]; };
    const limite = +o.min * 60000;
    while (vivos().length > 1) {
      const hoy = Date.now(); e.ms += Math.max(0, hoy - reloj); reloj = hoy; guarda(e);
      if (limite && e.ms >= limite) break;
      const i = e.t; let fin = false; dados = null;
      for (let doble = 1; ; doble++) {
        let d;
        if (e.preso[i]) {
          const v = await menu(i, `<h1>En la cárcel</h1><p>Intento ${e.preso[i]} de 3.</p>`, [['dobles', 'Tirar a ver si salen dobles'], ['pagar', 'Pagar 50 €']].concat(e.llave[i] ? [['llave', 'Usar la carta']] : []));
          if (v === 'acaba') { fin = true; break; }
          if (v === 'pagar') { e.din[i] -= 50; e.preso[i] = 0; } if (v === 'llave') { e.llave[i]--; e.preso[i] = 0; }
          d = await tira();
          if (v === 'dobles') {
            if (!d && e.preso[i] < 3) { e.preso[i]++; await sigue(i, '<h1>No hay dobles</h1><p>Te quedas en la cárcel.</p>'); break; }
            if (!d) { await sigue(i, `<p>Tercer intento sin dobles: pagas ${eur(50)} y sales.</p>`); if (!await paga(i, 50, null)) break; }
            e.preso[i] = 0; d = false; // al salir con dobles no se repite
          }
        } else {
          if (await menu(i, doble > 1 ? '<h1>¡Dobles! Repites</h1>' : '<h1>Te toca</h1>', [['tirar', 'Tirar los dados']]) === 'acaba') { fin = true; break; }
          d = await tira(); if (d && doble === 3) { encierra(i); sonMal(); await sigue(i, '<h1>Tercer doble: ¡a la cárcel!</h1>'); break; }
        }
        const pasaS = e.pos[i] + dados[0] + dados[1] >= 40; lleva(i, (e.pos[i] + dados[0] + dados[1]) % 40); if (pasaS) sonBien();
        await cae(i);
        if (e.fuera[i] || e.preso[i] || !d || vivos().length < 2) break;
      }
      if (fin) break;
      if (!e.fuera[i] && vivos().length > 1 && await menu(i, '<h1>Fin del turno</h1>', [['pasa', 'Pasar al siguiente']]) === 'acaba') break;
      do e.t = (e.t + 1) % ps.length; while (e.fuera[e.t]);
    }
    const v = ps.map((_, i) => e.fuera[i] ? 0 : M.valor(e, i)), mx = Math.max(...v), g = ps.filter((_, i) => v[i] === mx);
    g.forEach(p => suma(p, 3)); sonBien(); ps.forEach(p => manda(p, { tit: 'Fin de la partida', sub: `Gana ${g.map(x => x.nombre).join(' y ')}.` }));
    return `<h1>¡Gana ${g.map(p => esc(p.nombre)).join(' y ')}!</h1><p>Dinero, propiedades y casas</p>${tabla(ps, p => v[ps.indexOf(p)])}`;
  },
});
