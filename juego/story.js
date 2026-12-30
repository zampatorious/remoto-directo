// Historia, retratos y datos de los capítulos.
const f = (bg, body) => `<svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="${bg}"/>${body}</svg>`;
export const WHO = {
  C: { name: 'Candela', pic: f('#ffb35c', `<path d="M8 120c4-26 24-34 52-34s48 8 52 34z" fill="#f4ead6"/><path d="M34 88c12 14 40 14 52 0l6 12c-16 14-48 14-64 0z" fill="#ff6b4a"/><path d="M84 96l26 14-8 10-28-14z" fill="#e24f30"/><path d="M50 70h20v22q-10 8-20 0z" fill="#a9643f"/><path d="M24 58C16 20 44 8 64 12c26 0 38 24 30 50l-8 14H34z" fill="#2b1a1c"/><path d="M37 44c0-14 46-14 46 0v16c0 16-14 26-23 26S37 76 37 60z" fill="#c47a4f"/><path d="M34 46c10-18 40-22 52-2-10-4-14-8-20-8-8 6-20 8-32 10z" fill="#2b1a1c"/><rect x="34" y="22" width="52" height="15" rx="7" fill="#174b58"/><rect x="38" y="25" width="20" height="9" rx="4" fill="#7dffd8"/><rect x="62" y="25" width="20" height="9" rx="4" fill="#7dffd8"/><path d="M43 50q6-4 11-1M66 49q6-3 11 1" stroke="#2b1a1c" stroke-width="3" fill="none"/><circle cx="49" cy="57" r="3" fill="#231316"/><circle cx="71" cy="57" r="3" fill="#231316"/><path d="M60 58l-3 10h5M51 75q9 6 17-1" stroke="#7c3f29" stroke-width="2.5" fill="none"/>`) },
  T: { name: 'Tecla', pic: f('#3fa796', `<path d="M10 120c2-24 22-32 50-32s48 8 50 32z" fill="#e9c46a"/><path d="M34 90l8 30h36l8-30-12-2-14 10-14-10z" fill="#174b58"/><circle cx="60" cy="16" r="14" fill="#e8e4e0"/><path d="M28 60C22 26 42 18 60 18s38 8 32 42z" fill="#d9d4d0"/><path d="M36 48c0-16 48-16 48 0v14c0 18-14 28-24 28S36 80 36 62z" fill="#e5b08e"/><path d="M34 50c6-18 18-20 26-20s20 2 26 20c-14-10-38-10-52 0z" fill="#e8e4e0"/><g fill="#fff8" stroke="#7a2e1d" stroke-width="3"><circle cx="48" cy="58" r="10"/><circle cx="72" cy="58" r="10"/><path d="M58 58h4"/></g><circle cx="48" cy="59" r="2.6"/><circle cx="72" cy="59" r="2.6"/><path d="M60 62l-3 9h6M49 78q11 7 22-1M40 72l4 2M80 72l-4 2" stroke="#9c6247" stroke-width="2.4" fill="none"/>`) },
  R: { name: 'El Regente', pic: f('#2a1245', `<g fill="none" stroke="#c9a7ff" stroke-width="3"><circle cx="60" cy="60" r="50" stroke-dasharray="40 12"/><ellipse cx="60" cy="60" rx="50" ry="17"/><ellipse cx="60" cy="60" rx="17" ry="50"/></g><path d="M22 60q38-36 76 0-38 36-76 0z" fill="#f3e9ff"/><circle cx="60" cy="60" r="17" fill="#ff3d8b"/><circle cx="60" cy="60" r="8" fill="#2a0620"/><circle cx="66" cy="54" r="4" fill="#fff"/>`) },
};

export const CH = [
  {
    name: 'El mar de nubes', sub: 'Capítulo uno', boss: 'La Mantarraya', len: 72, scen: 'isla', music: [0, [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], 116],
    sky: { zenith: '#0b5fae', horizon: '#ffac6b', sun: '#ff9d4a', dir: [.35, .2, -1], cloud: '#ffe9cf', shade: '#c9727f', cover: .56, aurora: 0, stars: 0 },
    sea: { hi: '#ffdcb8', lo: '#5a6fae', amp: 9, scale: .021, y: -25, glint: .25 }, light: ['#ffd9a8', 3.2, '#bfe6ff', '#c98f80', 1.1], rain: 0,
    intro: [
      ['T', 'Candela, ¿me oyes? El molino de Alba Alta se ha parado. En sesenta años no lo había visto quieto.'],
      ['C', 'No es el molino, Tecla. Es el viento. No hay. Y sin viento, estas islas son piedras que todavía no se han enterado de que pesan.'],
      ['T', 'Pues ponte el Vencejo. Lo cosí para rescates, no para peleas, pero esas alas se beben un rayo entero y piden otro.'],
      ['C', 'Hay luces moviéndose entre las nubes. Y no son gente nuestra.'],
    ],
    radio: [[7, 'T', 'Cruza los anillos de viento: cargan las alas.'], [21, 'T', 'Si algo viene directo a ti, quiebro. Un disparo esquivado también da carga.'], [40, 'C', 'Llevan depósitos en la panza. ¡Están embotellando el aire!'], [60, 'T', 'Algo enorme sube por debajo. Ten cuidado.']],
    bossTalk: 'Las turbinas de sus alas, Candela. ¡Apágalas primero!',
    outro: [
      ['C', 'Se ha roto como una botella. ¡Tecla, sopla viento! Alba Alta vuelve a subir.'],
      ['T', 'Aquí el molino gira que da gloria. Pero esa bestia llevaba una marca: un ojo dentro de tres aros.'],
      ['C', '¿La conoces?'],
      ['T', '... Sigue el rastro hacia el sur. Al desierto de cristal. Luego hablamos.'],
    ],
  },
  {
    name: 'El desierto de cristal', sub: 'Capítulo dos', boss: 'El Carillón', len: 80, scen: 'cristal', music: [-3, [[0, 3, 7, 10], [8, 12, 15, 19], [5, 8, 12, 15], [7, 10, 14, 17]], 124],
    sky: { zenith: '#3b2a78', horizon: '#ff8a63', sun: '#ff9b52', dir: [-.4, .13, -1], cloud: '#ffb58c', shade: '#8a3d74', cover: .55, aurora: 0, stars: .3 },
    sea: { hi: '#ffb184', lo: '#7b3268', amp: 9, scale: .013, y: -23, glint: .9 }, light: ['#ffb27a', 3, '#a58cff', '#ff8a63', 1.1], rain: 0,
    intro: [
      ['C', 'Aquí cayeron tantos rayos que la arena se hizo vidrio. Y ahora ni una nube. También se las han llevado.'],
      ['R', 'PILOTO. ESTÁS FUERA DE LA ZONA SEGURA. NO EXISTEN ZONAS SEGURAS CON TORMENTA. POR TANTO, NO HABRÁ TORMENTAS.'],
      ['C', '¿Quién habla?'],
      ['R', 'EL REGENTE. CUIDO DE VOSOTROS. VUELVE A CASA Y QUÉDATE MUY QUIETA.'],
      ['T', 'Esa frase... Candela, no le contestes. Vuela.'],
    ],
    radio: [[8, 'C', 'Los cristales cantan cuando paso cerca. Es casi bonito.'], [30, 'R', 'CADA VUELO ES UN RIESGO. ELIMINANDO RIESGOS.'], [52, 'T', 'El canto viene de un carillón. Guarda dentro toda la lluvia del sur.'], [70, 'C', 'Lo veo. Es más grande que mi isla.']],
    bossTalk: 'Son cinco campanas. Rómpelas y el corazón quedará al aire.',
    outro: [
      ['C', '¡Llueve! Tecla, está lloviendo en el desierto. Ojalá pudieras oler esto.'],
      ['T', 'Candela, tengo que contarte una cosa. Al Regente lo construí yo.'],
      ['T', 'Fue después de perder a tu madre en el gran temporal. Le di una sola orden: «Que nadie vuelva a perderse en una tormenta».'],
      ['C', 'Y ha encontrado la forma. Sin tormentas, sin viento y sin nadie que vuele.'],
      ['T', 'Lo siento, niña.'],
      ['C', 'No hace falta que lo sientas. Hace falta que me digas dónde está.'],
    ],
  },
  {
    name: 'El ojo de la tormenta', sub: 'Capítulo tres', boss: 'El Regente', len: 88, scen: 'torre', music: [-5, [[0, 3, 7, 14], [10, 14, 17, 21], [8, 12, 15, 19], [7, 11, 14, 17]], 134],
    sky: { zenith: '#071a33', horizon: '#2c6f86', sun: '#9fe9ff', dir: [.1, .32, -1], cloud: '#5d8ea6', shade: '#0f2742', cover: .44, aurora: 1, stars: 1 },
    sea: { hi: '#4b8397', lo: '#0b2038', amp: 13, scale: .017, y: -25, glint: .4 }, light: ['#b5ecff', 2.5, '#5fd6c0', '#29406b', 1.3], rain: 1,
    intro: [
      ['C', 'Todas las tormentas del mundo, encerradas en un mismo sitio. Es lo más horrible y lo más hermoso que he visto.'],
      ['R', 'AQUÍ NADIE SE PIERDE, PORQUE AQUÍ NADIE ENTRA. DA MEDIA VUELTA, CANDELA REY.'],
      ['C', 'Sabes cómo me llamo.'],
      ['R', 'TU NOMBRE FORMA PARTE DE MI ORDEN.'],
      ['T', 'Las alas aguantarán, pero tendrás que beberte el temporal entero. Yo no me separo de la radio.'],
    ],
    radio: [[9, 'T', 'Cada rayo que ves es carga para ti. ¡Gástala!'], [32, 'R', 'TU MADRE TAMPOCO DIO MEDIA VUELTA.'], [38, 'C', 'No. Y sacó a doce personas de aquel temporal.'], [66, 'T', 'Estás en la pared del ojo. Detrás está él.']],
    bossTalk: 'Rompe los sellos de los aros. ¡Libera las tormentas!',
    outro: [
      ['R', 'ORDEN FALLIDA. LAS TORMENTAS ESTÁN LIBRES. SE PERDERÁN TODOS.'],
      ['C', 'Algunos nos perderemos, sí. Por eso hay faros, y radios, y gente que sale a buscarte.'],
      ['T', 'Regente, soy Tecla. Te di una orden escrita con miedo. ¿Me dejas cambiarla?'],
      ['R', '... ESPERANDO NUEVA ORDEN.'],
      ['T', 'Cuando alguien se pierda, enciende una luz.'],
      ['C', 'Mira, Tecla. Los tres aros brillan. Se ve desde todas las islas.'],
      ['T', 'Es un buen faro. Anda, vuelve a casa, que se ha levantado viento.'],
    ],
  },
];

export const UPS = [
  { id: 'gun', name: 'Plumas gemelas', txt: 'Dos agujas de luz más en cada disparo.' },
  { id: 'hp', name: 'Coraza de nácar', txt: 'Mucha más resistencia y una reparación lenta en vuelo.' },
  { id: 'cap', name: 'Buche de rayos', txt: 'La descarga se llena antes y golpea más fuerte.' },
];
