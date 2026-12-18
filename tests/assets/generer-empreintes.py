#!/usr/bin/env python3
"""Empreintes des planches pour tests/unit/assets-planches.test.ts.

  PLANCHES=<dossier des planches> python3 tests/assets/generer-empreintes.py
  python3 tests/assets/generer-empreintes.py --atlas phalene
  python3 tests/assets/generer-empreintes.py --atlas cartes/personnages-village
  PLANCHES=<dossier des planches> python3 tests/assets/generer-empreintes.py --atlas cartes/tuiles-village

Les planches restent hors du dépôt (AGENTS.md). Ce script les relit une fois, refait pour chaque élément des tables
`assets/source/*.decoupe.json` le recadrage de la chaîne (`normaliser` et `effacer` de tools/assets/decouper.py, sans
détourage) et relève, en des points où le cadre est opaque, la couleur de la PLANCHE. Le test compare ces
couleurs au WebP livré ou au PNG de référence pour les cadres réservés : un cadre redessiné, décalé ou pris ailleurs dans la planche n'y correspond plus.
Pour les éléments de marque, il relève la palette de la zone remplacée (16 couleurs, coupe médiane des pixels opaques,
comme le contrôle de style des planches) et une grille de luminance 8×8 de cette zone.
Écrit tests/assets/empreintes-planches.json. Vérifie l'empreinte SHA-256 de chaque planche contre la provenance.
"""
import glob, hashlib, importlib.util, json, os, sys, tempfile
sys.dont_write_bytecode = True
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location("decouper", os.path.join(RACINE, "tools/assets/decouper.py"))
decouper = importlib.util.module_from_spec(spec); spec.loader.exec_module(decouper)
POINTS = 24


def sha(f):
    return hashlib.sha256(open(f, "rb").read()).hexdigest()


def coupe_mediane(pixels, n=16):
    boites = [list(pixels)] if pixels else []
    while len(boites) < n:
        choix = [(i, k, max(p[k] for p in b) - min(p[k] for p in b)) for i, b in enumerate(boites) if len(b) > 1 for k in range(3)]
        i, k, e = max(choix, key=lambda x: x[2], default=(None, None, 0))
        if i is None or e == 0:
            break
        b = sorted(boites.pop(i), key=lambda p: p[k]); m = len(b) // 2
        boites += [b[:m], b[m:]]
    return [[round(sum(p[k] for p in b) / len(b), 1) for k in range(3)] for b in boites]


def grille(im, n=8):
    g = im.convert("RGBA")
    fond = Image.new("RGBA", g.size, (128, 128, 128, 255)); fond.alpha_composite(g)
    return [round(v / 255, 4) for v in fond.convert("L").resize((n, n), Image.BOX).tobytes()]


def empreintes_pave(planches, prov):
    # Repart de la planche hors dépôt, indépendamment du PNG échantillon et de l’atlas livré.
    spec = importlib.util.spec_from_file_location("village", os.path.join(RACINE, "tools/tuiles/village.py"))
    village = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(village)
    p = next(p for p in prov if p["id"] == "palette-village-pave")
    path = decouper.chemin_planche(planches, p["planche"])
    if sha(path) != p["planche_sha256"]:
        sys.exit("maquette du pavé différente de la provenance")
    with Image.open(path) as image:
        source = image.convert("RGBA").crop(p["boite"])
    return {"source": hashlib.sha256(source.tobytes()).hexdigest(),
            "tuiles": [hashlib.sha256(village.pave_decoupe(source, i).convert("RGB").tobytes()).hexdigest()
                       for i in range(village.VARIANTES["pave"])]}


def empreinte_personnages():
    # Identité des cadres indépendante de leur placement et de la compression de l'atlas.
    base = os.path.join(RACINE, "public/assets/cartes/personnages-village")
    cadres = json.load(open(base + ".json"))["frames"]
    h = hashlib.sha256()
    with Image.open(base + ".png") as image:
        for nom, cadre in sorted(cadres.items()):
            f = cadre["frame"]
            x, y, w, hauteur = (f[k] for k in ("x", "y", "w", "h"))
            h.update(f"{nom}:{w}x{hauteur}\n".encode())
            h.update(image.crop((x, y, x + w, y + hauteur)).convert("RGBA").tobytes())
    return h.hexdigest()


def main():
    # Un seul atlas peut être reconstruit quand les autres planches sont hors dépôt.
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--atlas", help="Actualiser uniquement les cadres de cet atlas")
    cible = parser.parse_args().atlas
    planches = os.environ.get("PLANCHES", "")
    if not cible and not planches:
        sys.exit(__doc__)
    fichier = os.path.join(RACINE, "tests/assets/empreintes-planches.json")
    prov = json.load(open(os.path.join(RACINE, "assets/provenance.json")))["assets"]
    attendues = {p["planche"]: p["planche_sha256"] for p in prov if p.get("planche")}
    if cible:
        ancienne = json.load(open(fichier))
        if cible in ("cartes/tuiles-village", "cartes/personnages-village"):
            if cible == "cartes/tuiles-village":
                ancienne["pave"] = empreintes_pave(planches, prov)
            else:
                ancienne["personnages"] = empreinte_personnages()
            json.dump(ancienne, open(fichier, "w"), ensure_ascii=False, separators=(",", ":"))
            return
        attendues_village = {p["planche"]: p["planche_sha256"] for p in prov if p["origine"] == "village en tuiles"}
        noms = {p["planche"] for p in prov if p["atlas"] == f"public/assets/{cible}.png"}
        if not noms:
            sys.exit(f"atlas inconnu : {cible}")
        attendues = {nom: h for nom, h in attendues.items() if nom in noms}
    for nom, h in attendues.items():
        if sha(decouper.chemin_planche(planches, nom)) != h:
            sys.exit(f"planche {nom} : empreinte différente de la provenance")
    sortie = {"schema": "empreintes-planches/1", "points": POINTS, "planches": attendues, "cadres": [], "marques": []}
    for t in sorted(glob.glob(os.path.join(RACINE, "assets/source/*.decoupe.json"))):
        cle = os.path.basename(t).split(".")[0]
        if cible and cle != cible:
            continue
        d = json.load(open(t)); P = decouper.chemin_planche(planches, d["planche"])
        sheet = json.load(open(os.path.join(RACINE, f"public/assets/{cle}.json")))["frames"]
        atlas = Image.open(os.path.join(RACINE, f"public/assets/{cle}.webp")).convert("RGBA")
        reserves = any(e.get("livre") is False for e in d["elements"])
        reference = Image.open(os.path.join(RACINE, f"assets/export/{cle}.png")).convert("RGBA") if reserves else atlas
        cadres_reference = json.load(open(os.path.join(RACINE, f"assets/export/{cle}.json")))["frames"] if reserves else sheet
        with tempfile.TemporaryDirectory() as tmp:
            for e in d["elements"]:
                n = os.path.join(tmp, "n.png")
                if e.get("effacements"):
                    pe = os.path.join(tmp, "p.png"); decouper.effacer(P, e["effacements"], pe); decouper.normaliser(pe, e, d, n)
                else:
                    decouper.normaliser(P, e, d, n)
                ref = Image.open(n).convert("RGBA")
                livre = e.get("livre") is not False
                f = (sheet if livre else cadres_reference)[f"sprite-{e['id']}"]["frame"]
                cadre = (atlas if livre else reference).crop((f["x"], f["y"], f["x"] + f["w"], f["y"] + f["h"]))
                if cadre.size != ref.size:
                    sys.exit(f"{cle}/{e['id']} : cadre {cadre.size}, recadrage {ref.size}")
                a, r = cadre.load(), ref.load()
                mesure = {}
                if d.get("modele") == "noir-jpeg":
                    # Aire de référence calculée depuis le JPEG seul, sans lire le masque livré.
                    masque = decouper.projeter_noir_jpeg(P, e, d, seuil=32).getchannel("A")
                    mesure["aire_reference"] = sum(masque.histogram()[128:])
                    # Comparer les couleurs en pleine couverture pour exclure le dé-mélange du fond au bord.
                    plein = decouper.projeter_noir_jpeg(P, e, d, seuil=36).getchannel("A").load()
                elif d.get("modele") == "alpha":
                    masque = ref.getchannel("A")
                    mesure["aire_reference"] = sum(masque.histogram()[128:])
                    plein = masque.load()
                for seuil in (255, 200, 128):
                    pos = [(x, y) for y in range(ref.size[1]) for x in range(ref.size[0])
                           if a[x, y][3] >= seuil and r[x, y][3] >= 242 and
                           (not mesure or plein[x, y] >= (242 if d.get("modele") == "alpha" else 255))]
                    if len(pos) >= POINTS:
                        break
                pas = len(pos) / POINTS
                choisis = [pos[int(i * pas + pas / 2)] for i in range(POINTS)] if len(pos) >= POINTS else pos
                sortie["cadres"].append({"atlas": cle, "id": e["id"], "planche": d["planche"], "boite": e["boite"],
                                         "alpha_min": seuil, "points": [[x, y, *r[x, y][:3]] for x, y in choisis], **mesure})
    if cible:
        if not sortie["cadres"]:
            sys.exit(f"aucun cadre pour {cible}")
        # Le village référence le PNG exporté. Trier comme les noms de fichiers du glob.
        ancienne["planches"].update(attendues)
        png = f"{cible}.png"
        if png in attendues_village:
            ancienne["planches"][png] = attendues_village[png]
        ancienne["cadres"] = sorted([c for c in ancienne["cadres"] if c["atlas"] != cible] + sortie["cadres"],
                                    key=lambda c: c["atlas"] + ".decoupe.json")
        sortie = ancienne
    for p in ([] if cible else prov):
        if p["origine"].startswith("redessiné"):
            w, h, x, y = (int(v) for v in p["boite"].replace("x", "+").split("+"))
            zone = Image.open(os.path.join(planches, p["planche"])).convert("RGBA").crop((x, y, x + w, y + h))
            opaques = [px[:3] for px in getattr(zone, "get_flattened_data", zone.getdata)() if px[3] >= 243]
            sortie["marques"].append({"id": p["id"].removeprefix("sprite-redessine-"), "planche": p["planche"], "boite": p["boite"],
                                      "element": p["element"], "palette": coupe_mediane(opaques), "luminance": grille(zone)})
    if not cible:
        sortie["pave"] = empreintes_pave(planches, prov)
        sortie["personnages"] = empreinte_personnages()
    json.dump(sortie, open(fichier, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(sortie['cadres'])} cadres, {len(sortie['marques'])} éléments de marque")


if __name__ == "__main__":
    main()
