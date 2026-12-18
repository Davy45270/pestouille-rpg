"""Reproduit les images du village et synchronise ses collisions."""
import argparse
from bisect import bisect_right
import hashlib
import io
import json
from pathlib import Path
from subprocess import PIPE, run

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
CELL = 16
DELIVERY = Path('public/assets/cartes')
EXPORT = ROOT / 'assets/export'
TABLE = Path('assets/cartes/tuiles-village.json')
TILED = Path('content/tiled/village.json')
SOURCE = Path('content/maps/village_lucioles/overworld.json')
EMPREINTES = Path('tests/fixtures/village-empreintes.json')
DECOR = Path('content/world/mvp-decor.json')
LICENCE = 'CC-BY-SA-4.0'
SAMPLES = {
    'herbe': ('Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png', (1060, 560, 1110, 568)),
    'pave': ('Pestouille_RPG_Maquette_01_Exploration_Combat.png', (838, 725, 870, 748)),
    'terre': ('Pestouille_RPG_Maquette_01_Exploration_Combat.png', (482, 541, 490, 548)),
    'eau': ('Pestouille_RPG_Maquette_01_Exploration_Combat.png', (526, 528, 545, 547)),
    'eau-foret': ('Pestouille_RPG_Elements_03_Monde_Interface.png', (996, 450, 1007, 458)),
    'pont': ('maison_paysan.png', (262, 760, 290, 810)),
    'roche': ('maison_paysan.png', (235, 560, 265, 600)),
}


def lire(path):
    return json.loads((ROOT / path).read_text())


def json_bytes(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode()


def png(image):
    flux = io.BytesIO()
    image.save(flux, format='PNG')
    return flux.getvalue()


def empreinte(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def memes_pixels(a, b):
    with Image.open(io.BytesIO(a)) as x, Image.open(io.BytesIO(b)) as y:
        return x.mode == y.mode and x.size == y.size and x.tobytes() == y.tobytes()


def stabiliser_png(fichiers):
    """Garde les octets d'un PNG déjà livré quand ses pixels sont identiques.

    zlib-ng compresse différemment selon le processeur : mêmes pixels, autres octets. Sans cela, `--check` diverge
    d'une machine à l'autre (poste de travail contre agent de CI).
    """
    for path, data in fichiers.items():
        dest = ROOT / path
        if path.suffix == '.png' and dest.exists():
            existant = dest.read_bytes()
            if existant != data and memes_pixels(existant, data):
                fichiers[path] = existant


def centiles(pixels, quantiles):
    valeurs = sorted(pixels, key=luminance)
    return [valeurs[int(len(valeurs) * q)] for q in quantiles]


def luminance(couleur):
    r, g, b = couleur
    return .30 * r + .59 * g + .11 * b


def palette_eau(village, foret):
    pixels = village.get_flattened_data() + foret.get_flattened_data()
    couleurs = []
    for r, g, b in centiles(pixels, (.10, .39, .68, .92)):
        gris = luminance((r, g, b))
        # Rapproche le bleu du vert, puis réduit la saturation autour de la luminance source.
        couleurs.append(tuple(round(.58 * gris + .42 * v) for v in (r, (g + b) / 2, g)))
    return couleurs


def hasard(x, y, graine):
    v = (x * 374761393 + y * 668265263 + graine * 2246822519) & 0xffffffff
    v = ((v ^ (v >> 13)) * 1274126177) & 0xffffffff
    return (v ^ (v >> 16)) / 0xffffffff


VARIANTES = {'herbe': 4, 'pave': 3, 'eau': 3}
SOLS = {'.': 'herbe', '+': 'pave', ':': 'terre', '~': 'eau', '=': 'pont', 'X': 'lisiere'}
RACCORDS = ('pave', 'terre', 'eau')
DIRECTIONS = ((0, -1), (1, 0), (0, 1), (-1, 0))


def motif(nom, couleurs, variante):
    a, b, c, d = couleurs
    image = Image.new('RGBA', (CELL, CELL), (*b, 255))
    dessin = ImageDraw.Draw(image)
    graine = 31 + variante
    if nom == 'eau':
        for y in range(CELL):
            for x in range(CELL):
                teinte = b if hasard(x // 4, y // 2, graine) > .72 else a
                image.putpixel((x, y), (*teinte, 255))
        for i in range(3):
            x = 2 + int(9 * hasard(i, 4, graine))
            y = 2 + i * 4 + int(3 * hasard(i, 7, graine))
            dessin.line((x, y, x + 1 + i % 2, y), fill=(*(d if i == variante else c), 255))
    elif nom == 'lisiere':
        dessin.rectangle((0, 0, 15, 15), fill=(*a, 255))
    elif nom in ('pont', 'roche'):
        for y in range(CELL):
            for x in range(CELL):
                joint = y % 4 == 3 or (nom == 'roche' and (x + 4 * (y // 4)) % 8 == 7)
                valeur = a if joint else c if hasard(x, y, graine) > .85 else b
                image.putpixel((x, y), (*valeur, 255))
    else:
        for i in range(5 if nom != 'terre' else 3):
            x = 1 + int(11 * hasard(i, 4, graine))
            y = 1 + int(13 * hasard(i, 7, graine))
            dessin.line((x, y, x + 1 + i % 2, y), fill=(*c, 255))
            dessin.point((x + 1, y - 1), fill=(*(d if i == 0 and variante == 3 else a), 255))
    return image


def raccord(lignes, x, y):
    def herbe(dx, dy):
        nx, ny = x + dx, y + dy
        return 0 <= ny < len(lignes) and 0 <= nx < len(lignes[ny]) and lignes[ny][nx] in '.X'

    bords = [herbe(*d) for d in DIRECTIONS]
    masque = sum(1 << i for i, bord in enumerate(bords) if bord)
    for i, (dx, dy) in enumerate(DIRECTIONS):
        ex, ey = DIRECTIONS[(i + 1) % 4]
        if not bords[i] and not bords[(i + 1) % 4] and herbe(dx + ex, dy + ey):
            masque |= 16 << i
    return masque


def transition(base, herbe, masque, berge, eau, variante):
    image = base.copy()
    for y in range(CELL):
        for x in range(CELL):
            distances = (y, CELL - 1 - x, CELL - 1 - y, x)
            profondeur = CELL
            for i, distance in enumerate(distances):
                autre = distances[(i + 1) % 4]
                if masque & (1 << i):
                    # Le profil retrouve la même largeur au bord de la tuile suivante.
                    bosse = min(autre, CELL - 1 - autre) // 2
                    limite = 2 + (int(hasard(i, masque, 91 + variante) * 4) * bosse + 1) // 3
                    profondeur = min(profondeur, distance - limite)
                    if masque & (1 << ((i + 1) % 4)) and distance + autre < 8:
                        profondeur = min(profondeur, (distance + autre) // 3 - 2)
                if masque & (16 << i) and distance * distance + autre * autre < 16:
                    profondeur = min(profondeur, (distance + autre) // 2 - 2)
            if profondeur < 0:
                image.putpixel((x, y), herbe.getpixel((x, y)))
            elif berge and profondeur < len(berge):
                image.putpixel((x, y), (*berge[profondeur], 255))
            elif eau and len(berge) <= profondeur < len(berge) + 5:
                teinte = eau[2] if profondeur < len(berge) + 2 else eau[1]
                if base.getpixel((x, y)) != (*eau[3], 255):
                    image.putpixel((x, y), (*teinte, 255))
    return image


def pave_decoupe(source, variante):
    """Quatre pierres en quinconce. La coupe traverse le cœur des pierres."""
    source = source.convert('RGB')
    palette = centiles(source.get_flattened_data(), (.018, .072, .18, .29, .55, .92))
    gris = source.resize((CELL, CELL), Image.Resampling.LANCZOS).convert('L')
    gris = ImageChops.offset(gris, -2, 0)
    for axe in (0, 1):
        for i in range(CELL):
            a, b = ((0, i), (15, i)) if axe == 0 else ((i, 0), (i, 15))
            moyenne = (gris.getpixel(a) + gris.getpixel(b) + 1) // 2
            gris.putpixel(a, moyenne)
            gris.putpixel(b, moyenne)

    if variante:
        # Les joints horizontaux sont aux lignes 4 et 11. Garder la couronne commune.
        for y in range(1, 15):
            milieu = 4 < y < 11
            for x in range(1, 15):
                valeur = gris.getpixel((x, y))
                if valeur > 210:
                    gris.putpixel((x, y), min(255, valeur + (5 if milieu == (variante == 1) else -10)))
        if variante == 1:
            gris.paste(gris.crop((1, 5, 15, 11)).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (1, 5))
        else:
            gris.paste(gris.crop((1, 1, 15, 15)).transpose(Image.Transpose.FLIP_TOP_BOTTOM), (1, 1))

    seuils = (136, 163, 202, 223, 236)
    image = Image.new('RGBA', gris.size)
    image.putdata([(*palette[bisect_right(seuils, v)], 255) for v in gris.get_flattened_data()])
    return image


def bord_pave(base, herbe, masque):
    """Raccord de deux pixels, y compris au départ d’un angle rentrant."""
    image = base.copy()
    ombre, joint, demi_ton, _, _, reflet = sorted(set(base.get_flattened_data()), key=lambda c: luminance(c[:3]))

    # Là où la face de la pierre est claire, elle avance d’un pixel sur le gazon.
    def avance(x, y):
        return base.getpixel((x, y)) not in (ombre, joint, demi_ton)

    for y in range(CELL):
        for x in range(CELL):
            distances = (y, 15 - x, 15 - y, x)
            reliefs = (avance(x, 2), avance(13, y), avance(x, 13), avance(2, y))
            profondeur = CELL
            for i, d in enumerate(distances):
                suivant = (i + 1) % 4
                autre = distances[suivant]
                if masque & (1 << i):
                    relief = reliefs[i] if 1 < autre < 14 else 0
                    profondeur = min(profondeur, d + relief)
                    if masque & (1 << suivant):
                        # Quart de cercle joignant les deux côtés de la pierre.
                        rayon = (max(0, 8 - d) ** 2 + max(0, 8 - autre) ** 2) ** .5
                        profondeur = min(profondeur, 8 - round(rayon))
                if masque & (16 << i):
                    profondeur = min(profondeur, d + autre)
            if profondeur < 2:
                image.putpixel((x, y), herbe.getpixel((x, y)))
            elif profondeur == 2:
                image.putpixel((x, y), ombre)
            elif profondeur == 3:
                pierre = base.getpixel((x, y))
                # Le reflet du bord nord continue sur les angles rentrants de ses voisines.
                nord = y < 4 and (masque & 1 or x in (0, 15))
                teinte = joint if pierre in (ombre, joint, demi_ton) else (reflet if nord else demi_ton)
                image.putpixel((x, y), teinte)
    return image


def tuiles(echantillons, lignes):
    eau = palette_eau(echantillons['eau'], echantillons['eau-foret'])
    couleurs = {nom: eau if nom == 'eau' else centiles(echantillons[nom].get_flattened_data(), (.10, .35, .60, .90))
                for nom in SAMPLES if nom not in ('eau-foret', 'pave')}
    couleurs['lisiere'] = couleurs['herbe']

    def decoupe(nom, indice):
        if nom == 'pave':
            return pave_decoupe(echantillons[nom], indice)
        return motif(nom, couleurs[nom], indice)

    images = {nom: decoupe(nom, 0) for nom in (*SAMPLES, 'lisiere') if nom != 'eau-foret'}
    for nom, nombre in VARIANTES.items():
        for i in range(1, nombre):
            images[f'{nom}-v{i}'] = decoupe(nom, i)
    cles = []
    variantes_bord = set()
    masques = {nom: {1 << i for i in range(8)} |
               {(1 << i) | (1 << ((i + 1) % 4)) for i in range(4)} for nom in RACCORDS}
    for y, ligne in enumerate(lignes):
        for x, symbole in enumerate(ligne):
            nom = SOLS[symbole]
            masque = raccord(lignes, x, y) if nom in RACCORDS else 0
            variante = min(VARIANTES.get(nom, 1) - 1, int(hasard(x, y, 41) * VARIANTES.get(nom, 1)))
            if masque:
                masques[nom].add(masque)
                cle = f'{nom}-bord-{masque}'
                if variante:
                    variantes_bord.add((nom, masque, variante))
                    cle += f'-v{variante}'
                cles.append(cle)
            else:
                cles.append(f'{nom}-v{variante}' if variante else nom)
    for nom, valeurs in masques.items():
        terre = couleurs['terre']
        teintes_eau = eau if nom == 'eau' else None
        berge = (terre[2], terre[1], terre[0]) if teintes_eau else None
        bords = [(masque, 0) for masque in sorted(valeurs)]
        bords.extend(sorted((m, v) for n, m, v in variantes_bord if n == nom))
        for masque, variante in bords:
            suffixe = f'-v{variante}' if variante else ''
            base = images[nom + suffixe]
            images[f'{nom}-bord-{masque}{suffixe}'] = (
                bord_pave(base, images['herbe'], masque) if nom == 'pave' else
                transition(base, images['herbe'], masque, berge, teintes_eau, variante))
    planche = Image.new('RGBA', (CELL * len(images), CELL))
    for i, image in enumerate(images.values()):
        planche.paste(image, (i * CELL, 0))
    gids = {nom: i + 1 for i, nom in enumerate(images)}
    table = {'gids': gids, 'impraticables': [gid for nom, gid in gids.items()
                                          if nom.startswith('eau') or nom in ('roche', 'lisiere')],
             'paves': [gid for nom, gid in gids.items() if nom.startswith('pave')]}
    return planche, table, [gids[cle] for cle in cles]


def cadre(atlas, nom):
    atlas_path = EXPORT / f'{atlas}.png'
    with Image.open(atlas_path) as image:
        f = lire(EXPORT / f'{atlas}.json')['frames'][nom]['frame']
        box = (f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h'])
        return image.convert('RGBA').crop(box), box


def reduire(image, largeur, hauteur, fixer_hauteur=False, couleurs=None):
    image = image.crop(image.getbbox())
    facteur = hauteur / image.height if fixer_hauteur else min(largeur / image.width, hauteur / image.height)
    image = image.resize((max(1, round(image.width * facteur)), max(1, round(image.height * facteur))), Image.Resampling.LANCZOS)
    alpha = image.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    if couleurs:
        palette = Image.new('P', (1, 1))
        palette.putpalette(bytes.fromhex(''.join(c[1:] for c in couleurs)))
        rgb = image.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGB')
    else:
        rgb = image.convert('RGB').quantize(40, method=Image.Quantize.MEDIANCUT).convert('RGB')
    rgb.putalpha(alpha)
    return rgb


def origine(id_image, path, box, sortie, transformations):
    return {'id': id_image, 'origine': 'village en tuiles', 'planche': path.name,
            'planche_sha256': empreinte(path), 'boite': list(box), 'marge': 0, 'ancre': 'pied',
            'transformations': transformations, 'atlas': str(sortie), 'licence': LICENCE}


TRANSFORMATIONS = ['crop', 'trim', 'Lanczos', 'alpha binaire seuil 128', 'palette de 40 couleurs au plus', 'PNG RGBA']
MAISONS = ('maison-paysan', 'temple-soigneur', 'forgeron', 'auberge', 'armurier', 'herboriste')
OBJETS_BATIMENTS = ('tonneau', 'chaudron', 'pot')


def decors():
    definitions = {nom: (f'v2-{nom}', 64, 64) for nom in MAISONS}
    definitions['puits'] = ('v2-puits', 32, 32)
    for nom in lire(EXPORT / 'v2-place.json')['frames']:
        nom = nom.removeprefix('sprite-')
        definitions[nom] = ('v2-place', 32 if nom == 'fontaine' else 16, 32 if nom in ('fontaine', 'lanterne') else 16)
    for nom, w, h in [('arbre', 32, 32), ('souche', 16, 16), ('barriere', 32, 16), ('dalle-grise', 16, 16)]:
        definitions[nom] = ('v2-arbre-village', w, h)
    definitions['dalle-carree'] = ('v2-place-sol', 16, 16)
    definitions['dalle-ronde'] = ('v2-place-sol', 40, 26)
    for nom in OBJETS_BATIMENTS:
        definitions[nom] = ('e03-objets', 16, 16)
    definitions['buisson'] = ('v2-arbre-village', 16, 12)
    definitions['fleur-bleue'] = ('e03-objets', 12, 12)
    return definitions


def personnages(tailles, variantes):
    sources = ('e04-heros', 'm01-heros', 'p02-pestouille', 'pestouille-east', 'pestouille-north', 'pestouille-south',
               *sorted(p.stem for p in EXPORT.glob('v2-pnj-*.json') if not p.name.endswith('.manifest.json')))
    for atlas in sources:
        for nom in lire(EXPORT / f'{atlas}.json')['frames']:
            id_perso = next((p for p in tailles if nom.startswith(f'sprite-{p}-')), None)
            if id_perso:
                image, box = cadre(atlas, nom)
                yield f'{atlas}/{nom}', id_perso, reduire(image, 0, tailles[id_perso], True), EXPORT / f'{atlas}.png', box
    creatures = lire(ROOT / 'packages/renderer-phaser/src/creatures.json')
    for id_perso, art in creatures.items():
        nom = f'sprite-{art}'
        atlas = next((p.stem for p in sorted(EXPORT.glob('*.json')) if nom in lire(p).get('frames', {})), None)
        if atlas is not None:
            image, box = cadre(atlas, nom)
            table = lire(ROOT / f'assets/source/{atlas}.decoupe.json')
            miniature = reduire(image, 0, tailles[id_perso], True, table.get('couleurs'))
            if 'retouches_20px' in table:
                if miniature.size != (20, 20):
                    raise ValueError(f'Retouches prévues pour un cadre de 20 × 20 px : {nom}')
                dessin = ImageDraw.Draw(miniature)
                for couleur, points in table['retouches_20px'].items():
                    for x, y in points:
                        dessin.point([(x, y), (19 - x, y)], fill=couleur)
            yield id_perso, id_perso, miniature, EXPORT / f'{atlas}.png', box
        else:
            path = ROOT / f'public/assets/redessine/{art}.png'
            with Image.open(path) as image:
                yield id_perso, id_perso, reduire(image.convert('RGBA'), 0, tailles[id_perso], True), path, (0, 0, *image.size)
    for id_perso, nom in variantes.items():
        if id_perso == 'eglantine':
            path = ROOT / 'public/assets/redessine/eglantine-terrain.png'
            with Image.open(path) as image:
                yield f'redessine/{path.stem}', id_perso, reduire(image.convert('RGBA'), 0, tailles[id_perso], True), path, (0, 0, *image.size)
        else:
            image, box = cadre('e03-personnages', nom)
            yield id_perso, id_perso, reduire(image, 0, tailles[id_perso], True), EXPORT / 'e03-personnages.png', box


def atlas_personnages(tailles, variantes):
    sprites = list(personnages(tailles, variantes))
    frames = {}
    # Rangées de même hauteur, sans recadrer les silhouettes ni changer l'ordre du manifeste.
    positions = {}
    x = y = hauteur = largeur = 0
    for nom, _, image, _, _ in sorted(sprites, key=lambda sprite: -sprite[2].height):
        if image.height != hauteur or x + image.width > 512:
            x, y, hauteur = 0, y + hauteur, image.height
        positions[nom] = x, y
        x += image.width
        largeur = max(largeur, x)
    sheet = Image.new('RGBA', (largeur, y + hauteur))
    for nom, personnage, image, _, _ in sprites:
        x, y = positions[nom]
        sheet.paste(image, (x, y))
        frames[id_personnage(nom)] = {'frame': rectangle(x, y, image.width, image.height),
                                       'pivot': {'x': .5, 'y': 1}, 'personnage': personnage}
    return sheet, frames, sprites


def id_personnage(nom):
    return 'sprite-' + nom.removeprefix('redessine/').replace('/sprite-', '-')


def rectangle(x, y, w, h):
    return {'x': x, 'y': y, 'w': w, 'h': h}


def cataloguer(fichiers, path, image, cadres, provenances, ancre, detoure):
    cle = str(path.relative_to('public/assets').with_suffix(''))
    reference = Path('assets/export') / cle
    source = Path(f'assets/source/{cle}.decoupe.json')
    planches = sorted({p['planche'] for p in provenances})
    palette_source = ', '.join(planches)
    table = {'planche': palette_source, 'licence': LICENCE, 'status': 'provisoire', 'detoure': detoure,
             'elements': [{'id': nom.removeprefix('sprite-'), 'ancre': ancre,
                           'boite': p['boite'], 'planche': p['planche']}
                          for nom, p in zip(cadres, provenances, strict=True)]}
    pivot = {'x': .5, 'y': 1 if ancre == 'bas' else .5}
    manifeste = {'schemaVersion': 1, 'id': f'pestouille.{cle}', 'source': str(source),
                 'atlas': str(path), 'frames': str(path.with_suffix('.json')), 'license': LICENCE,
                 'palette': palette_source, 'status': 'provisoire', 'pixelScale': 1, 'pivot': pivot,
                 'directions': [], 'animations': [], 'tags': {}, 'cadres': list(cadres)}
    sheet = {'frames': {nom: {**cadre, 'duration': 100} for nom, cadre in cadres.items()},
             'meta': {'size': {'w': image.width, 'h': image.height}}}
    fichiers[path] = fichiers[reference.with_suffix('.png')] = png(image)
    fichiers[reference.with_suffix('.json')] = json_bytes(sheet)
    fichiers[path.with_suffix('.json')] = json.dumps(sheet, separators=(',', ':')).encode()
    fichiers[Path(f'assets/manifests/{cle}.json')] = fichiers[reference.with_suffix('.manifest.json')] = json_bytes(manifeste)
    fichiers[source] = json_bytes(table)
    return {fichier: provenances for fichier in (path, path.with_suffix('.json'), reference.with_suffix('.png'),
                                                reference.with_suffix('.json'), reference.with_suffix('.manifest.json'),
                                                Path(f'assets/manifests/{cle}.json'), source)}


def collisions(carte, table):
    sol, relief, _, objets = carte['layers'][:4]
    largeur, hauteur = carte['width'], carte['height']
    murs = [int(gid in table['impraticables']) for gid in sol['data']]
    emprises = []
    for o in objets['objects']:
        x, y, w, h = (o[k] // CELL for k in ('x', 'y', 'width', 'height'))
        nom = o['name']
        if x < 0 or y < 0 or x + w > largeur or y + h > hauteur:
            raise ValueError(f'Emprise hors carte : {nom}')
        kind = ('maison' if nom in (*MAISONS, 'puits') else 'panneau' if nom.startswith('panneau-')
                else 'arbre' if nom in ('arbre', 'souche', 'buisson') else 'mobilier')
        emprises.append(dict(kind=kind, x=x, y=y, width=w, height=h))
        for dy in range(h):
            for dx in range(w):
                murs[(y + dy) * largeur + x + dx] = 1
    relief['data'] = murs
    return [''.join('#' if m else '.' for m in murs[y * largeur:(y + 1) * largeur])
            for y in range(hauteur)], emprises


def generer(palettes, optimiser=False):
    variantes = {'eglantine': '', 'aubepin': 'sprite-pnj-sage', 'sauge': 'sprite-pnj-villageoise',
                 'mirabelle': 'sprite-pnj-fillette', 'brioche': 'sprite-pnj-boulanger'}
    echantillons = {nom: Image.open(ROOT / f'tools/tuiles/palettes/{nom}.png') for nom in SAMPLES}
    carte, source = lire(TILED), lire(SOURCE)
    lignes = (ROOT / 'tools/tuiles/sol-village.txt').read_text().splitlines()
    if len(lignes) != carte['height'] or any(len(ligne) != carte['width'] for ligne in lignes):
        raise ValueError('Dimensions du sol incompatibles avec la carte')
    planche, table, sol_gid = tuiles(echantillons, lignes)
    carte['layers'][0]['data'] = sol_gid
    sol, collection = carte['tilesets']
    ancien_gid = collection['firstgid']
    collection['firstgid'] = len(table['gids']) + 1
    sol.update(tilecount=len(table['gids']), columns=len(table['gids']), imagewidth=planche.width)
    for o in carte['layers'][4]['objects']:
        o['gid'] += collection['firstgid'] - ancien_gid
    fichiers = {TABLE: json_bytes(table)}
    liste = []
    sol = DELIVERY / 'tuiles-village.png'
    par_motif = {p['id'].removeprefix('palette-village-'): p for p in palettes}
    cadres_sol = {f'sprite-{nom}': {'frame': rectangle((gid - 1) * CELL, 0, CELL, CELL)}
                  for nom, gid in table['gids'].items()}
    provenances_sol = [{**par_motif['herbe' if nom == 'lisiere' else nom.split('-')[0]], 'id': f'sprite-{nom}', 'ancre': 'centre'}
                       for nom in table['gids']]
    for provenance in provenances_sol:
        provenance.pop('element')
        if provenance['id'].startswith('sprite-pave'):
            recettes = list(provenance['transformations'])
            if provenance['id'].endswith('-v1'):
                recettes.append('modulation des tons clairs et miroir horizontal du rang central hors bords')
            if provenance['id'].endswith('-v2'):
                recettes.append('modulation des tons clairs et miroir vertical hors bords')
            recettes.append('six tons de la découpe par seuils de luminance, sans tramage')
            if '-bord-' in provenance['id']:
                recettes.append('Bords masqués par le décor du dialogue, raccord dérivé des pierres avec liseré '
                                'd’ombre et herbe de palette-village-herbe selon les huit voisins')
            provenance['transformations'] = recettes
        if provenance['id'].startswith('sprite-eau'):
            foret = par_motif['eau-foret']
            provenance['transformations'] = [*provenance['transformations'],
                                              f"Second échantillon d’eau : {foret['planche']} {foret['boite']}"]
        if provenance['id'].startswith('sprite-eau-bord-'):
            terre = par_motif['terre']
            provenance['transformations'] = [*provenance['transformations'],
                                              f"Liseré de berge : {terre['planche']} {terre['boite']}"]
    liste.extend(provenances_sol)
    livrees = cataloguer(fichiers, sol, planche, cadres_sol, provenances_sol, 'centre', False)
    fichiers[TABLE.with_suffix('.png')] = fichiers[sol]
    livrees.update({TABLE: palettes, TABLE.with_suffix('.png'): palettes})
    # Index limité aux cadres entiers effectivement réduits, sans embarquer le registre de provenance.
    sources = {'decors': {}, 'heros': {}, 'pnj': {}, 'fixes': []}
    for nom, (atlas, largeur, hauteur) in decors().items():
        frame = f'sprite-{nom}'
        image, box = cadre(atlas, 'sprite-arbre' if nom == 'buisson' else frame)
        if nom == 'buisson':
            # Le haut du houppier, avant le départ du tronc.
            image = image.crop((24, 3, 145, 62))
            box = (box[0] + 24, box[1] + 3, box[0] + 145, box[1] + 62)
        else:
            sources['decors'][nom] = atlas
        reduite = reduire(image, largeur, hauteur)
        path = DELIVERY / 'village' / f'{nom}.png'
        provenance = origine(frame, EXPORT / f'{atlas}.png', box, path, TRANSFORMATIONS)
        liste.append(provenance)
        if nom in OBJETS_BATIMENTS:
            liste.append({**provenance, 'id': nom})
        livrees.update(cataloguer(fichiers, path, reduite,
                                  {frame: {'frame': rectangle(0, 0, *reduite.size)}}, [provenance], 'bas', True))
    sheet, cadres, sprites = atlas_personnages(lire('content/echelles.json'), variantes)
    path = DELIVERY / 'personnages-village.png'
    provenances = [origine(id_personnage(nom), source, box, path, TRANSFORMATIONS + ['atlas json-hash'])
                   for nom, _, _, source, box in sprites]
    for (nom, _, _, source_image, _), provenance in zip(sprites, provenances, strict=True):
        if source_image.stem == 'phalene':
            provenance['transformations'].insert(-2, 'retouches symétriques de phalene.decoupe.json')
        if '/' in nom:
            provenance['cadre_source'] = nom
            atlas, cadre_source = nom.split('/')
            if atlas.startswith('v2-pnj-'):
                if atlas not in sources['pnj']:
                    tags = lire(EXPORT / f'{atlas}.manifest.json')['tags']
                    sources['pnj'][atlas] = tags[atlas.removeprefix('v2-pnj-') + '/idle']['frames']
            elif atlas != 'redessine':
                sources['heros'].setdefault(atlas, []).append(cadre_source.removeprefix('sprite-'))
        if '/' not in nom or nom.startswith('redessine/'):
            sources['fixes'].append(provenance['id'])
    fichiers[Path('packages/renderer-phaser/src/sources-village.json')] = json_bytes(sources)
    liste.extend(provenances)
    livrees.update(cataloguer(fichiers, path, sheet, cadres, provenances, 'bas', True))
    source['terrain'], emprises = collisions(carte, table)
    decor = lire(DECOR)
    decor[source['id']] = emprises
    sections = [f'  "{id_carte}": [\n' + ',\n'.join(
        '    ' + json.dumps(emprise).replace('{', '{ ').replace('}', ' }') for emprise in empreintes) + '\n  ]'
        for id_carte, empreintes in decor.items()]
    fichiers[DECOR] = ('{\n' + ',\n'.join(sections) + '\n}\n').encode()
    if optimiser:
        # Un même PNG alimente la référence, la livraison et parfois la carte Tiled.
        optimises = {}
        for path, data in fichiers.items():
            if path.suffix != '.png':
                continue
            if data not in optimises:
                resultat = run(['oxipng', '-q', '-o', 'max', '--strip', 'safe', '--nc', '--stdout', '-'],
                               input=data, stdout=PIPE, check=True).stdout
                if not memes_pixels(data, resultat):
                    raise ValueError(f'Pixels modifiés par oxipng : {path}')
                optimises[data] = min(data, resultat, key=len)
            fichiers[path] = optimises[data]
    else:
        stabiliser_png(fichiers)
    lock = Path('assets.lock.json')
    verrou = lire(lock)
    for entree in verrou['assets']:
        path = Path(entree['path'])
        if path in livrees:
            entree['sha256'] = hashlib.sha256(fichiers[path]).hexdigest()
    fichiers[lock] = json_bytes(verrou)
    inventaire = Path('assets/liste-assets.json')
    stock = lire(inventaire)
    stock['assets'] = [e for e in stock['assets'] if Path(e['fichier']) not in livrees]
    for path, provenance in sorted(livrees.items()):
        data = fichiers[path]
        stock['assets'].append({
            'fichier': str(path), 'sha256': hashlib.sha256(data).hexdigest(), 'octets': len(data),
            'origine': ['village en tuiles'], 'licence': [LICENCE],
            'planches': [dict(planche=nom, sha256=sha) for nom, sha in sorted(
                {(e['planche'], e['planche_sha256']) for e in provenance})],
            'cadres': len(provenance),
        })
    fichiers[inventaire] = (json.dumps(stock, ensure_ascii=False, indent=1) + '\n').encode()
    fichiers[TILED] = json_bytes(carte)
    fichiers[SOURCE] = json_bytes(source)
    fichiers[EMPREINTES] = run(
        ['node', str(ROOT / 'tools/tuiles/empreintes-village.mjs')],
        input=fichiers[SOURCE], stdout=PIPE, check=True,
    ).stdout
    return fichiers, liste


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--optimiser', action='store_true', help='Recompresser les PNG sans perte avec oxipng')
    parser.add_argument('--planches', type=Path, help='Racine des planches pour actualiser les échantillons et leur provenance')
    args = parser.parse_args()
    if args.check and args.planches:
        parser.error('--check ne modifie aucun fichier')
    provenance_path = ROOT / 'assets/provenance.json'
    texte = provenance_path.read_text()
    provenance = json.loads(texte)
    entrees = [e for e in provenance['assets'] if e['origine'] == 'village en tuiles']
    palettes = [e for e in entrees if e['id'].startswith('palette-village-')]
    if args.planches:
        palettes = []
        for nom, (planche, box) in SAMPLES.items():
            source = (args.planches / 'v2-2026-11-21/Pestouille' if planche == 'maison_paysan.png'
                      else args.planches / 'planches') / planche
            dest = Path(f'tools/tuiles/palettes/{nom}.png')
            with Image.open(source) as image:
                (ROOT / dest).write_bytes(png(image.convert('RGBA' if nom == 'pave' else 'RGB').crop(box)))
            transformations = ['centiles de luminance 10, 39, 68, 92 sur les deux échantillons d’eau',
                               'rééquilibrage bleu-vert et désaturation'] if nom.startswith('eau') else [
                                   'centiles de luminance 10, 35, 60, 90']
            e = origine(f'palette-village-{nom}', source, box, DELIVERY / 'tuiles-village.png',
                        [*transformations, 'motif périodique à graine fixe'])
            if nom == 'pave':
                e['transformations'] = ['crop', 'Lanczos 16 × 16', 'décalage circulaire de deux pixels à gauche',
                                        'moyenne des intensités des bords opposés']
            e['element'] = str(dest)
            e['echantillon_sha256'] = empreinte(ROOT / dest)
            palettes.append(e)
    for entry in palettes:
        if empreinte(ROOT / entry['element']) != entry['echantillon_sha256']:
            raise SystemExit(f'Échantillon divergent : {entry["element"]}')
    if len(palettes) != len(SAMPLES):
        raise SystemExit('Les provenances des échantillons sont incomplètes')
    fichiers, liste = generer(palettes, args.optimiser)
    attendues = palettes + liste
    if args.check and entrees != attendues:
        raise SystemExit('Provenance des tuiles divergente')
    if not args.check and entrees != attendues:
        existantes = [e for e in provenance['assets'] if e['origine'] != 'village en tuiles']
        # Conserve le format et toutes les entrées historiques.
        provenance['assets'] = existantes + attendues
        fichiers[Path('assets/provenance.json')] = (json.dumps(provenance, ensure_ascii=False, indent=1) + '\n').encode()
    divergences = []
    for path, data in fichiers.items():
        dest = ROOT / path
        if args.check:
            if not dest.exists() or dest.read_bytes() != data:
                divergences.append(str(path))
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
    if divergences:
        raise SystemExit('Fichiers divergents : ' + ', '.join(divergences))


if __name__ == '__main__':
    main()
