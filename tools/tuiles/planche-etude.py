# Étude de faisabilité des cartes en tuiles : planche de tuiles candidates 16 px et maquette du village.
# usage : python3 -I tools/tuiles/planche-etude.py <sortie.png> <racine du dépôt> (planches lues dans la doc locale).
import json, sys
from PIL import Image, ImageDraw
T = 16
P = '/home/david/Projets/homelab-docs/specs/pestouille-rpg-sources/planches/'
V = '/home/david/Projets/homelab-docs/specs/pestouille-rpg-sources/v2-2026-11-21/Pestouille/'
E = sys.argv[2] + '/assets/export/'

def h(x, y, s):
    v = (x * 374761393 + y * 668265263 + s * 2246822519) & 0xffffffff
    v = ((v ^ (v >> 13)) * 1274126177) & 0xffffffff
    return (v ^ (v >> 16)) / 0xffffffff

def palette(f, box, n=4):
    im = Image.open(f).convert('RGB').crop(box)
    px = sorted(im.getdata(), key=lambda c: 0.3*c[0]+0.59*c[1]+0.11*c[2])
    return [px[int(len(px)*q)] for q in ([0.1, 0.35, 0.6, 0.9] if n == 4 else [0.15, 0.5, 0.85])]

PAL = {
 'herbe': palette(P+'Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png', (1060, 560, 1110, 568)),
 'pave': palette(P+'Pestouille_RPG_Maquette_01_Exploration_Combat.png', (236, 500, 260, 540)),
 'terre': palette(P+'Pestouille_RPG_Elements_03_Monde_Interface.png', (805, 520, 850, 530)),
 'eau': palette(P+'Pestouille_RPG_Maquette_01_Exploration_Combat.png', (515, 520, 545, 545)),
 'bois': palette(V+'maison_paysan.png', (262, 760, 290, 810)),
 'pierre': palette(V+'maison_paysan.png', (235, 560, 265, 600)),
}

def tuile(kind, s=0):
    a, b, c, d = PAL[kind]
    im = Image.new('RGB', (T, T), b); p = im.load()
    for y in range(T):
        for x in range(T):
            r = h(x, y, s + hash(kind) % 97)
            if kind in ('herbe', 'terre'):
                p[x, y] = a if r < .12 else c if r > .86 else (d if r > .97 else b)
            elif kind == 'eau':
                w = (x + 2 * (y // 4)) % 8
                p[x, y] = d if (y % 4 == 1 and w < 3) else (a if y % 4 == 3 and w > 5 else b)
            elif kind == 'pave':  # 4 dalles de 8 px, joints sombres, décalage d'une rangée
                ox = 4 if (y // 8) % 2 else 0
                jx, jy = (x + ox) % 8, y % 8
                p[x, y] = a if jx == 0 or jy == 0 else (d if jx == 1 or jy == 1 else (c if r > .8 else b))
            elif kind == 'bois':  # lames de 4 px
                p[x, y] = a if y % 4 == 3 else (a if (x + 5 * (y // 4)) % 16 == 0 else (c if r > .85 else b))
            elif kind == 'pierre':
                ox = 4 if (y // 4) % 2 else 0
                p[x, y] = a if y % 4 == 3 or (x + ox) % 8 == 7 else (c if r > .8 else b)
    return im

def reduit(im, larg=None, haut=None, couleurs=40):
    im = im.convert('RGBA'); im = im.crop(im.getbbox())
    k = (larg / im.width) if larg else (haut / im.height)
    im = im.resize((max(1, round(im.width*k)), max(1, round(im.height*k))), Image.LANCZOS)
    al = im.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
    rgb = im.convert('RGB').quantize(couleurs, method=Image.MEDIANCUT).convert('RGB')
    rgb.putalpha(al); return rgb

def atlas(nom, cadre):
    d = json.load(open(E+nom+'.json'))['frames'][cadre]['frame']
    return Image.open(E+nom+'.png').crop((d['x'], d['y'], d['x']+d['w'], d['y']+d['h']))

def crop(f, box): return Image.open(f).convert('RGBA').crop(box)
# fond clair des planches v2 -> transparent
def detoure(im, seuil=235):
    im = im.convert('RGBA'); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if r > seuil and g > seuil and b > seuil: px[x, y] = (0, 0, 0, 0)
    return im

OBJ = {
 'maison (4x4 cases)': reduit(atlas('v2-maison-paysan', 'sprite-maison-paysan'), larg=4*T),
 'arbre (2x2)': reduit(atlas('v2-arbre-village', 'sprite-arbre'), larg=2*T),
 'souche (1x1)': reduit(atlas('v2-arbre-village', 'sprite-souche'), larg=T),
 'barriere (2x1)': reduit(atlas('v2-arbre-village', 'sprite-barriere'), larg=2*T),
 'tonneau (1x1)': reduit(detoure(crop(V+'maison_paysan.png', (588, 880, 676, 1010))), haut=T),
 'lit (2x2)': reduit(detoure(crop(V+'maison_paysan.png', (428, 690, 562, 812))), larg=2*T),
 'table (2x1)': reduit(detoure(crop(V+'maison_paysan.png', (98, 720, 260, 830))), larg=2*T),
 'cheminee (2x2)': reduit(crop(V+'maison_paysan.png', (196, 560, 316, 700)), larg=2*T),
}
PERSOS = {  # hauteur déclarée en pixels de jeu (1 case = 16)
 'Pestouille 20px': reduit(atlas('e04-heros', 'sprite-pestouille-face'), haut=20),
 'Borin 24px': reduit(atlas('e04-heros', 'sprite-borin-face'), haut=24),
 'Lila 24px': reduit(atlas('e04-heros', 'sprite-lila-face'), haut=24),
 'paysan 24px': reduit(atlas('v2-pnj-paysan-renard', 'sprite-paysan-renard-bas-repos-a'), haut=24),
}

# Maquette 16x12 cases : herbe, allée pavée, rivière, maison avec porte, arbres en lisière.
W, H = 16, 12
carte = [['herbe']*W for _ in range(H)]
for x in range(W): carte[8][x] = 'pave'
for y in range(4, 9): carte[y][6] = 'pave'
for y in range(H): carte[y][13] = 'eau'
carte[8][13] = 'bois'  # pont
for y in range(9, 12):
    for x in range(2, 5): carte[y][x] = 'terre'
m = Image.new('RGBA', (W*T, H*T))
for y in range(H):
    for x in range(W): m.paste(tuile(carte[y][x], x*31 + y), (x*T, y*T))
def pose(im, cx, by):  # cx : case du centre ; by : case dont le bas porte l'objet
    m.alpha_composite(im, (round(cx*T + T/2 - im.width/2), (by+1)*T - im.height))
for x in (0, 2, 9, 11): pose(OBJ['arbre (2x2)'], x + .5, 2)
pose(OBJ['maison (4x4 cases)'], 5.5, 3)
pose(OBJ['barriere (2x1)'], 9.5, 6); pose(OBJ['tonneau (1x1)'], 8, 4)
pose(OBJ['souche (1x1)'], 15, 10); pose(OBJ['arbre (2x2)'], 14.5, 11)
pose(PERSOS['Pestouille 20px'], 6, 8); pose(PERSOS['Borin 24px'], 7, 8)
pose(PERSOS['paysan 24px'], 10, 8)
# grille fine pour lire les cases
g = Image.new('RGBA', m.size); dg = ImageDraw.Draw(g)
for x in range(0, W*T, T): dg.line([(x, 0), (x, H*T)], fill=(0, 0, 0, 40))
for y in range(0, H*T, T): dg.line([(0, y), (W*T, y)], fill=(0, 0, 0, 40))
m.alpha_composite(g)

Z = 3
out = Image.new('RGB', (1100, 980), (24, 24, 32)); d = ImageDraw.Draw(out)
def titre(t, x, y): d.text((x, y), t, fill=(240, 220, 150))
titre('1. SOL 16 px — complete dans la palette relevee sur les planches (x4)', 10, 8)
for i, k in enumerate(PAL):
    out.paste(tuile(k).resize((64, 64), Image.NEAREST), (10 + i*90, 26)); d.text((10 + i*90, 94), k, fill='white')
    for j, c in enumerate(PAL[k]): d.rectangle([10+i*90+j*16, 108, 10+i*90+j*16+14, 118], fill=c)
titre('2. OBJETS et PERSONNAGES decoupes dans les planches, reduits a la grille 16 px (x3)', 10, 130)
x = 10
for n, im in list(OBJ.items()) + list(PERSOS.items()):
    big = im.resize((im.width*Z, im.height*Z), Image.NEAREST)
    if x + big.width > 1090: break
    out.paste(big, (x, 150 + 200 - big.height), big); d.text((x, 356), n, fill='white'); x += big.width + 18
titre('3. MAQUETTE village 16x12 cases, un seul facteur (x3) : allee, riviere + pont, maison 4x4, PNJ', 10, 378)
out.paste(m.resize((W*T*Z, H*T*Z), Image.NEAREST), (10, 396))
d.text((790, 400), 'Lecture :', fill=(240, 220, 150))
for i, l in enumerate(['- 1 pixel de jeu = 3 px ici', '  (a l ecran : 2 px CSS)', '- Pestouille 20 px,', '  Borin 24 px (1,5 case)',
                       '- maison = objet 4x4,', '  pied 4x2 bloquant,', '  porte = case de sortie', '- sol : genere, palette',
                       '  relevee (centiles)', '- objets : decoupe +', '  Lanczos + alpha binaire', '  + palette <= 40 coul.']):
    d.text((790, 420 + i*16), l, fill='white')
out.save(sys.argv[1])
