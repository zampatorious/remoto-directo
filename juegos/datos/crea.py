#!/usr/bin/env python3
"""Crea app/trivia/*.js a partir de las respuestas de Wikidata (licencia CC0) guardadas en una carpeta de .tsv.
Uso: crea.py CARPETA_TSV. Las baja baja.py."""
import sys, re, glob, os, json, unicodedata, collections
WD = sys.argv[1]; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../app/trivia'); META = 31500
norm = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum())
LAT = re.compile(r"^[\w\s'’.,:;!?¡¿()\-–&/·°+*#%«»\"ºª₀-₉⁰-⁹₊⁺⁻¹²³]+$")
def celda(c):
    c = c.strip(); m = re.match(r'^"(.*)"(@[\w-]+|\^\^.*)?$', c)
    if m: c = m.group(1).replace('\\"', '"').replace('\\\\', '\\')
    return re.sub(r'\s+', ' ', c).strip()
def lee(*pref):
    for p in pref:
        for f in sorted(glob.glob(f'{WD}/{p}.*.tsv') + glob.glob(f'{WD}/{p}.tsv')):
            for l in open(f, encoding='utf8'):
                c = l.rstrip('\n').split('\t')
                if len(c) >= 4: yield [celda(x) for x in c]
FEAS = re.compile(r'\b(sex\w*|porn\w*|er[oó]tic\w*|put[ao]s?|coño|polla|follar\w*|fuck\w*|bitch\w*|mierda|shit|violaci[oó]n\w*|rape\w*|orgasm\w*|orgía\w*|nympho\w*|ninf[oó]man\w*|hentai|milf|whore\w*|slut\w*|prostitu\w*|lolita|masturb\w*|vagina\w*|pene|penis|anal|nude|desnud\w*|naked|suicid\w*)\b', re.I)
def vale(s, n=58):
    if not (1 < len(s) <= n) or re.match(r'^Q\d+$', s) or not LAT.match(s) or '\\' in s or FEAS.search(s): return False
    return all(ord(c) < 0x250 or not c.isalpha() for c in s)
PAIS = {'República Popular China': 'China', 'China continental': 'China', 'Reino de los Países Bajos': 'Países Bajos', 'Reino de Dinamarca': 'Dinamarca', 'República de China': 'Taiwán', 'Suazilandia': 'Esuatini', 'Congo': 'República del Congo', 'República de Irlanda': 'Irlanda', 'República Checa': 'Chequia', 'Estado de Palestina': 'Palestina'}
ANTIGUOS = {'Unión Kangar', 'Imperio ruso', 'Reino de Gran Bretaña', 'Reino de Rumania', 'República Nova', 'República de las Dos Naciones', 'Estado Novo'}
ACTUAL = set()
def filas(datos, col=(0, 1, 2), val=None, sub=None, pais=False, maxv=6):
    """Junta por sujeto: todas las respuestas válidas, la primera es la del elemento más conocido."""
    d = {}
    for c in datos:
        s, v, n = c[col[0]], c[col[1]], c[col[2]]
        try: n = int(n)
        except ValueError: continue
        if sub: s = sub(s)
        if pais: v = PAIS.get(v, v)
        if val: v = val(v)
        if not s or v is None or not vale(s) or not vale(str(v)): continue
        v = str(v); e = d.setdefault(s, [0, collections.OrderedDict()]); e[0] = max(e[0], n)
        e[1][v] = max(e[1].get(v, 0), n)
    if pais:
        for s in list(d):
            d[s][1] = collections.OrderedDict((v, n) for v, n in d[s][1].items() if v in ACTUAL)
            if not d[s][1]: del d[s]
    r = []
    for s, (n, vs) in d.items():
        if s in ANTIGUOS: continue
        if len(vs) > maxv: continue
        vs = [v for v, _ in sorted(vs.items(), key=lambda x: -x[1])]
        # fuera las que se contestan solas: la respuesta está en la pregunta
        if any(len(norm(v)) > 3 and (norm(v) in norm(s) or norm(s) in norm(v)) for v in vs): continue
        r.append((n, s, vs))
    return sorted(r, key=lambda x: (-x[0], x[1]))
def bloque(fs, d, r, tope=None, num=None, hasta=2026, **_):
    """d: pregunta directa; r: al revés. Una respuesta que sale poquísimo no sirve de trampa ni de pregunta al revés."""
    c = collections.Counter(v for _, _, vs in fs for v in vs)
    if len(c) < 4 or len(fs) < 8: return None
    fs = fs[:tope] if tope else fs
    vals, idx, lin, n = [], {}, [], 0
    for pop, s, vs in fs:
        k = (1 if d else 0) | (2 if r and len(vs) <= 3 and c[vs[0]] < len(fs) * .6 else 0)
        if not k: continue
        for v in vs:
            if v not in idx: idx[v] = len(vals); vals.append(v)
        lin.append(f"{s}\t{','.join(str(idx[v]) for v in vs)}\t{k}\t{pop}"); n += bin(k).count('1')
    b = {'d': d, 'r': r, 'v': vals, 't': '\n'.join(lin)}
    if num: b['num'] = num; b['tope'] = hasta
    return b, n
NUM = {c: i for i, c in enumerate(['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX'])}
ROM = {i: c for c, i in NUM.items()}
entero = lambda v: str(int(v)) if re.match(r'^\d{1,4}$', v) and int(v) > 0 else None
siglo = lambda v: f'siglo {ROM[(int(v) - 1) // 100 + 1]}' if re.match(r'^\d{3,4}$', v) and int(v) <= 1900 else None
baja = lambda s: s[:1].upper() + s[1:]
if __name__ == '__main__':
    for c in lee('capital', 'continente'): ACTUAL.add(PAIS.get(c[0], c[0]))
    ACTUAL.difference_update(ANTIGUOS)
    from temas import TEMAS
    os.makedirs(SAL, exist_ok=True); ind = []; mal = []
    for id_, nombre, defs in TEMAS(globals()):
        bs, n = [], 35744 if id_ == 'mates' else 0
        for x in defs:
            if x is None: continue
            b, k = x; bs.append(b); n += k
            print(f'   {id_:9} {k:6}  {b["d"] or b["r"]}')
        if bs and n > META * 1.06: # sobra: se quitan las menos conocidas de los bloques más largos
            tam = lambda b: sum(bin(int(l.split("\t")[2])).count("1") for l in b['t'].split('\n'))
            t = [tam(b) for b in bs]; lo, hi = 0, max(t)
            while lo < hi:
                m = (lo + hi + 1) // 2
                if sum(min(x, m) for x in t) <= META: lo = m
                else: hi = m - 1
            n = 0
            for b, x in zip(bs, t):
                if x > lo:
                    ls, q, k = b['t'].split('\n'), 0, 0
                    while q < lo: q += bin(int(ls[k].split('\t')[2])).count('1'); k += 1
                    b['t'] = '\n'.join(ls[:max(8, k)])
                n += tam(b)
                us = sorted({int(i) for l in b['t'].split('\n') for i in l.split('\t')[1].split(',')}); nu = {o: i for i, o in enumerate(us)}; b['v'] = [b['v'][o] for o in us]
                b['t'] = '\n'.join('\t'.join([a, ','.join(str(nu[int(i)]) for i in v.split(',')), k, z]) for a, v, k, z in (l.split('\t') for l in b['t'].split('\n')))
        # nivel: 0 fácil (lo más conocido del tema), 1 normal, 2 difícil
        pops = sorted((int(l.split('\t')[3]) for b in bs for l in b['t'].split('\n')), reverse=True)
        if pops:
            c1, c2 = pops[int(len(pops) * .04)], pops[int(len(pops) * .3)]
            for b in bs: b['t'] = '\n'.join('\t'.join(l.split('\t')[:2] + [str(int(l.split('\t')[2]) + 4 * (0 if int(l.split('\t')[3]) >= c1 else 1 if int(l.split('\t')[3]) >= c2 else 2))]) for l in b['t'].split('\n'))
        if bs: open(f'{SAL}/{id_}.js', 'w', encoding='utf8').write(f"triviaEntra('{id_}', {json.dumps(bs, ensure_ascii=False, separators=(',', ':'))});\n")
        ind.append({'id': id_, 'c': nombre, 'n': n}); print(f'== {nombre}: {n}{"" if n >= 30000 or id_ == "mates" else "   <<< FALTAN"}')
    open(f'{SAL}/indice.js', 'w', encoding='utf8').write("/* Creado por datos/crea.py */\nconst TRIVIA_INDICE = " + json.dumps(ind, ensure_ascii=False) + ";\n")
