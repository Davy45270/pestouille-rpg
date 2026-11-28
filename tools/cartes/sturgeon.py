#!/usr/bin/env python3
"""Variantes générées des cartes d'exploration, par Sturgeon (MIT, crowdgames/sturgeon-pub), appris des cartes Tiled du jeu.

usage : STURGEON=<clone de sturgeon-pub> python3 tools/cartes/sturgeon.py [--graines 1 2 3 4 5]

1. Les trois cartes Tiled du jeu (content/tiled/*.json) deviennent des niveaux texte : « # » mur (collision),
   « - » chemin, « . » herbe. Sturgeon en apprend les motifs (input2tile, tile2scheme, voisinage nbr-plus).
2. Pour chaque graine, scheme2output génère une carte de la taille du village avec :
   - les cases fixes imposées (bordure, emprises du décor, repères de l'objet « spawn », des lieux et des sorties) ;
   - un chemin prouvé (SAT) entre l'arrivée et chaque repère (jonctions « at » + reach-connect, déplacement maze).
3. Chaque carte est écrite en Tiled JSON (.tmj) dans content/cartes-generees/ : calques sol et collisions recalculés,
   calque des repères repris du village, graine et version de Sturgeon en propriétés.
Le moteur du jeu rejoue ensuite chaque carte (npm run test:levels) : c'est lui le juge, pas ce script.
Déterministe : même graine, même carte (--randomize de Sturgeon).
"""
import argparse
import json
import os
import pathlib
import subprocess
import sys
import tempfile

RACINE = pathlib.Path(__file__).resolve().parents[2]
BASE = "village"                                   # carte de départ du jeu : « Jouer » y place le groupe
TILED = {n: RACINE / f"content/tiled/{n}.json" for n in ("village", "foret", "temple")}
SORTIE = RACINE / "content/cartes-generees"
TUILES_VILLAGE = RACINE / "assets/cartes/tuiles-village.json"
CARTE_ID = "village_lucioles_overworld"


def texte(tiled):
    """Calques sol et collisions → lignes « # - . » (le gid du milieu de chaque famille est le chemin)."""
    sol, coll = tiled["layers"][0]["data"], tiled["layers"][1]["data"]
    w, h = tiled["width"], tiled["height"]
    gids = sorted(set(sol))
    chemins = (set(json.loads(TUILES_VILLAGE.read_text())["paves"]) if tiled["tilesets"][0]["name"] == "village-sol"
               else {gids[1]} if len(gids) == 3 else set())
    return ["".join("#" if coll[y * w + x] else "-" if sol[y * w + x] in chemins else "." for x in range(w)) for y in range(h)]


def reperes(tiled):
    t = tiled["tilewidth"]
    return [(o["type"], o["name"], int(o["x"] // t), int(o["y"] // t)) for o in tiled["layers"][2]["objects"]]


def extremites(tiled):
    """Arrivée du groupe et repère le plus lointain : les deux bouts du chemin que Sturgeon prouve."""
    rep = reperes(tiled)
    spawn = next((x, y) for k, _, x, y in rep if k == "spawn")
    autres = sorted({(x, y) for k, _, x, y in rep if k != "spawn" and (x, y) != spawn})
    return spawn, max(autres, key=lambda p: abs(p[0] - spawn[0]) + abs(p[1] - spawn[1]))


def avec_jonctions(tiled):
    """Niveau d'apprentissage : Sturgeon apprend les tuiles « { » (départ) et « } » (but) de ses exemples."""
    lignes = [list(l) for l in texte(tiled)]
    (sx, sy), (bx, by) = extremites(tiled)
    lignes[sy][sx], lignes[by][bx] = "{", "}"
    return ["".join(l) for l in lignes]


def fixes(tiled):
    """Masque des cases que ni Sturgeon ni l'éditeur ne changent : bordure, emprises du décor, repères."""
    w, h = tiled["width"], tiled["height"]
    lignes = texte(tiled)
    f = [[","] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if x in (0, w - 1) or y in (0, h - 1):
                f[y][x] = lignes[y][x]
    c = tiled["tilewidth"]
    tuiles = json.loads(TUILES_VILLAGE.read_text())
    fixes_sol = set(tuiles["impraticables"]) | {tuiles["gids"]["pont"]}
    for i, gid in enumerate(tiled["layers"][0]["data"]):
        if gid in fixes_sol:
            y, x = divmod(i, w)
            f[y][x] = lignes[y][x]
    for d in tiled["layers"][3]["objects"]:
        for y in range(d["y"] // c, (d["y"] + d["height"]) // c):
            for x in range(d["x"] // c, (d["x"] + d["width"]) // c):
                f[y][x] = "#"
    for _, _, x, y in reperes(tiled):
        f[y][x] = lignes[y][x]
    return ["".join(r) for r in f]


def version_sturgeon(depot):
    r = subprocess.run(["git", "-C", str(depot), "rev-parse", "--short=12", "HEAD"], capture_output=True, text=True)
    return f"sturgeon-pub@{r.stdout.strip() or 'inconnue'}"


def generer(depot, graine, travail, village):
    w, h = village["width"], village["height"]
    masque = fixes(village)
    rep = reperes(village)
    spawn = next((x, y) for k, n, x, y in rep if k == "spawn")
    autres = sorted({(x, y) for k, _, x, y in rep if k != "spawn" and (x, y) != spawn})
    # Chemin prouvé par Sturgeon de l'arrivée (« { ») à la sortie la plus lointaine (« } ») ; les autres repères sont des
    # cases fixes, et le moteur du jeu prouve ensuite qu'ils sont tous atteignables (npm run test:levels).
    loin = max(autres, key=lambda p: abs(p[0] - spawn[0]) + abs(p[1] - spawn[1]))
    jonctions = [("{", spawn), ("}", loin)]
    contrainte = [list(l) for l in masque]
    for _, (x, y) in jonctions:
        contrainte[y][x] = ","
    cst = travail / "fixes.lvl"
    cst.write_text("\n".join("".join(r) for r in contrainte) + "\n")
    sortie = travail / f"carte-{graine}"
    cmd = [sys.executable, "scheme2output.py", "--outfile", str(sortie), "--schemefile", str(travail / "cartes.scheme"),
           "--size", str(h), str(w), "--pattern-hard", "--count-soft", "--randomize", str(graine),
           "--custom", "text-level", str(cst), "hard"]
    for c, (x, y) in jonctions:
        cmd += ["--reach-junction", c, "at", str(y), str(x)]
    cmd += ["--reach-connect", "--src { --dst } --move maze"]
    r = subprocess.run(cmd, cwd=depot, capture_output=True, text=True, env={**os.environ, "STG_MUTE_TIME": "1"})
    lvl = sortie.with_suffix(".lvl")
    if r.returncode or not lvl.is_file():
        sys.exit(f"Sturgeon, graine {graine} : échec\n{r.stdout[-1500:]}\n{r.stderr[-1500:]}")
    lignes = [l for l in lvl.read_text().splitlines() if len(l) == w and not l.startswith("META")]
    base = texte(village)
    # Les jonctions « { } » redeviennent la case d'origine du repère (herbe ou chemin).
    return ["".join(base[y][x] if c in "{}" else c for x, c in enumerate(l)) for y, l in enumerate(lignes)]


def en_tiled(village, lignes, graine, version):
    gids = json.loads(TUILES_VILLAGE.read_text())["gids"]
    t = json.loads(json.dumps(village))
    affectation = {"#": gids["roche"], "-": gids["pave"], ".": gids["herbe"]}
    t["layers"][0]["data"] = [ancien if c == precedent else affectation[c] for c, precedent, ancien in
                               zip("".join(lignes), "".join(texte(village)), village["layers"][0]["data"], strict=True)]
    t["layers"][1]["data"] = [1 if c == "#" else 0 for l in lignes for c in l]
    t["properties"] = [{"name": "base", "type": "string", "value": CARTE_ID},
                       {"name": "graine", "type": "int", "value": graine},
                       {"name": "generateur", "type": "string", "value": version},
                       {"name": "nom", "type": "string", "value": f"Village des Lucioles — variante {graine}"}]
    return t


def main():
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--graines", type=int, nargs="+", default=[1, 2, 3, 4, 5])
    a = p.parse_args()
    depot = pathlib.Path(os.environ.get("STURGEON", ""))
    if not (depot / "scheme2output.py").is_file():
        sys.exit("STURGEON= doit désigner un clone de sturgeon-pub (aucun générateur de repli : no-generator)")
    cartes = {n: json.loads(f.read_text()) for n, f in TILED.items()}
    village = cartes[BASE]
    version = version_sturgeon(depot)
    SORTIE.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        travail = pathlib.Path(d)
        lvls = []
        for n, t in cartes.items():
            f = travail / f"{n}.lvl"
            f.write_text("\n".join(avec_jonctions(t)) + "\n")
            lvls.append(str(f))
        for cmd in ([sys.executable, "input2tile.py", "--outfile", str(travail / "cartes.tile"), "--textfile", *lvls, "--quiet"],
                    [sys.executable, "tile2scheme.py", "--outfile", str(travail / "cartes.scheme"), "--tilefile",
                     str(travail / "cartes.tile"), "--count-divs", "1", "1", "--pattern", "nbr-plus", "--quiet"]):
            subprocess.run(cmd, cwd=depot, check=True, capture_output=True)
        index = []
        for g in a.graines:
            lignes = generer(depot, g, travail, village)
            f = SORTIE / f"village-{g}.tmj"
            tmj = en_tiled(village, lignes, g, version)
            f.write_text(json.dumps(tmj, ensure_ascii=False, indent=1) + "\n")
            props = {p["name"]: p["value"] for p in tmj["properties"]}
            index.append({"fichier": f.name, "nom": props["nom"], "base": CARTE_ID, "graine": g, "generateur": version,
                          "lignes": lignes})
            print(f"{f.relative_to(RACINE)} : {sum(l.count('#') for l in lignes)} murs, {sum(l.count('-') for l in lignes)} chemins")
    # Index léger pour l'éditeur (le relief seul) : le jeu n'embarque pas les .tmj complets (budget du build).
    (RACINE / "apps/web/pilote-cartes.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
