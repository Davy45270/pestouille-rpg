#!/usr/bin/env python3
"""Refait toute la chaîne graphique de Pestouille RPG depuis les planches de David.

  PLANCHES=<dossier des planches> python3 tools/assets/decouper.py [table ...]
  python3 tools/assets/decouper.py --planches <dossier> [table ...]

Pour chaque table `assets/source/<table>.decoupe.json` (format de verifier-decoupe.py) :
  crop (boîte + marge) -> alpha<4 % = 0 -> -trim -> -resize -> -extent (ancre) -> rembg si "detoure"
  -> atlas Aseprite JSON hash ('{title}') -> oxipng (PNG de référence) -> WebP quasi sans perte (ADR 0009) ; puis le manifeste `assets/manifests/<table>.json`.
  `assets/export/` conserve ensemble le PNG, le JSON de cadres et la copie du manifeste.
Les planches n'entrent pas dans le dépôt : leur chemin est un argument (vérifié par SHA-256 si
`empreintes.sha256` est présent à côté d'elles).

Options de table (en plus de celles du vérificateur) :
  "modele": "u2netp" | "isnet-anime"   modèle rembg (aussi par élément) ; toujours explicite.
           "fond[:seuil][:plein]"       repli sans rembg (objet sur fond uni de panneau que rembg vide) :
                                        retire depuis le bord ce qui est à moins de <seuil> du fond médian
                                        (et les trous ≥ 1 %, sauf « plein » : bouton dont l'intérieur a la couleur du fond).
           "lueur:t0:t1"                objet LUMINEUX sur fond sombre uni (étincelle, rayons) : alpha progressif selon la
                                        distance RGB au fond médian du bord (0 sous t0, 1 au-delà de t1), couleur « dé-mélangée »
                                        du fond ; seules les taches d'au moins 15 % de la plus grande sont gardées (léger halo).
           "alpha"                      PNG avec alpha doux : conserve les valeurs à deux pixels du
                                        support (alpha ≥ 64), éteint le RVB parasite hors silhouette.
                                        Avec "alpha_plein" (1–254), retouche après projection :
                                        alpha ≥ seuil devient 255, les autres valeurs sont conservées.
                                        Avec "seuil_alpha" (0–255), masque binaire avant réduction,
                                        puis couverture majoritaire pour ôter le voile. Même pivot que noir-jpeg.
  "hauteur_corps": n                     hauteur après projection (45 px par défaut), aussi par élément.
           "noir-jpeg"                  Image sur noir : masque par luminosité maximale avant réduction BOX avec alpha.
                                        Conserve les effets isolés. Corps à 45 px, ancre bas ; sommet_corps et centre_corps
                                        (coordonnées sur la planche) excluent les effets du calcul d'échelle et du pivot.
  "quadrillage": {"x": [[début, fin], ...], "y": [...]}  bandes interdites (fin exclusive) des planches quadrillées.
  (non détouré : l'alpha de la planche est gardé tel quel, à 4 % près.)
  "erosion": n                          érode l'alpha de n px après rembg (halo) ; seul l'alpha change.
  "unique": true                        ne garde que la tache principale (morceau de voisin dans la boîte).
  "effacements": [{"zone": [w,h,x,y], "source": [x,y], "methode": "clonage", "plume": n}, ...]
                                        DÉRIVÉ DÉCLARÉ (par élément) : personnage peint effacé d'un fond par clonage
                                        d'une zone voisine de la même planche ; verifier-decoupe.py masque ces zones.
                                        "miroir": true retourne horizontalement la source avant le collage (optionnel).
  "partage_cadre": "<id>" (par élément)   réutilise une zone d’un cadre de la même table si les pixels RGBA sont identiques.
  "livre": false (par élément)         cadre et tags exclus de la livraison, conservés dans la référence.
  "animations" / "directions"           recopiés dans le manifeste (tags d'animation des héros).
  "webp_near_lossless": n               fidélité WebP propre à la table (0 à 100).
  "webp_fidelite_cadres": {"sprite-id": n, ...}  niveaux particuliers de certains cadres.
  python3 tools/assets/decouper.py --webp [table ...]   ré-encode les WebP. NEAR_LOSSLESS fixe le défaut hors JPEG noir (40).
Variables : REMBG_PY (python qui importe rembg), ASEPRITE (binaire), OXIPNG (0 pour sauter).
"""
import glob, hashlib, json, os, shutil, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SOURCE, SORTIE, MANIF, EXPORT = (os.path.join(RACINE, p) for p in (
    "assets/source", "public/assets", "assets/manifests", "assets/export"
))
ASEPRITE = os.environ.get("ASEPRITE", os.path.expanduser("~/Projets/outils/aseprite/build/bin/aseprite"))
DUREES = {"idle": 400, "walk": 120, "run": 90, "fly": 120, "attack": 100, "breath": 120, "hurt": 150, "victory": 200, "sleep": 600}


def taille(v):
    if isinstance(v, (list, tuple)):
        return int(v[0]), int(v[1])
    if isinstance(v, str) and "x" in v:
        a, b = v.lower().split("x")
        return int(a), int(b)
    return int(v), int(v)


def rembg_py():
    if os.environ.get("REMBG_PY"):
        return os.environ["REMBG_PY"]
    for c in (sys.executable, os.path.expanduser("~/.local/share/uv/tools/rembg/bin/python")):
        if os.path.exists(c) and subprocess.run([c, "-c", "import rembg"], capture_output=True).returncode == 0:
            return c
    sys.exit("rembg introuvable : définir REMBG_PY")


def detourer(travaux):
    """Exécuté sous le python de rembg : [[entrée, sortie, modèle, érosion], ...]. Seul l'alpha change."""
    from PIL import Image, ImageChops, ImageFilter
    sessions = {}
    for src, dst, modele, ero, unique in travaux:
        im = Image.open(src).convert("RGBA")
        if modele.startswith("lueur"):
            p = modele.split(":"); im, masque = lueur(im, float(p[1]), float(p[2]))
            unique = False   # la sélection des taches est faite par lueur()
        elif modele.startswith("fond"):
            p = modele.split(":"); masque = masque_fond(im, float(p[1]) if len(p) > 1 else 40, trous="plein" not in p)
        else:
            from rembg import new_session, remove
            s = sessions.setdefault(modele, new_session(modele))
            gris = Image.new("RGBA", im.size, (128, 128, 128, 255)); gris.alpha_composite(im)   # comme le vérificateur
            masque = remove(gris.convert("RGB"), session=s, only_mask=True).convert("L")
            masque = masque.point(lambda v: max(0, min(255, (v - 64) * 2)))   # durcir l'alpha : -level 25%,75% (recette 1 § 4)
        if ero:
            masque = masque.filter(ImageFilter.MinFilter(2 * ero + 1))
        if unique:
            masque = garder_principal(masque)
        # alpha = masque rembg là où le pixel normalisé existe (alpha planche >= 50 %), 0 sous 4 % (comme -fx u<0.04?0:u)
        existe = im.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
        alpha = ImageChops.multiply(masque, existe).point(lambda v: 0 if v < 11 else v)
        im.putalpha(alpha); im.save(dst)


def garder_principal(masque):
    """Option "unique" : ne garde que la plus grande tache du masque (et celles d'au moins 15 % de sa taille) ;
    ôte les morceaux d'un voisin ou d'un cadre qui entrent dans la boîte sans toucher le sujet."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    m = np.asarray(masque) >= 128
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    if n <= 1:
        return masque
    aires = ndimage.sum(m, lab, range(1, n + 1)); garde = [i + 1 for i, a in enumerate(aires) if a >= 0.15 * aires.max()]
    return Image.fromarray(np.where(np.isin(lab, garde), np.asarray(masque), 0).astype("uint8"), "L")


def lueur(im, t0, t1):
    """Option "lueur:t0:t1" : objet lumineux (rayons, halo) sur fond sombre uni, que le seuil binaire de masque_fond coupe.
    alpha = (distance RGB au fond médian du bord - t0) / (t1 - t0), borné à [0, 1] ; les couleurs restent celles de la planche
    (un dé-mélange du fond s'écarte de la planche : RMSE 0,0278 mesuré, refusé) : léger halo. On ne garde que les taches
    (alpha > 0) d'au moins 15 % de la plus grande, après avoir éteint, dans les trois rangées du haut et du bas allumées à
    60 % ou plus, les pixels qui ne sont pas à pleine intensité (trait de cadre ou barre voisine entrés par la marge)."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    a = np.asarray(im).astype(float); rgb, al = a[..., :3], a[..., 3]
    bord = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]); ab = np.concatenate([al[0], al[-1], al[:, 0], al[:, -1]])
    fond = np.median(bord[ab >= 128], axis=0)
    alpha = np.clip((np.sqrt(((rgb - fond) ** 2).sum(-1)) - t0) / (t1 - t0), 0, 1)
    lignes = np.where((al >= 128).any(1))[0]   # trait de cadre voisin entré par la marge : rangée du bord allumée à ≥ 60 %
    for y in [*lignes[:3], *lignes[-3:]]:
        if (alpha[y][al[y] >= 128] > 0).mean() >= 0.6:
            alpha[y][alpha[y] < 1] = 0   # le trait s'éteint ; la pointe d'un rayon (pleine intensité) reste
    lab, n = ndimage.label(alpha > 0, structure=np.ones((3, 3)))
    if n > 1:
        aires = ndimage.sum(alpha > 0, lab, range(1, n + 1)); garde = [i + 1 for i, s in enumerate(aires) if s >= 0.15 * aires.max()]
        alpha = np.where(np.isin(lab, garde), alpha, 0)
    return im, Image.fromarray((alpha * 255).round().astype("uint8"), "L")


def masque_fond(im, seuil, trous=True):
    """Repli quand rembg rend un sprite vide ou troué (objet clair ou lumineux sur le fond uni d'un panneau) :
    le fond = couleur médiane du bord ; on retire les pixels à moins de <seuil> (distance RGB) de cette couleur
    qui touchent le bord (remplissage depuis le bord), et les plages couleur-fond enfermées d'au moins 1 % du
    cadre (trou d'un anneau) ; un détail sombre plus petit (pupille, ombre) reste."""
    import numpy as np
    from PIL import Image
    a = np.asarray(im).astype(float); rgb, al = a[..., :3], a[..., 3]
    bord = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]); ab = np.concatenate([al[0], al[-1], al[:, 0], al[:, -1]])
    fond = np.median(bord[ab >= 128], axis=0) if (ab >= 128).any() else np.median(rgb[al >= 128], axis=0)
    proche = (np.sqrt(((rgb - fond) ** 2).sum(-1)) < seuil) | (al < 128)
    atteint = np.zeros_like(proche); atteint[0], atteint[-1], atteint[:, 0], atteint[:, -1] = proche[0], proche[-1], proche[:, 0], proche[:, -1]
    def etendre(graine):
        while True:
            n = graine.copy()
            n[1:] |= graine[:-1]; n[:-1] |= graine[1:]; n[:, 1:] |= graine[:, :-1]; n[:, :-1] |= graine[:, 1:]
            n &= proche
            if (n == graine).all():
                return graine
            graine = n
    atteint = etendre(atteint)
    # trous : une plage couleur-fond enfermée (anneau, entre les pattes) d'au moins 1 % du cadre est aussi du fond
    reste = (proche & ~atteint) if trous else np.zeros_like(proche); aire_min = 0.01 * proche.size
    while reste.any():
        g = np.zeros_like(reste); i = np.argwhere(reste)[0]; g[i[0], i[1]] = True
        z = etendre(g) & reste
        if z.sum() >= aire_min:
            atteint |= z
        reste &= ~z
    return Image.fromarray(np.where(atteint, 0, 255).astype("uint8"), "L")


def effacer(planche, effacements, dst):
    """Dérivé déclaré : efface un personnage peint dans un fond en clonant une zone voisine de la MÊME planche.
    Les coordonnées de "zone" et de "source" sont celles de la planche. Le rectangle source (même taille) est
    retourné horizontalement si "miroir" vaut true, puis collé sur la zone avec un fondu de "plume" pixels.
    verifier-decoupe.py masque ces zones et prouve que tout le reste du cadre vient de la planche."""
    cmd = ["magick", planche]
    for z in effacements:
        if z.get("methode", "clonage") != "clonage":
            sys.exit(f"méthode d'effacement inconnue : {z.get('methode')}")
        (w, h, x, y), (sx, sy), p = z["zone"], z["source"], int(z.get("plume", 4))
        W, H = w + 2 * p, h + 2 * p
        miroir = ["-flop"] if z.get("miroir") else []   # retournement horizontal : casse la répétition d'une même source
        cmd += ["(", planche, "-crop", f"{W}x{H}+{sx - p}+{sy - p}", "+repage", *miroir,
                "(", "-size", f"{W}x{H}", "xc:black", "-fill", "white", "-draw", f"rectangle {p},{p} {p + w - 1},{p + h - 1}",
                *(["-blur", f"0x{p / 2:g}"] if p else []), ")",
                "-alpha", "off", "-compose", "CopyOpacity", "-composite", ")",
                "-geometry", f"+{x - p}+{y - p}", "-compose", "Over", "-composite"]
    subprocess.run([*cmd, dst], check=True)


def chemin_planche(planches, nom):
    return os.path.join(RACINE if nom.startswith("assets/redessine/") else planches, nom)


def dessin_original(planche, couleurs, dst):
    """Conserve le cadre du SVG et ramène l'anticrénelage aux couleurs du tracé."""
    from PIL import Image

    palette = Image.new("P", (1, 1))
    palette.putpalette(bytes.fromhex("".join(c[1:] for c in couleurs)))
    subprocess.run(["rsvg-convert", planche, "-o", dst], check=True)
    with Image.open(dst) as image:
        rgb = image.convert("RGB").quantize(palette=palette, dither=Image.Dither.NONE).convert("RGB")
        rgb.putalpha(image.getchannel("A"))
    rgb.save(dst)


def normaliser(planche, e, d, dst):
    if planche.endswith(".svg"):
        return dessin_original(planche, d["couleurs"], dst)
    # PNG32 imposé : un PNG à palette (peu de couleurs) est lu par Aseprite avec l'index 0 transparent, ce qui
    # effaçait un pixel visible du cadre (tiret de e04-recrutement, RMSE 0,0325, 25/11).
    if d.get("modele") == "noir-jpeg":
        projeter_noir_jpeg(planche, e, d).save(dst)
        return
    if d.get("modele") == "alpha":
        projeter_alpha(planche, e, d).save(dst)
        return
    W, H = taille(e.get("taille", d.get("taille", 96))); m = d["marge"]
    w, h, x, y = e["boite"]; g = "south" if e["ancre"] == "bas" else "center"
    subprocess.run(["magick", planche, "-crop", f"{w+2*m}x{h+2*m}+{x-m}+{y-m}", "+repage", "-channel", "A", "-fx", "u<0.04?0:u",
                    "+channel", "-trim", "+repage", "-resize", f"{W}x{H}", "-background", "none", "-gravity", g,
                    "-extent", f"{W}x{H}", f"PNG32:{dst}"], check=True)


def verifier_quadrillage(e, d):
    w, h, x, y = e["boite"]
    quadrillage = d.get("quadrillage", {})
    for axe, debut, fin in (("x", x, x + w), ("y", y, y + h)):
        if any(debut < droite and gauche < fin for gauche, droite in quadrillage.get(axe, [])):
            raise ValueError(f"{e['id']} : boîte intersecte le quadrillage sur {axe}")


def projeter_noir_jpeg(planche, e, d, seuil=None, garder_noirs_internes=False):
    """Projette l'image brute (provenance), ou applique un masque avant réduction."""
    from PIL import Image, ImageChops, ImageDraw, ImageOps

    verifier_quadrillage(e, d)
    w, h, x, y = e["boite"]
    with Image.open(planche) as source:
        crop = source.convert("RGB").crop((x, y, x + w, y + h))
    if seuil is not None:
        r, g, b = crop.split()
        masque = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v >= seuil else 0)
        if garder_noirs_internes:
            # Le noir accessible depuis l'extérieur est du fond. Le noir enfermé (pupilles, plis) est de l'encre.
            bord = ImageOps.expand(masque, border=1)
            ImageDraw.floodfill(bord, (0, 0), 128)
            masque = bord.crop((1, 1, w + 1, h + 1)).point(lambda v: 0 if v == 128 else 255)
        crop.putalpha(masque)
    return projeter_corps(crop, e, d)


def projeter_alpha(planche, e, d):
    """Le support spatial conserve la frange douce de la face et élimine le bruit isolé."""
    from PIL import Image, ImageChops, ImageFilter

    verifier_quadrillage(e, d)
    w, h, x, y = e["boite"]
    with Image.open(planche) as source:
        crop = source.convert("RGBA").crop((x, y, x + w, y + h))
    alpha = crop.getchannel("A")
    seuil = d.get("seuil_alpha")
    if seuil is None:
        support = alpha.point(lambda v: 255 if v >= 64 else 0).filter(ImageFilter.MaxFilter(5))
        crop.putalpha(ImageChops.multiply(alpha, support))
    else:
        crop.putalpha(alpha.point(lambda v: 255 if v >= seuil else 0))
    rendu = projeter_corps(crop, e, d)
    plein = d.get("alpha_plein")
    if plein is not None:
        rendu.putalpha(rendu.getchannel("A").point(lambda v: 255 if v >= plein else v))
    return rendu


def projeter_corps(crop, e, d):
    """Même géométrie pour les planches dédiées, avec le corps à 45 px."""
    from PIL import Image

    w, h, x, y = e["boite"]
    W, H = taille(d["taille"])
    facteur = e.get("hauteur_corps", d.get("hauteur_corps", 45)) / (y + h - e.get("sommet_corps", y))
    reduit = crop.resize((round(w * facteur), round(h * facteur)), Image.Resampling.BOX).convert("RGBA")
    gauche = W // 2 - round((e.get("centre_corps", x + w / 2) - x) * facteur)
    haut = H - reduit.height
    if e["ancre"] != "bas" or min(gauche, haut) < 0 or gauche + reduit.width > W:
        raise ValueError(f"{e['id']} : débordement du cadre ou ancre invalide")
    rendu = Image.new("RGBA", (W, H))
    rendu.paste(reduit, (gauche, haut))
    return rendu


def nettoyer_contour_opaque(rendu):
    """Garde la couverture majoritaire après BOX.

    Sur le bord, écarte les éventuels pixels quasi noirs produits par le rééchantillonnage.
    Les pixels bruns internes et les petits motifs séparés restent dans le masque.
    """
    from PIL import ImageChops, ImageFilter, ImageOps

    r, g, b, a = rendu.split()
    opaque = a.point(lambda v: 255 if v >= 128 else 0)
    clair = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v >= 40 else 0)
    w, h = opaque.size
    while True:
        interieur = ImageOps.expand(opaque, border=1).filter(ImageFilter.MinFilter(3)).crop((1, 1, w + 1, h + 1))
        nettoye = ImageChops.multiply(opaque, ImageChops.lighter(clair, interieur))
        if ImageChops.difference(nettoye, opaque).getbbox() is None:
            break
        opaque = nettoye
    # Un point seul au format livré est un résidu, même s'il est assez clair.
    rendu.putalpha(ImageChops.multiply(opaque, opaque.filter(ImageFilter.RankFilter(3, 7))))


LICENCE_DESSINS = "CC-BY-SA-4.0"


def verifier_licence(table):
    if table.get("licence") != LICENCE_DESSINS:
        sys.exit(f"{table['planche']} : licence {LICENCE_DESSINS} requise")


def recette_alpha_plein(table):
    seuil = table["alpha_plein"]
    if table.get("modele") != "alpha" or "seuil_alpha" in table or type(seuil) is not int or not 1 <= seuil <= 254:
        sys.exit(f"{table['planche']} : alpha_plein requiert un entier de 1 à 254 et le modèle alpha doux")
    return ["crop", "alpha doux, support à 2 px", "resize BOX avec alpha", "extent+ancre",
            f"alpha_plein : alpha ≥ {seuil} → 255", "atlas json-hash"]


def actualiser_provenance_alpha(nom, table, planche):
    chemin = os.path.join(RACINE, "assets/provenance.json")
    with open(chemin) as fichier:
        provenance = json.load(fichier)
    with open(planche, "rb") as fichier:
        empreinte = hashlib.sha256(fichier.read()).hexdigest()
    atlas = f"public/assets/{nom}.png"
    recette = recette_alpha_plein(table)
    cadres = {
        "sprite-" + e["id"]: {
            "id": "sprite-" + e["id"], "origine": "planche", "planche": table["planche"],
            "planche_sha256": empreinte, "boite": e["boite"], "marge": table["marge"],
            "ancre": e["ancre"], "transformations": recette, "atlas": atlas, "licence": table["licence"],
        }
        for e in table["elements"]
    }
    # Préserve la position des cadres déjà recensés et ajoute les nouveaux dans l'ordre de la table.
    provenance["assets"] = [
        cadres.pop(e["id"]) if e["atlas"] == atlas and e["id"] in cadres else e
        for e in provenance["assets"] if e["atlas"] != atlas or e["id"] in cadres
    ] + list(cadres.values())
    with open(chemin, "w") as fichier:
        json.dump(provenance, fichier, ensure_ascii=False, indent=1)
        fichier.write("\n")


def manifeste(nom, d, frames, destination, reserves=frozenset()):
    verifier_licence(d)
    anims = d.get("animations", {}); tags = {}
    for k, v in anims.items():
        ids = ["sprite-" + i for i in v["frames"]]
        if ids and all(i in reserves for i in ids):
            continue
        base = k.split("/")[-1].split("-")[0]
        dur = 1000 / v["fps"] if "fps" in v else v.get("duree", DUREES.get(base, 120))
        tags[k] = {"frames": ids, "durations": [dur] * len(ids)}
        manque = [i for i in ids if i not in frames]
        if manque:
            sys.exit(f"{nom}: tag {k} vise des cadres absents {manque}")
    bas = sum(e["ancre"] == "bas" for e in d["elements"]) * 2 >= len(d["elements"])
    m = {"schemaVersion": 1, "id": f"pestouille.{nom}", "source": f"assets/source/{nom}.decoupe.json",
         "atlas": f"public/assets/{nom}.webp", "frames": f"public/assets/{nom}.json", "pixelScale": 1,
         "palette": d["planche"], "status": d["status"],
         "directions": d.get("directions", []), "animations": sorted(tags), "tags": tags,
         "pivot": {"x": 0.5, "y": 1.0 if bas else 0.5}, "cadres": sorted(frames),
         "license": d["licence"]}
    if "alpha_plein" in d:
        m["transformations"] = recette_alpha_plein(d)
    if "variantes" in d:
        m["variantes"] = d["variantes"]
    with open(destination, "w") as fichier:
        json.dump(m, fichier, ensure_ascii=False, indent=1)


def verifier_planches(dossier):
    e = os.path.join(dossier, "empreintes.sha256")
    if not os.path.exists(e):
        return
    for l in open(e):
        h, f = l.split(maxsplit=1); f = f.strip().lstrip("*")
        if os.path.exists(os.path.join(dossier, f)) and hashlib.sha256(open(os.path.join(dossier, f), "rb").read()).hexdigest() != h:
            sys.exit(f"empreinte fausse : {f}")


# WebP livré (ADR 0009) : VP8L quasi sans perte, mesuré contre la planche par verifier-decoupe.py (seuil 0,02).
# Le PNG oxipng (assets/export/) reste la référence exacte, hors build.
WEBP = ["-lossless", "-m", "6", "-q", "100"]


def encoder_vp8l(png, webp, fidelite):
    subprocess.run(["cwebp", "-quiet", *WEBP, "-near_lossless", str(fidelite), png, "-o", webp], check=True)


def encoder_cadres(png, webp, fidelite, niveaux):
    from PIL import Image

    with open(os.path.splitext(png)[0] + ".json") as fichier:
        cadres = json.load(fichier)["frames"]
    with tempfile.TemporaryDirectory(prefix="webp-cadres-") as tmp:
        temporaire = os.path.join(tmp, "atlas.webp")
        encoder_vp8l(png, temporaire, fidelite)
        with Image.open(temporaire) as image:
            atlas = image.convert("RGBA")
        for niveau in sorted(set(niveaux.values())):
            encoder_vp8l(png, temporaire, niveau)
            with Image.open(temporaire) as image:
                version = image.convert("RGBA")
            for nom, valeur in niveaux.items():
                if valeur == niveau:
                    f = cadres[nom]["frame"]
                    x, y = f["x"], f["y"]
                    boite = (x, y, x + f["w"], y + f["h"])
                    atlas.paste(version.crop(boite), (x, y))
        assemble = os.path.join(tmp, "atlas.png")
        atlas.save(assemble)
        encoder_vp8l(assemble, webp, 100)


def encoder_webp(png, webp, table):
    verifier_licence(table)
    if not shutil.which("cwebp"):
        sys.exit("cwebp introuvable")
    # Un JPEG détouré garde l’encodage sans perte par défaut pour préserver ses contours.
    defaut = "100" if table.get("modele") == "noir-jpeg" else os.environ.get("NEAR_LOSSLESS", "40")
    fidelite = table.get("webp_near_lossless", defaut)
    niveaux = table.get("webp_fidelite_cadres")
    if niveaux:
        encoder_cadres(png, webp, fidelite, niveaux)
    else:
        encoder_vp8l(png, webp, fidelite)
    if os.path.getsize(webp) >= os.path.getsize(png):
        sys.exit(f"{webp} : WebP plus lourd que le PNG")


def emballer(nom, sprites, dossier):
    subprocess.run([ASEPRITE, "-b", *sprites, "--sheet-pack", "--sheet", f"{nom}.png", "--data", f"{nom}.json",
                    "--format", "json-hash", "--filename-format", "{title}"], cwd=dossier, check=True, capture_output=True)


def ajouter_sous_cadres(nom, elements, sprites, sortie, donnees, cadres):
    from PIL import Image

    sources = {e["id"]: e for e in elements}
    with Image.open(os.path.join(sortie, f"{nom}.png")) as image:
        atlas = image.convert("RGBA")
    for e in cadres:
        parent = sources[e["partage_cadre"]]
        f = donnees["frames"][f"sprite-{parent['id']}"]
        w, h, x, y = e["boite"]
        _, _, px, py = parent["boite"]
        rect = f["frame"]
        dx, dy = x - px, y - py
        ax, ay = rect["x"] + dx, rect["y"] + dy
        id = f"sprite-{e['id']}"
        with Image.open(os.path.join(sprites, f"{id}.png")) as image:
            if (dx < 0 or dy < 0 or dx + w > rect["w"] or dy + h > rect["h"]
                    or image.size != (w, h)
                    or image.convert("RGBA").tobytes() != atlas.crop((ax, ay, ax + w, ay + h)).tobytes()):
                sys.exit(f"{nom}/{id} : la découpe doit être identique aux pixels du cadre partagé")
        taille = {"w": w, "h": h}
        donnees["frames"][id] = dict(f, frame={"x": ax, "y": ay, **taille},
                                    spriteSourceSize={"x": 0, "y": 0, **taille}, sourceSize=taille)


def livrer(nom, table):
    png = os.path.join(EXPORT, f"{nom}.png")
    cadres = os.path.join(EXPORT, f"{nom}.json")
    webp = os.path.join(SORTIE, f"{nom}.webp")
    frames = json.load(open(cadres))["frames"]
    reserves = {"sprite-" + e["id"] for e in table["elements"] if e.get("livre") is False}
    if not reserves:
        encoder_webp(png, webp, table)
        shutil.copyfile(cadres, os.path.join(SORTIE, f"{nom}.json"))
        shutil.copyfile(os.path.join(EXPORT, f"{nom}.manifest.json"), os.path.join(MANIF, f"{nom}.json"))
        return
    with tempfile.TemporaryDirectory(prefix=f"livraison-{nom}-") as tmp:
        sprites = []
        for id, cadre in sorted(frames.items()):
            if id in reserves:
                continue
            f = cadre["frame"]
            dst = os.path.join(tmp, id + ".png")
            subprocess.run(["magick", png, "-crop", "{w}x{h}+{x}+{y}".format(**f), "+repage", f"PNG32:{dst}"], check=True)
            sprites.append(dst)
        emballer(nom, sprites, tmp)
        encoder_webp(os.path.join(tmp, f"{nom}.png"), webp, table)
        cadres = os.path.join(tmp, f"{nom}.json")
        manifeste(nom, table, json.load(open(cadres))["frames"], os.path.join(MANIF, f"{nom}.json"), reserves)
        shutil.copyfile(cadres, os.path.join(SORTIE, f"{nom}.json"))


def main(args):
    if args[:1] == ["--rembg"]:
        return detourer(json.load(open(args[1])))
    if args[:1] == ["--webp"]:   # ré-encode seulement les WebP depuis les PNG d'atlas existants
        for png in sorted(glob.glob(os.path.join(EXPORT, "*.png"))):
            nom = os.path.basename(png)[:-4]
            if len(args) == 1 or nom in args[1:]:
                webp = os.path.join(SORTIE, nom + ".webp")
                with open(os.path.join(SOURCE, nom + ".decoupe.json")) as table:
                    d = json.load(table)
                if any(e.get("livre") is False for e in d["elements"]):
                    livrer(nom, d)
                else:
                    encoder_webp(png, webp, d)
                print(f"{nom}.webp : {os.path.getsize(webp)} o")
        return
    planches = os.environ.get("PLANCHES")
    if args[:1] == ["--planches"]:
        planches, args = args[1], args[2:]
    if not planches:
        sys.exit(__doc__)
    verifier_planches(planches)
    for p in (SORTIE, MANIF, EXPORT):
        os.makedirs(p, exist_ok=True)
    tables = sorted(glob.glob(os.path.join(SOURCE, "*.decoupe.json")))
    if args:
        tables = [t for t in tables if os.path.basename(t).split(".")[0] in args]
    py = None
    for t in tables:
        nom = os.path.basename(t).split(".")[0]; d = json.load(open(t)); P = chemin_planche(planches, d["planche"])
        verifier_licence(d)
        if "alpha_plein" in d:
            recette_alpha_plein(d)
        tmp = tempfile.mkdtemp(prefix=f"decoupe-{nom}-"); norm, spr = os.path.join(tmp, "norm"), os.path.join(tmp, "sprites")
        os.makedirs(norm); os.makedirs(spr); travaux = []
        for e in d["elements"]:
            n, s = os.path.join(norm, f"sprite-{e['id']}.png"), os.path.join(spr, f"sprite-{e['id']}.png")
            if d.get("modele") == "noir-jpeg":
                rendu = projeter_noir_jpeg(P, e, d, seuil=36, garder_noirs_internes=True)
                nettoyer_contour_opaque(rendu)
                rendu.save(s)
                continue
            if d.get("modele") == "alpha":
                rendu = projeter_alpha(P, e, d)
                if "seuil_alpha" in d:
                    nettoyer_contour_opaque(rendu)
                rendu.save(s)
                continue
            if e.get("effacements"):   # dérivé déclaré : planche retouchée dans le dossier temporaire, jamais en place
                pe = os.path.join(tmp, f"planche-{e['id']}.png"); effacer(P, e["effacements"], pe); normaliser(pe, e, d, n)
            else:
                normaliser(P, e, d, n)
            if e.get("detoure", d.get("detoure", False)):
                travaux.append([n, s, e.get("modele", d.get("modele", "u2netp")), int(e.get("erosion", d.get("erosion", 0))),
                                bool(e.get("unique", d.get("unique", False)))])
            else:   # non détouré : l'alpha de la planche est gardé tel quel (fonds, panneaux, planche à vraie transparence)
                shutil.copy(n, s)
        if travaux:
            py = py or rembg_py(); j = os.path.join(tmp, "travaux.json"); json.dump(travaux, open(j, "w"))
            subprocess.run(["nice", "-n", "10", py, os.path.abspath(__file__), "--rembg", j], check=True)
        sous_cadres = [e for e in d["elements"] if "partage_cadre" in e]
        sous_cadres_png = {f"sprite-{e['id']}.png" for e in sous_cadres}
        sprites = sorted(s for s in glob.glob(os.path.join(spr, "sprite-*.png")) if os.path.basename(s) not in sous_cadres_png)
        emballer(nom, sprites, EXPORT)
        chemin_cadres = os.path.join(EXPORT, f"{nom}.json")
        with open(chemin_cadres) as fichier:
            donnees = json.load(fichier)
        if sous_cadres:
            ajouter_sous_cadres(nom, d["elements"], spr, EXPORT, donnees, sous_cadres)
            with open(chemin_cadres, "w") as fichier:
                json.dump(donnees, fichier, ensure_ascii=False, indent=1)
                fichier.write("\n")
        png = os.path.join(EXPORT, f"{nom}.png")
        if os.environ.get("OXIPNG", "1") != "0":
            options = ["--nc"] if P.endswith(".svg") else []
            subprocess.run(["oxipng", "-q", "-o", "4", "--strip", "safe", *options, png], check=True)
        frames = donnees["frames"]
        if set(frames) != {"sprite-" + e["id"] for e in d["elements"]}:
            sys.exit(f"{nom}: les cadres de référence ne correspondent pas à la table")
        manifeste(nom, d, frames, os.path.join(EXPORT, f"{nom}.manifest.json"))
        livrer(nom, d)
        if "alpha_plein" in d:
            actualiser_provenance_alpha(nom, d, P)
        if os.environ.get("GARDER"):
            dst = os.path.join(os.environ["GARDER"], nom); shutil.rmtree(dst, ignore_errors=True); shutil.copytree(spr, dst)
        shutil.rmtree(tmp)
        print(f"{nom}: {len(frames)} cadres -> assets/export/{nom}.png")


if __name__ == "__main__":
    main(sys.argv[1:])
