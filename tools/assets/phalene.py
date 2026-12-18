"""Rebâtit la Phalène lunaire depuis son SVG, sans les planches externes."""
import hashlib
import json
from pathlib import Path
from subprocess import run
import sys

ROOT = Path(__file__).resolve().parents[2]
TABLE = 'assets/source/phalene.decoupe.json'
PNG = 'assets/export/phalene.png'
WEBP = 'public/assets/phalene.webp'
VILLAGE = 'public/assets/cartes/personnages-village.png'


def lire(path):
    return json.loads((ROOT / path).read_text())


def ecrire(path, data, indent=1):
    (ROOT / path).write_text(json.dumps(data, ensure_ascii=False, indent=indent) + '\n')


def sha(path):
    return hashlib.sha256((ROOT / path).read_bytes()).hexdigest()


def generer():
    table = lire(TABLE)
    source = table['planche']
    element, = table['elements']
    run([sys.executable, 'tools/assets/decouper.py', '--planches', 'assets/redessine', 'phalene'], cwd=ROOT, check=True)
    reference = 'public/assets/phalene.png'
    origine = 'dessin original'
    generateur = 'tools/assets/phalene.py'
    empreinte = sha(generateur)
    chaine = dict(origine=origine, source=generateur, source_sha256=empreinte,
                  dessin=source, decoupe=TABLE, manifeste='assets/manifests/phalene.json',
                  atlas=PNG, atlas_json='assets/export/phalene.json',
                  livre=WEBP, livre_json='public/assets/phalene.json',
                  controle='tests/unit/assets-planches.test.ts')
    ecrire('tools/assets/chaine.json', dict(chaine=[chaine]), 2)
    provenance = lire('assets/provenance.json')
    cadre = dict(id='sprite-' + element['id'], origine=origine, type=origine, auteur='Codex',
                 generateur=generateur, generateur_sha256=empreinte,
                 source=source, planche=source, planche_sha256=sha(source), boite=element['boite'],
                 marge=table['marge'], ancre=element['ancre'],
                 transformations=['rsvg-convert', 'palette de la table', 'atlas json-hash'],
                 atlas=reference, licence=table['licence'])
    autres = [e for e in provenance['assets'] if e['atlas'] != reference]
    index = next(i for i, e in enumerate(autres) if e['origine'] == 'village en tuiles')
    autres.insert(index, cadre)
    provenance['assets'] = autres
    ecrire('assets/provenance.json', provenance)

    stock = lire('assets/liste-assets.json')
    fichiers = ['public/assets/phalene.json', reference, WEBP,
                'assets/export/phalene.json', 'assets/export/phalene.manifest.json']
    stock['assets'] = [e for e in stock['assets'] if e['fichier'] not in fichiers]
    for fichier in fichiers:
        path = PNG if fichier == reference else fichier
        stock['assets'].append(dict(fichier=fichier, sha256=sha(path), octets=(ROOT / path).stat().st_size,
                                    origine=[origine], licence=[table['licence']], cadres=1,
                                    planches=[dict(planche=source, sha256=sha(source))]))
    ecrire('assets/liste-assets.json', stock)
    run([sys.executable, '-I', 'tools/tuiles/village.py'], cwd=ROOT, check=True)
    run([sys.executable, 'tests/assets/generer-empreintes.py', '--atlas', 'phalene'], cwd=ROOT, check=True)

    lock = lire('assets.lock.json')
    for entry in lock['assets']:
        if entry['path'] in (source, PNG, WEBP, VILLAGE):
            entry['sha256'] = sha(entry['path'])
    ecrire('assets.lock.json', lock, 2)
    print('WebP sans perte', (ROOT / WEBP).stat().st_size, 'octets')


def controle(destination):
    """Compare les planches et les cadres réellement livrés, sans réexporter les atlas."""
    import os
    from PIL import Image, ImageDraw, ImageFont

    def cadre(atlas, nom, extension='webp'):
        base = 'public/assets/' + atlas
        f = lire(base + '.json')['frames']['sprite-' + nom]['frame']
        x, y = f['x'], f['y']
        return Image.open(ROOT / (base + '.' + extension)).convert('RGBA').crop((x, y, x + f['w'], y + f['h']))

    # Reconstituer la miniature historique avec le même réducteur que le village.
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(ROOT / 'tools/tuiles'))
    from village import cadre as reference, reduire
    ancien = reduire(reference('m02-creatures', 'sprite-lapin-aile')[0], 0, 20, True)
    nouveau = cadre('cartes/personnages-village', 'moonmoth', 'png')
    planches = Path(os.environ['PLANCHES'])
    page = Image.new('RGB', (1600, 1904), '#141328')
    texte = ImageDraw.Draw(page)

    def titre(x, y, libelle, taille=24, couleur='#fff5db'):
        police = ImageFont.truetype('DejaVuSans-Bold.ttf', taille)
        texte.text((x, y), libelle, font=police, fill=couleur, anchor='mm')

    def poser(image, x, y):
        zoom = image.resize((4 * image.width, 4 * image.height), Image.Resampling.NEAREST)
        page.paste(zoom, (x - zoom.width // 2, y - zoom.height // 2), zoom)

    titre(800, 42, 'Phalène lunaire    •    Planches et cadres du jeu    ×4', 32)
    for x, atlas, zone in [(400, 'e04-monstres', (968, 636, 1138, 694)),
                           (1200, 'm02-creatures', (1315, 98, 1480, 165))]:
        fichier = lire(f'assets/source/{atlas}.decoupe.json')['planche']
        poser(Image.open(planches / fichier).convert('RGBA').crop(zone), x, 212)
    images = [('Éléments 04  ·  Chauve-souris', cadre('e04-monstres', 'chauve-souris')),
              ('Éléments 04  ·  Oiseau doré', cadre('e04-monstres', 'oiseau-dore')),
              ('Avant  ·  Lapin ailé', cadre('m02-creatures', 'lapin-aile')),
              ('Après  ·  Phalène lunaire', cadre('phalene', 'phalene-lunaire'))]
    for i, (nom, image) in enumerate(images):
        titre(200 + i * 400, 382, nom, 22)
        for y, fond in [(414, '#fff0d3'), (886, '#24223d')]:
            x = i * 400
            texte.rectangle((x, y, x + 399, y + 471), fill=fond)
            poser(image, x + 200, y + 194)
            if i >= 2:
                miniature = ancien if i == 2 else nouveau
                poser(miniature, x + 200, y + 430)
            else:
                titre(x + 200, y + 430, ['Atlas   96 × 96', 'Carte   20 × 20    →'][i], 19,
                      '#514469' if y == 414 else '#e6affc')
    for i, libelle in enumerate(['Repère  ·  54 px', 'Bestiaire  ·  42 px']):
        titre(400 + i * 800, 1390, libelle + '    /    avant et après', 22)
        taille = 54 if i == 0 else 42
        for j, fond in enumerate(['#fff0d3', '#24223d']):
            gauche = i * 800
            haut = 1416 + j * 244
            texte.rectangle((gauche, haut, gauche + 799, haut + 243), fill=fond)
            for k, (_, image) in enumerate(images[2:]):
                vignette = image.resize((taille, taille), Image.Resampling.NEAREST)
                poser(vignette, gauche + 200 + k * 400, haut + 122)
    page.save(destination)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--controle', type=Path, help='Produire uniquement la planche de contrôle PNG')
    args = parser.parse_args()
    if args.controle:
        controle(args.controle)
    else:
        generer()
