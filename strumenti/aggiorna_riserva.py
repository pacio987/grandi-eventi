#!/usr/bin/env python3
"""Aggiorna le copie di riserva dei siti (usate quando l'archivio non risponde).

Uso:  python3 aggiorna_riserva.py CARTELLA_DEI_REPOSITORY [--prova CARTELLA_JSON]

CARTELLA_DEI_REPOSITORY contiene i cloni di club-azzurro-risultati, giovanile-paralimpico,
grandi-eventi e record-italiani-fispes. Ogni file viene sostituito solo se la risposta
dell'archivio è un JSON valido con tutti i campi attesi; altrimenti resta la copia vecchia.
Con --prova i dati si leggono da file locali (nome = parametri con & e = sostituiti da _).
"""
import json, os, re, sys, urllib.request

URL = 'https://script.google.com/macros/s/AKfycbxVwnzo-EBqHz3-ewydbLcv3H0gSx8UgqMK9Ora1BZufA3v58sn9DY_5AN5Lv0di-BZ8Q/exec?'
BASE = ['vista', 'generato', 'colonneRisultati', 'atleti', 'manifestazioni', 'risultati', 'impostazioni']
# (parametri, campi obbligatori, file di destinazione)
LAVORI = [
    ('p=dati&vista=clubazzurro', BASE + ['clubAzzurro'], ['club-azzurro-risultati/dati-riserva.json']),
    ('p=dati&vista=emergenti', BASE + ['clubAzzurro', 'eventi', 'mes', 'monitorati'], ['club-azzurro-risultati/radar-riserva.json']),
    ('p=dati&vista=tutto', BASE + ['clubAzzurro', 'monitoraggio', 'eventi', 'mes'], ['club-azzurro-risultati/record-gare-riserva.json']),
    ('p=dati&vista=giovanile', BASE + ['radar', 'minimi'], ['giovanile-paralimpico/dati-riserva.json', 'giovanile-paralimpico/radar-riserva.json']),
    ('p=test', ['generato', 'colonne', 'atleti', 'test', 'risultati'], ['giovanile-paralimpico/test-riserva.json']),
    ('p=dati&vista=monitoraggio', BASE + ['monitoraggio', 'eventi', 'mes'], ['grandi-eventi/tashkent27/dati-riserva.json', 'grandi-eventi/la28/dati-riserva.json']),
    ('p=record', ['aggiornato', 'record'], ['record-italiani-fispes/data.js']),
]

def scarica(param, prova):
    if prova:
        with open(os.path.join(prova, param.replace('&', '_').replace('=', '_') + '.json'), encoding='utf-8') as f:
            return json.load(f)
    req = urllib.request.Request(URL + param, headers={'User-Agent': 'aggiorna-riserva'})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read().decode('utf-8'))

def data_js(d):
    """Stessa trasformazione di daArchivio() in record-italiani-fispes/app.js."""
    ordine = ['CORSE', 'CONCORSI', 'CORSE_Indoor', 'CONCORSI_Indoor']
    def riga(r):
        try: return float(r.get('riga') or 1e6)
        except ValueError: return 1e6
    lista = sorted(d['record'], key=lambda r: (ordine.index(r['foglio']) if r['foglio'] in ordine else -1, riga(r)))
    out = []
    for i, r in enumerate(lista):
        conc = r['foglio'].startswith('CONCORSI')
        prest = r.get('prest') or ''
        if conc and re.match(r'^\d+\.\d+$', prest): prest = prest.replace('.', ',')
        w = r.get('w') or ''
        out.append({'tipo': 'CONCORSI' if conc else 'CORSE', 'ambiente': 'indoor' if 'Indoor' in r['foglio'] else 'outdoor',
                    'sezione': 'attivo', 'sex': r.get('sesso'), 'cat': r.get('cat'), 'gara': r.get('gara'), 'atleta': r.get('atleta'),
                    'prest': prest, 'wind': ((w + ' (MP)') if w else 'MP') if r.get('mp') else w,
                    'data': r.get('data'), 'luogo': r.get('luogo'), 'societa': r.get('societa'), 'idx': i})
    if len(out) < 100: raise ValueError('troppo pochi record (%d)' % len(out))
    return 'const RECORDS = ' + json.dumps(out, ensure_ascii=False) + ';\nconst UPDATED = ' + json.dumps(d.get('aggiornato') or {}, ensure_ascii=False) + ';\n'

def main():
    radice = sys.argv[1]
    prova = sys.argv[sys.argv.index('--prova') + 1] if '--prova' in sys.argv else None
    errori = 0
    for param, campi, destinazioni in LAVORI:
        try:
            d = scarica(param, prova)
            manca = [c for c in campi if c not in d]
            if manca: raise ValueError('mancano i campi ' + ', '.join(manca))
            if 'risultati' in campi and len(d['risultati']) < 100: raise ValueError('troppo pochi risultati')
            testo = data_js(d) if destinazioni[0].endswith('.js') else json.dumps(d, ensure_ascii=False, separators=(',', ':'))
        except Exception as e:
            errori += 1
            print('NON AGGIORNATO', param, '->', ', '.join(destinazioni), ':', e)
            continue
        for dest in destinazioni:
            with open(os.path.join(radice, dest), 'w', encoding='utf-8') as f: f.write(testo)
        print('aggiornato', param, '->', ', '.join(destinazioni), '(generato', d.get('generato') or d.get('aggiornato'), ')')
    sys.exit(1 if errori else 0)

if __name__ == '__main__':
    main()
