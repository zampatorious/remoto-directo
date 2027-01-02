/* Trivial: unas 30.000 preguntas por tema. Los datos están en trivia/*.js (los crea datos/crea.py) y se cargan al usarlos.
   Cada bloque tiene una pregunta directa (d) y otra al revés (r); «%» es el hueco. Fila: sujeto, respuestas válidas y qué preguntas salen de ella (1, 2 o 3) más 4 × nivel.
   Las filas van de más a menos conocidas. */
'use strict';
const TEMAS = {}; // id -> {c, pozos: [fácil, medio, difícil]}
window.triviaEntra = (id, bl) => {
  const pozos = [[], [], []];
  bl.forEach(b => {
    b.filas = b.t.split('\n').map(l => { const [s, v, k] = l.split('\t'); return { s, v: v.split(',').map(Number), k: k & 3, n: k >> 2 }; });
    b.t = null;
    b.filas.forEach((f, i) => { if (f.k & 1) pozos[f.n].push([b, i, 0]); if (f.k & 2) pozos[f.n].push([b, i, 1]); });
  });
  TEMAS[id] = { pozos: pozos.map((p, i) => p.length ? p : pozos.find(x => x.length)) };
};
const cargaTema = id => TEMAS[id] ? Promise.resolve() : new Promise((ok, mal) => {
  const s = document.createElement('script'); s.src = `trivia/${id}.js`; s.onload = ok; s.onerror = () => { s.remove(); mal(Error('tema ' + id)); }; document.head.appendChild(s);
});
/* Recorre 0…n-1 en un orden revuelto sin repetir ninguno; solo guarda por dónde va. */
function sigue(clave, n) {
  const e = lee('t_' + clave, null) || { s: azar(n), k: 0 }; let paso = 7919; while (n % paso === 0) paso += 2;
  const i = (e.s % n + (e.k % n) * (paso % n)) % n; e.k++; guarda('t_' + clave, e); return i;
}
const distintas = (buena, saca1, vale) => { const r = [buena]; for (let k = 0; k < 400 && r.length < 4; k++) { const x = saca1(); if (x !== null && r.indexOf(x) < 0 && vale(x)) r.push(x); } return r; };
function armaPregunta([b, i, rev]) {
  const f = b.filas[i], fila = () => b.filas[azar(b.filas.length)];
  // Las falsas salen de filas igual de conocidas, para que no canten.
  const cerca = () => { const a = Math.max(30, Math.round(b.filas.length * .12)), j = i - a + azar(2 * a + 1); return b.filas[j] || fila(); };
  if (rev) {
    const v = f.v[0]; return { q: b.r.replace('%', () => b.v[v]), r: distintas(f.s, () => cerca().s, x => !b.filas.some(y => y.s === x && y.v.indexOf(v) >= 0)) };
  }
  const q = b.d.replace('%', () => f.s), ok = b.v[f.v[0]], malas = f.v.map(x => b.v[x]);
  if (b.num) { const n = +ok, a = b.num; return { q, r: distintas(ok, () => { const x = n + (azar(2) ? 1 : -1) * (1 + azar(a)); return x > 0 && x <= b.tope ? String(x) : null; }, x => malas.indexOf(x) < 0) }; }
  return { q, r: distintas(ok, () => b.v.length < 15 && azar(3) === 0 ? uno(b.v) : b.v[cerca().v[0]], x => malas.indexOf(x) < 0) };
}
/* nivel: facil | normal | dificil. Devuelve {c: tema, q: pregunta, r: [correcta, falsa, falsa, falsa]}. */
async function preguntaTrivia(tema, nivel) {
  const t = tema === 'todas' ? uno(TRIVIA_INDICE) : TRIVIA_INDICE.find(x => x.id === tema), azarN = azar(100);
  const n = nivel === 'facil' ? 0 : nivel === 'normal' ? (azarN < 45 ? 0 : 1) : (azarN < 40 ? 1 : 2);
  const mano = TRIVIA.filter(x => x.c === t.c), vistas = lee('t_mano_' + t.id, 0);
  if (nivel !== 'dificil' && vistas < mano.length && azar(nivel === 'facil' ? 2 : 5) === 0) { const x = mano[sigue('mano1_' + t.id, mano.length)]; guarda('t_mano_' + t.id, vistas + 1); return x; }
  if (t.id === 'mates') return Object.assign({ c: t.c }, cuenta(n, sigue('mates' + n, CUENTAS[n])));
  await cargaTema(t.id); const p = TEMAS[t.id].pozos[n];
  const q = armaPregunta(p[sigue(t.id + n, p.length)]), may = s => s[0].toUpperCase() + s.slice(1);
  return { c: t.c, q: q.q, r: q.r.map(may) };
}

/* ---------- mates y lógica: cada número da una pregunta distinta ---------- */
const GEN = (() => {
  const cerca = (n, a) => distintas(String(n), () => { const x = n + (azar(2) ? 1 : -1) * (1 + azar(a || Math.max(4, Math.ceil(Math.abs(n) * .2)))); return x >= 0 ? String(x) : null; }, () => true);
  const g = (n, f) => ({ n, f }), par = (i, a) => [i % a, Math.floor(i / a)];
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const COSAS = [['manzanas', 'naranjas'], ['cromos', 'canicas'], ['gatos', 'perros'], ['lápices', 'gomas'], ['magdalenas', 'galletas'], ['globos', 'caramelos'], ['coches', 'motos'], ['libros', 'cómics']], GENTE = ['Ana', 'Hugo', 'Carmen', 'Leo', 'Marta', 'Teo'];
  const div = n => { let c = 0; for (let k = 1; k <= n; k++) if (n % k === 0) c++; return c; };
  const ROM = n => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, l]) => { while (n >= v) { s += l; n -= v; } return s; }, '');
  const hora = m => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
  return [
    [g(1540, i => { const [a, b] = par(i, 44); return { q: `¿Cuánto es ${a + 6} + ${b + 5}?`, r: cerca(a + b + 11, 6) }; }), g(64, i => { const [a, b] = par(i, 8); return { q: `¿Cuánto es ${a + 2} × ${b + 2}?`, r: cerca((a + 2) * (b + 2), 6) }; }),
      g(800, i => { const [a, b] = par(i, 40); return { q: `¿Cuánto es ${a + b + 12} − ${b + 4}?`, r: cerca(a + 8, 5) }; }), g(90, i => ({ q: `¿Cuál es el doble de ${i + 6}?`, r: cerca(2 * (i + 6), 8) })), g(90, i => ({ q: `¿Cuál es la mitad de ${2 * (i + 6)}?`, r: cerca(i + 6, 6) })),
      g(84, i => { const [d, n] = par(i, 7); return { q: `Si hoy es ${DIAS[d]}, ¿qué día será dentro de ${n + 2} días?`, r: distintas(DIAS[(d + n + 2) % 7], () => uno(DIAS), () => true) }; }),
      g(200, i => { const [a, s] = par(i, 20); return { q: `¿Qué número sigue? ${[0, 1, 2, 3].map(k => a + 1 + k * (s + 2)).join(', ')}…`, r: cerca(a + 1 + 4 * (s + 2), 6) }; }),
      g(1536, i => { const c = COSAS[i % 8], j = Math.floor(i / 8), a = 3 + j % 16, b = 2 + Math.floor(j / 16); return { q: `${GENTE[i % 6]} tiene ${a} ${c[0]} y ${b} ${c[1]}. ¿Cuántas cosas tiene en total?`, r: cerca(a + b, 5) }; })],
    [g(1980, i => { const [a, b] = par(i, 36); return { q: `¿Cuánto es ${a + 11} × ${b % 7 + 3}${b > 6 ? ` + ${b - 6}` : ''}?`, r: cerca((a + 11) * (b % 7 + 3) + Math.max(0, b - 6), 12) }; }), g(900, i => { const [d, c] = par(i, 18); return { q: `¿Cuánto es ${(d + 3) * (c + 5)} entre ${d + 3}?`, r: cerca(c + 5, 6) }; }),
      g(560, i => { const P = [10, 20, 25, 50, 5, 75, 30][i % 7], n = (Math.floor(i / 7) + 1) * 20; return { q: `¿Cuánto es el ${P} % de ${n}?`, r: cerca(P * n / 100, 15) }; }), g(900, i => ({ q: `¿Cómo se escribe ${i + 12} en números romanos?`, r: distintas(ROM(i + 12), () => ROM(Math.max(1, i + 12 + [1, -1, 10, -10, 5, -5, 2, 40, 50][azar(9)])), () => true) })),
      g(900, i => ({ q: `¿Qué número es ${ROM(i + 12)}?`, r: cerca(i + 12, 12) })), g(1000, i => { const [a, b] = par(i, 40), x = a * 5 + 480, m = b * 7 + 25; return { q: `Una película empieza a las ${hora(x)} y dura ${m} minutos. ¿A qué hora acaba?`, r: distintas(hora(x + m), () => hora(x + m + uno([-20, -10, -5, 5, 10, 20, 60, -60])), () => true) }; }),
      g(1500, i => { const [a, b] = par(i, 50); return { q: `¿Cuánto es ${a * 3 + 101} + ${b * 7 + 58}?`, r: cerca(a * 3 + b * 7 + 159, 20) }; }), g(900, i => { const [a, b] = par(i, 30); return { q: `Compras algo de ${a + 3},${b % 2 ? '50' : '00'} € y pagas con ${b < 15 ? 50 : 100} €, pero das antes ${Math.floor(b / 2) % 8} € de propina. ¿Cuánto te queda?`, r: (() => { const t = (b < 15 ? 50 : 100) * 2 - (a + 3) * 2 - b % 2 - 2 * (Math.floor(b / 2) % 8), e = x => String(x / 2).replace('.5', ',50') + ' €'; return distintas(e(t), () => e(Math.max(0, t + azar(21) - 10)), () => true); })() }; }),
      g(330, i => { const [m, k] = par(i, 12); return { q: `¿Qué mes es ${k + 2} ${'meses'} después de ${MES[m]}?`, r: distintas(MES[(m + k + 2) % 12], () => uno(MES), () => true) }; }), g(480, i => { const [a, s] = par(i, 40); return { q: `¿Qué número falta? ${a + 2}, ${a + 2 + s + 3}, __, ${a + 2 + 3 * (s + 3)}, ${a + 2 + 4 * (s + 3)}`, r: cerca(a + 2 + 2 * (s + 3), 9) }; })],
    [g(8100, i => { const [a, b] = par(i, 90); return { q: `¿Cuánto es ${a + 11} × ${b + 11}?`, r: (n => distintas(String(n), () => String(n + uno([-100, -90, -30, -20, -10, 10, 20, 30, 90, 100, 200])), x => +x > 0))((a + 11) * (b + 11)) }; }), g(1500, i => { const [a, b] = par(i, 50); return { q: `Si 3 entradas cuestan ${3 * (a + 4)} €, ¿cuánto cuestan ${b + 4}?`, r: distintas(`${(a + 4) * (b + 4)} €`, () => `${Math.max(1, (a + 4) * (b + 4) + (azar(2) ? 1 : -1) * (a + 4) * (1 + azar(3)) + azar(2))} €`, () => true) }; }),
      g(90, i => ({ q: `¿Cuánto es ${i + 11} al cuadrado?`, r: cerca((i + 11) ** 2, 90) })), g(3000, i => { const [a, b] = par(i, 60); return { q: `Un tren va a ${a * 2 + 62} km/h. ¿Cuántos kilómetros hace en ${Math.floor(b / 2) + 1} horas${b % 2 ? ' y media' : ''}?`, r: cerca((a * 2 + 62) * (Math.floor(b / 2) + 1) + (b % 2 ? a + 31 : 0), 60) }; }),
      g(400, i => ({ q: `¿Cuántos divisores tiene el ${i + 10}?`, r: cerca(div(i + 10), 5) })), g(3000, i => { const [a, b] = par(i, 60); return { q: `¿Qué resto deja ${a * 17 + b * 3 + 103} al dividirlo entre ${b % 9 + 4}?`, r: cerca((a * 17 + b * 3 + 103) % (b % 9 + 4), 5) }; }),
      g(4900, i => { const [x, j] = par(i, 70), a = j % 7 + 2, b = Math.floor(j / 7) * 3 + 4; return { q: `Pienso un número, lo multiplico por ${a} y le sumo ${b}. Me da ${a * (x + 3) + b}. ¿Qué número era?`, r: cerca(x + 3, 9) }; }), g(900, i => { const [a, b] = par(i, 30); return { q: `¿Qué número sigue? ${[0, 1, 2, 3, 4].map(k => a + 1 + (b + 1) * k * (k + 1) / 2).join(', ')}…`, r: cerca(a + 1 + (b + 1) * 15, 20) }; })],
  ];
})();
const CUENTAS = GEN.map(l => l.reduce((s, x) => s + x.n, 0));
function cuenta(nivel, i) { for (const x of GEN[nivel]) { if (i < x.n) return x.f(i); i -= x.n; } return null; }
