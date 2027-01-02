// Comprueba las reglas de los juegos de tablero y cartas sin pantalla. Uso: node juegos/test/reglas.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const app = f => fs.readFileSync(path.join(__dirname, '../app', f), 'utf8');
const { Ajedrez: A, Parchis: P, Brisca: B, Solitario: S, Magnate: M, baraja } = new Function('window', 'localStorage', 'document', ['motor.js', 'enlace.js', 'trivial.js', 'juegos.js', 'ajedrez.js', 'parchis.js', 'magnate.js', 'cartas.js'].map((f, i) => i === 2 ? app('data.js') + app('mas.js') + app('trivia/indice.js') + app(f) : app(f)).join('\n') + '\nreturn {Ajedrez,Parchis,Brisca,Solitario,Magnate,baraja};')({}, { getItem: () => null }, {});
const perft = (e, n) => { const l = A.legales(e); return n === 1 ? l.length : l.reduce((s, m) => s + perft(A.mueve(e, m), n - 1), 0); };
for (const [f, n, t] of [['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 4, 197281], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 3, 97862], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', 3, 9467], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', 3, 62379]]) assert.equal(perft(A.lee(f), n), t, f);
assert.equal(A.final(A.lee('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq -')), 'mate');
assert.equal(A.final(A.lee('7k/5Q2/6K1/8/8/8/8/8 b - -')), 'rey ahogado'); assert.equal(A.final(A.lee('7k/8/6K1/8/8/8/8/5N2 b - -')), 'material insuficiente');
let e = A.inicio(); for (const [d, a] of [[62, 45], [6, 21], [45, 62], [21, 6], [62, 45], [6, 21], [45, 62], [21, 6]]) e = A.juega(e, A.legales(e).find(m => m.d === d && m.a === a));
assert.equal(A.final(e), 'triple repetición');

assert.equal(new Set(P.XY.slice(1).map(String)).size, 68);
for (let i = 1; i < 68; i++) { const [a, b] = [P.XY[i], P.XY[i + 1]]; assert(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) === 1, 'casilla ' + i); }
let p = P.nueva(4, 4); assert.deepEqual(P.movs(p, 0, 6), []); assert.deepEqual(P.movs(p, 0, 5), [0]); P.mueve(p, 0, 0, 5); P.mueve(p, 0, 1, 5);
assert.deepEqual(P.movs(p, 0, 5), [0, 1]);               // con dos en la salida no sale otra
p.f[1][0] = 50; assert.equal(P.abs(p, 1, 50), 4); assert.deepEqual(P.movs(p, 1, 3), []); // barrera en la 5
p.f[0] = [3, -1, -1, -1]; p.f[1][0] = 51; assert.equal(P.mueve(p, 1, 0, 3).premio, 20); assert.equal(p.f[0][0], -1); // come en la 8
p.f[0] = [7, -1, -1, -1]; p.f[1][0] = 55; assert.equal(P.mueve(p, 1, 0, 3).premio, 0);   // la 12 es segura
p.f[0] = [70, 69, 60, -1]; assert.deepEqual(P.movs(p, 0, 2), [1, 2]); assert.equal(P.mueve(p, 0, 0, 1).premio, 10);
p = P.nueva(2, 4); p.f[0] = [10, 10, 20, 30]; assert.deepEqual(P.movs(p, 0, 7), [0, 1]); // con 6 hay que abrir la barrera
p = P.nueva(2, 4); p.f[0] = [0, -1, -1, -1]; p.f[1][0] = 34; assert.equal(P.abs(p, 1, 34), 5); assert.equal(P.mueve(p, 0, 1, 5).premio, 20); // al salir come la rival

const c = (p, n) => ({ c: { p, n } });
assert.equal(B.gana([c(0, 12), c(0, 3), c(0, 1)], 1), 2); assert.equal(B.gana([c(0, 1), c(1, 2), c(0, 3)], 1), 1); assert.equal(B.gana([c(0, 2), c(2, 1)], 1), 0); assert.equal(B.gana([c(1, 7), c(1, 10)], 1), 1);
for (const n of [2, 3, 4]) { const r = B.reparte(n), t = r.m.concat(...r.manos); assert.equal(t.length, n === 3 ? 39 : 40); assert.equal(B.pts(t), 120); assert.equal(r.m.length % n, 0); assert.equal(r.m[r.m.length - 1], r.tri); }

for (let k = 0; k < 200; k++) { // partidas al azar: nunca se pierden ni se repiten cartas
  const s = S.nueva(); for (let i = 0; i < 300 && !S.resuelto(s); i++) {
    const os = ['d']; s.t.forEach((col, a) => col.forEach((x, b) => x.v && os.push(`t:${a}:${b}`))); const ms = os.flatMap(o => S.destinos(s, o).map(d => [o, d]));
    if (ms.length && Math.random() < .7) S.mueve(s, ...ms[Math.floor(Math.random() * ms.length)]); else if (s.m.length + s.d.length) S.roba(s, 1 + 2 * (k % 2));
    const t = s.m.concat(s.d, s.f.flatMap((n, q) => Array.from({ length: n }, (_, v) => q * 13 + v)), s.t.flatMap(col => col.map(x => x.c))); assert.equal(t.length, 52); assert.equal(new Set(t).size, 52);
  }
}
assert.equal(M.T.length, 40); const m = M.nueva(2); m.due[1] = 0; assert.equal(M.alquiler(m, 1, 7), 3); assert(!M.puedeObra(m, 1)); m.due[3] = 0; assert.equal(M.alquiler(m, 1, 7), 6); assert(M.puedeObra(m, 1));
m.casas[1] = 1; assert(!M.puedeObra(m, 1)); assert(M.puedeObra(m, 3)); assert.equal(M.alquiler(m, 1, 7), 15); assert(!M.puedeHip(m, 3)); m.due[5] = m.due[15] = 1; assert.equal(M.alquiler(m, 5, 7), 50); m.due[12] = 1; assert.equal(M.alquiler(m, 12, 7), 28); m.hip[5] = true; assert.equal(M.alquiler(m, 5, 7), 0);
console.log('REGLAS OK');
