#!/usr/bin/env python3
"""Baja de Wikidata (query.wikidata.org, licencia CC0) los datos del Trivial. Uso: baja.py CARPETA. Lo ya bajado no se repite."""
import json, os, subprocess, sys, time
aqui, dest = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]; os.makedirs(dest, exist_ok=True)
for nombre, q in json.load(open(aqui + '/consultas.json', encoding='utf8')).items():
    f = f'{dest}/{nombre}.tsv'
    if os.path.exists(f): continue
    r = subprocess.run(['curl', '-s', '-m', '75', '-A', 'JuegosFamiliaTrivial/1.0', '-H', 'Accept: text/tab-separated-values', '-w', '\n%{http_code}', '--data-urlencode', 'query=' + q, 'https://query.wikidata.org/sparql'], capture_output=True, text=True).stdout
    cuerpo, _, cod = r.rpartition('\n'); l = cuerpo.split('\n')[1:]
    if cod != '200' or any('Exception' in x for x in l[-60:]): print('falla', nombre, cod, '- vuelve a lanzarlo luego')
    else: open(f, 'w', encoding='utf8').write('\n'.join(l)); print(nombre, len(l))
    time.sleep(1)
