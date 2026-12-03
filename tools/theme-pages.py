#!/usr/bin/env python3
"""Génère une page d'installation par thème (noel.html, rouge.html…) à partir d'index.html.

L'iPhone retient l'icône et l'écran de démarrage écrits dans la page au moment de
l'ajout à l'écran d'accueil, puis relance l'app sur la page de démarrage du manifeste :
chaque thème a donc sa page et son manifeste, avec les bonnes images écrites en dur.
À relancer après chaque modification d'index.html :  python3 tools/theme-pages.py
"""
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
THEMES = ['vert', 'rouge', 'glace', 'or', 'violet', 'noel', 'kawaii']
html = (ROOT / 'index.html').read_text()
manifest = json.loads((ROOT / 'manifest.webmanifest').read_text())
for t in THEMES:
    sfx = '' if t == 'vert' else f'-{t}'   # le vert utilise les images d'origine
    h = re.sub(r'icons/splash-(\d+x\d+)\.png', rf'icons/splash-\1{sfx}.png', html)
    h = h.replace('href="icons/apple-touch-icon.png"', f'href="icons/apple-touch-icon{sfx}.png"')
    h = h.replace('href="manifest.webmanifest"', f'href="manifest-{t}.webmanifest"')
    if t in ('noel', 'kawaii'):
        h = h.replace('src="icons/icon-192.png" alt="" class="top-logo"', f'src="icons/icon-192-{t}.png" alt="" class="top-logo"')
    h = h.replace('<html lang="fr">', f'<html lang="fr" data-theme="{t}">', 1)
    h = h.replace('  <script src="js/core.js"></script>', f'  <script>window.FORCE_THEME = \'{t}\';</script>\n  <script src="js/core.js"></script>', 1)
    assert f'splash-1179x2556{sfx}.png' in h and 'FORCE_THEME' in h, t
    (ROOT / f'{t}.html').write_text(h)
    m = dict(manifest, start_url=f'./{t}.html', id=f'./{t}.html',
             icons=[dict(i, src=i['src'].replace('.png', f'{sfx}.png')) for i in manifest['icons']])
    (ROOT / f'manifest-{t}.webmanifest').write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n')
print('pages générées :', ', '.join(f'{t}.html' for t in THEMES))
