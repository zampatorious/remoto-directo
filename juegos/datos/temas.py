"""Qué preguntas salen de cada consulta."""
import re
# Familias que no se pisan: cada cosa cae en la primera que encaje y las trampas salen de las otras.
FAM = [(r'aceite', 'un aceite'), (r'cerveza', 'una cerveza'), (r'cóctel|combinado', 'un cóctel'), (r'whisk', 'un whisky'), (r'vino|espumoso|denominación de origen.*vin', 'un vino'), (r'licor|bebida destilada|aguardiente|vodka|ginebra|^ron$|tequila|brandy', 'un licor o destilado'), (r'gaseosa|refresco|bebida energ|bebida no alco|zumo|jugo|agua mineral', 'un refresco o zumo'), (r'^té|\bté\b|infusi', 'un té o infusión'), (r'queso', 'un queso'), (r'sopa|caldo', 'una sopa'), (r'estofado|guiso|potaje|cocido|^curry', 'un guiso'), (r'salsa|condimento|especia|aderezo', 'una salsa o condimento'), (r'sándwich|bocadillo|hamburguesa', 'un bocadillo'), (r'ensalada', 'una ensalada'), (r'^pasta|fideo|plato de pasta', 'un plato de pasta'), (r'arroz', 'un plato de arroz'), (r'salchich|embutido|jamón|fiambre|producto cárnico', 'un embutido o carne curada'), (r'pescado|marisco', 'un plato de pescado o marisco'), (r'pan$|pan |panqueque|tortita', 'un pan o tortita'), (r'helado', 'un helado'), (r'dulce|postre|pastel|repostería|galleta|tarta|bizcocho|confite|caramelo|golosina|chocolate|bollería|mochi', 'un dulce o postre'), (r'manzana', 'una manzana'), (r'oliva|aceituna', 'una aceituna'), (r'\bpera\b|naranja|uva|ciruela|cereza|fruta|melocot|mango|cítrico|fresa', 'una fruta'), (r'plato de (papa|patata)', 'un plato de patata'), (r'plato de (cerdo|pollo|carne|cordero|res|vaca|ternera|aves)', 'un plato de carne')]
def familia(v):
    for r, f in FAM:
        if re.search(r, v, re.I): return f
PISTA = {'un vino': r'vin[oi]|DOC|DOP|IGP|wein|wine|AOC|IGT', 'una cerveza': r'cerve|beer|bier|brau|ale\b', 'un queso': r'ques|chees|formag|from[ae]g|käse|kaas', 'un cóctel': r'c[oó]ctel|cocktail', 'un whisky': r'whisk'}
GENERAL = re.compile(r'^(gastronomía|cocina|cultura|historia|anexo|lista)\b', re.I)
def chivata(s, f):
    'La familia ya se lee en el nombre.'
    raices = [w[:5] for w in re.findall(r'\w{4,}', f)]
    return GENERAL.match(s) or any(r.lower() in s.lower() for r in raices) or (f in PISTA and re.search(PISTA[f], s, re.I))
def TEMAS(g):
    lee, filas, bloque, entero, siglo, baja = (g[k] for k in ('lee', 'filas', 'bloque', 'entero', 'siglo', 'baja'))
    def p(pref, d, r, sub=None, **k): return bloque(filas(lee(*pref.split()), pais=True, sub=sub), d, r, **k)
    def q(pref, d, r, val=None, sub=None, maxv=6, **k): return bloque(filas(lee(*pref.split()), val=val, sub=sub, maxv=maxv), d, r, **k)
    def a(pref, d, r, num=12, hasta=2026, **k): return bloque(filas(lee(*pref.split()), val=entero, maxv=3), d, r, num=num, hasta=hasta, **k)
    DEP = {'futbol': 'futbolistas', 'baloncesto': 'jugadores de baloncesto', 'tenis': 'tenistas', 'ciclismo': 'ciclistas', 'f1': 'pilotos', 'natacion': 'nadadores', 'atletismo': 'atletas', 'boxeo': 'boxeadores', 'gimnasia': 'gimnastas', 'judo': 'yudocas', 'balonmano': 'jugadores de balonmano', 'voleibol': 'jugadores de voleibol', 'hockey': 'jugadores de hockey', 'esqui': 'esquiadores', 'golf': 'golfistas', 'ajedrez': 'ajedrecistas', 'rugby': 'jugadores de rugby', 'beisbol': 'jugadores de béisbol', 'patinaje': 'patinadores', 'lucha': 'luchadores', 'halterofilia': 'levantadores de pesas', 'esgrima': 'esgrimistas', 'biatlon': 'biatletas'}
    CIE = {'fisico': 'físicos', 'quimico': 'químicos', 'matematico': 'matemáticos', 'astronomo': 'astrónomos', 'biologo': 'biólogos', 'botanico': 'botánicos', 'zoologo': 'zoólogos', 'geologo': 'geólogos', 'medico': 'médicos', 'inventor': 'inventores', 'informatico': 'informáticos', 'ingeniero': 'ingenieros', 'paleontologo': 'paleontólogos', 'astronauta': 'astronautas', 'economista': 'economistas', 'psicologo': 'psicólogos'}
    NOM = {'futbol': 'Fútbol', 'f1': 'Automovilismo', 'natacion': 'Natación', 'hockey': 'Hockey', 'esqui': 'Esquí', 'beisbol': 'Béisbol', 'biatlon': 'Biatlón', 'fisico': 'Física', 'quimico': 'Química', 'matematico': 'Matemáticas', 'astronomo': 'Astronomía', 'biologo': 'Biología', 'botanico': 'Botánica', 'zoologo': 'Zoología', 'geologo': 'Geología', 'medico': 'Medicina', 'inventor': 'Inventos', 'informatico': 'Informática', 'ingeniero': 'Ingeniería', 'paleontologo': 'Paleontología', 'astronauta': 'Astronautas', 'economista': 'Economía', 'psicologo': 'Psicología'}
    NOM = {**{k: k.capitalize() for k in DEP}, **NOM}
    GEO = {'rio': ('río', 'estos ríos pasa por'), 'monte': ('montaña', 'estas montañas está en'), 'lago': ('lago', 'estos lagos está en'), 'isla': ('isla', 'estas islas es de'), 'parque': ('parque nacional', 'estos parques nacionales está en'), 'castillo': ('castillo', 'estos castillos está en'), 'aerop': ('aeropuerto', 'estos aeropuertos está en'), 'volcan': ('volcán', 'estos volcanes está en'), 'puente': ('puente', 'estos puentes está en'), 'museo': ('museo', 'estos museos está en'), 'universidad': ('universidad', 'estas universidades está en'), 'playa': ('playa', 'estas playas está en'), 'cabo': ('cabo', 'estos cabos está en'), 'catedral': ('catedral', 'estas catedrales está en'), 'rascac': ('rascacielos', 'estos rascacielos está en')}
    EST = {'preocupación menor': 'preocupación menor', 'casi amenazad': 'casi amenazado', 'vulnerable': 'vulnerable', 'peligro crítico': 'en peligro crítico', 'en peligro': 'en peligro', 'extint': 'extinto'}
    estado = lambda v: next((b for a_, b in EST.items() if a_ in v.lower()), None)
    def animales():
        'Como mucho dos nombres corrientes por especie.'
        cl, es, visto = [], [], {}
        for k, n in {'ave': 'un ave', 'mamifero': 'un mamífero', 'reptil': 'un reptil', 'anfibio': 'un anfibio', 'pez': 'un pez', 'pezc': 'un pez', 'insecto': 'un insecto', 'aracnido': 'un arácnido', 'crustaceo': 'un crustáceo', 'molusco': 'un molusco'}.items():
            for w, f, pop, x in lee('ani_' + k):
                if visto.setdefault(x, set()) and len(visto[x]) >= 2 and g['norm'](w) not in visto[x]: continue
                if len(w) < 3 or re.search(r'\d|/|;|,|\(', w): continue
                ya = g['norm'](w) in visto[x]; visto[x].add(g['norm'](w))
                if not ya: cl.append((baja(w.lower() if w.isupper() or w.istitle() else w), n, pop))
                if f and estado(f): es.append((baja(w.lower() if w.isupper() or w.istitle() else w), estado(f), pop))
        es.sort(key=lambda x: -int(x[2] or 0)); return cl, es[:2500], visto
    CL, ES, VIS = animales()
    def f(datos, d, r, **k): return bloque(filas(datos, **k), d, r)
    PAISGAS = lambda v: re.sub(r'^(gastronomía|cocina) (de la|de las|de los|del|de) ', '', v) if re.match(r'^(gastronomía|cocina) de', v) else None
    return [
        ('ciencia', 'Ciencia', [
            q('elemento', '¿Cuál es el símbolo químico del elemento «%»?', '¿Qué elemento químico tiene el símbolo %?', sub=baja),
            q('nobel', '¿Qué premio recibió %?', '¿Quién de estas personas recibió el %?', maxv=2),
            q('formula formula2 mineral', '¿Cuál es la fórmula química de «%»?', '¿Qué sustancia tiene la fórmula %?', sub=baja),
            q('estrella', '¿En qué constelación está «%»?', '¿Cuál de estos astros está en la constelación de %?'),
            q('descub', '¿Quién descubrió o inventó «%»?', '¿Qué descubrió o inventó %?', sub=baja),
            q('enferm', '¿Qué especialidad médica trata «%»?', '¿Cuál de estas enfermedades trata la %?', sub=baja),
        ] + [p('cie_' + k, f'{NOM[k]} · ¿De qué país es %?', f'¿Quién de estos {v} es de %?') for k, v in CIE.items()]),
        ('geografia', 'Geografía', [
            q('capital', '¿Cuál es la capital de %?', '¿De qué país es capital %?', maxv=2),
            q('continente', '¿En qué continente está %?', '¿Cuál de estos países está en %?', maxv=2),
            q('moneda', '¿Qué moneda se usa en %?', '¿En cuál de estos países se usa esta moneda: %?', maxv=3),
            q('idioma', '¿Qué idioma es oficial en %?', '¿En cuál de estos países es oficial el idioma %?', maxv=3),
            q('muni_es', '¿En qué provincia está %?', '¿Cuál de estos municipios está en la %?', maxv=1),
            p('ciudad ciudad2', '¿En qué país está la ciudad de %?', '¿Cuál de estas ciudades está en este país: %?'),
        ] + [p('geo_' + k, f'¿En qué país está «%»? ({v[0]})', f'¿Cuál de {v[1]} este país: %?') for k, v in GEO.items()]),
        ('historia', 'Historia', [
            q('siglo nacido2', '¿En qué siglo nació %?', '¿Quién de estas personas nació en el %?', val=siglo, maxv=1),
            a('batalla', '¿En qué año fue «%»?', '¿Cuál de estas batallas fue en el año %?'),
            q('batalla_g', '¿De qué guerra o campaña forma parte «%»?', '¿Cuál de estas batallas es de esta guerra o campaña: %?', maxv=3),
            a('guerra', '¿En qué año empezó «%»?', '¿Cuál de estos conflictos empezó en el año %?'),
            q('monarca', '¿En qué siglo nació este monarca: %?', None, val=siglo, maxv=1),
            p('politico', '¿De qué país es la figura política %?', '¿Cuál de estas figuras políticas es de %?'),
            p('militar', '¿De qué país es el militar %?', '¿Cuál de estos militares es de %?'),
        ]),
        ('arte', 'Arte y cultura', [
            q('cuadro cuadro_b', '¿Quién pintó «%»?', '¿Cuál de estos cuadros es de %?', maxv=3),
            q('libro libro2 libro_*', '¿Quién escribió «%»?', '¿Cuál de estos libros es de %?', maxv=3),
            q('obra_mus', '¿Quién compuso la música de «%»?', '¿Para cuál de estas obras compuso la música %?', maxv=3),
            q('cancion single', '¿De quién es la canción «%»?', '¿Cuál de estas canciones es de %?', maxv=4),
            q('disco', '¿De quién es el disco «%»?', '¿Cuál de estos discos es de %?', maxv=3),
            p('grupo', '¿De qué país es el grupo %?', '¿Cuál de estos grupos es de %?'),
            p('escritor', 'Literatura · ¿De qué país es %?', '¿Quién de estos escritores es de %?'),
        ]),
        ('cine', 'Cine y tele', [
            q('cine_dir', '¿Quién dirigió «%»?', '¿Cuál de estas películas dirigió %?', maxv=3),
            a('cine_ano', '¿De qué año es la película «%»?', '¿Cuál de estas películas es de %?', num=9),
            q('cine_prota cine_prota_b', '¿Quién actúa en «%»?', None, maxv=60),
            p('serie_pais', '¿De qué país es la serie «%»?', '¿Cuál de estas series es de %?'),
            p('actor_pais', 'Cine · ¿De qué país es %?', '¿Cuál de estos intérpretes es de %?'),
        ]),
        ('deportes', 'Deportes', [
            p('dep_' + k, f'{NOM[k]} · ¿De qué país es %?', f'¿Quién de estos {v} es de %?') for k, v in DEP.items()] + [
            q('oly_dep', '¿Qué deporte practica o practicaba %?', '¿Quién se dedicó a este deporte: %?', maxv=2),
            q('dep_futbol_eq', '¿En cuál de estos equipos jugó %?', None, maxv=40),
            p('club', '¿De qué país es este club de fútbol: %?', '¿Cuál de estos clubes de fútbol es de %?'),
            q('equipo_sede', '¿En qué estadio juega este equipo: %?', '¿Qué equipo juega en este estadio: %?', maxv=2),
            p('estadio', '¿En qué país está este estadio: %?', '¿Cuál de estos estadios está en este país: %?')]),
        ('animales', 'Animales', [
            f(CL, '¿Qué tipo de animal es «%»?', '¿Cuál de estos animales es %?', maxv=1),
            f(ES, '¿En qué estado de conservación está «%»?', None, maxv=1),
            bloque(filas([x for x in lee('ani_sci') if x[3] in VIS and ' ' in x[1]], sub=baja, maxv=2), '¿Cuál es el nombre científico de «%»?', '¿Qué animal tiene el nombre científico «%»?', tope=5500),
            p('raza_perro', 'Perros · ¿De qué país es la raza «%»?', '¿Cuál de estas razas de perro es de %?'),
            p('raza_gato', 'Gatos · ¿De qué país es la raza «%»?', '¿Cuál de estas razas de gato es de %?'),
            p('raza_otra', 'Razas de ganado y otras · ¿De qué país es «%»?', '¿Cuál de estas razas es de %?'),
        ]),
        ('comida', 'Comida', [
            f([(re.sub(r' \(.*\)$', '', x[0]), familia(x[1]), x[2]) for x in lee('com_clase', 'com_clase_b') if familia(x[1]) and not chivata(x[0], familia(x[1]))], '¿Qué es «%»?', '¿Cuál de estas cosas es %?', sub=baja, maxv=1),
            p('com_pais com_pais2', '¿De qué país es típico «%»?', '¿Qué es típico de este país: %?', sub=baja),
            p('queso', 'Quesos · ¿De qué país es «%»?', '¿Cuál de estos quesos es de %?', sub=baja),
            p('bebida vino cerveza', 'Bebidas · ¿De qué país es «%»?', '¿Cuál de estas bebidas es de %?', sub=baja),
            q('com_gastro', '¿De dónde es típico «%»?', '¿Qué es típico de este lugar: %?', val=PAISGAS, sub=baja, maxv=4),
            f([x for x in lee('ingred', 'com_ingr2') if not GENERAL.match(x[0]) and not re.search(r'ingrediente|alimento|cereal|producto|especia|amigdalina|^agua$', x[1])], '¿Qué ingrediente lleva «%»?', '¿Cuál de estos platos lleva %?', sub=baja, maxv=14),
            q('coctel', 'Cócteles · ¿Qué lleva «%»?', None, sub=baja, maxv=14),
            p('cocinero', 'Cocina · ¿De qué país es %?', '¿Quién de estos cocineros es de %?'),
            p('restaurante', '¿En qué país está el restaurante «%»?', '¿Cuál de estos restaurantes está en este país: %?'),
            p('cervecera bodega', '¿De qué país es esta bodega o cervecera: %?', '¿Cuál de estas bodegas o cerveceras es de %?'),
            p('marca cadena empresa_com.0', '¿De qué país es la marca «%»?', '¿Cuál de estas marcas es de %?'),
        ]),
        ('mates', 'Mates y lógica', []),
    ]
