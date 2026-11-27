import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import ts from 'typescript';
import { expect, it } from 'vitest';
import decoupeTuiles from '../../assets/cartes/decoupe.json';
import decoupePlace from '../../assets/source/v2-place-sol.decoupe.json';
import atlasPlace from '../../public/assets/v2-place-sol.json';
import { HERBE_VILLAGE, pixelsHerbeVillage, TAILLE_HERBE_VILLAGE } from '../../packages/renderer-phaser/src/sol';

type Rvb = readonly [number, number, number];

// Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png, village-sol [795, 573, 16, 16].
// Ombre #346f20, base #538c28, lumière #6ea32a.
const palette = {
    ombre: [52, 111, 32],
    base: [83, 140, 40],
    lumiere: [110, 163, 42]
} as const satisfies Record<string, Rvb>;

// La chaîne de découpe assemble les tuiles en une rangée et exporte en PNG24.
function lirePngRvb(fichier: Buffer) {
    expect(fichier.toString('ascii', 12, 16)).toBe('IHDR');
    expect([fichier[24], fichier[25], fichier[28]]).toEqual([8, 2, 0]);
    const largeur = fichier.readUInt32BE(16), hauteur = fichier.readUInt32BE(20);
    const blocs: Buffer[] = [];
    for (let position = 8; position + 12 <= fichier.length;) {
        const longueur = fichier.readUInt32BE(position);
        if (fichier.toString('ascii', position + 4, position + 8) === 'IDAT') {
            blocs.push(fichier.subarray(position + 8, position + 8 + longueur));
        }
        position += longueur + 12;
    }
    const pas = largeur * 3;
    const brut = inflateSync(Buffer.concat(blocs));
    expect(brut.length).toBe((pas + 1) * hauteur);
    const pixels = new Uint8Array(pas * hauteur);
    for (let y = 0; y < hauteur; y++) {
        const ligne = y * (pas + 1);
        const filtre = brut[ligne]!;
        expect(filtre).toBeLessThanOrEqual(4);
        for (let x = 0; x < pas; x++) {
            const i = y * pas + x;
            const a = x >= 3 ? pixels[i - 3]! : 0;
            const b = y > 0 ? pixels[i - pas]! : 0;
            const c = y > 0 && x >= 3 ? pixels[i - pas - 3]! : 0;
            const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
            const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            pixels[i] = brut[ligne + x + 1]! + [0, a, b, (a + b) >> 1, paeth][filtre]!;
        }
    }
    return { largeur, hauteur, pixels };
}

it('[E1589] retrouve les trois verts de la palette dans le feuillage de la tuile source', () => {
    const indice = decoupeTuiles.tuiles.findIndex(tuile => tuile.nom === 'village-sol');
    expect(decoupeTuiles.planche).toBe('Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png');
    expect(decoupeTuiles.tuiles[indice]).toMatchObject({ x: 795, y: 573 });
    const cote = decoupeTuiles.taille;
    expect(cote).toBe(16);
    const { largeur, hauteur, pixels } = lirePngRvb(readFileSync('assets/cartes/tuiles.png'));
    expect([largeur, hauteur]).toEqual([decoupeTuiles.tuiles.length * cote, cote]);
    const verts: Rvb[] = [];
    for (let y = 0; y < cote; y++) {
        for (let x = 0; x < cote; x++) {
            const i = (y * largeur + indice * cote + x) * 3;
            const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
            if (g > r + 10 && r > b + 10 && g > 85 && g < 220) verts.push([r, g, b]);
        }
    }
    expect(verts).toHaveLength(181);
    const luminance = ([r, g, b]: Rvb) => 299 * r + 587 * g + 114 * b;
    verts.sort((a, b) => luminance(a) - luminance(b));
    const centiles = { ombre: 10, base: 30, lumiere: 50 } as const;
    for (const nom of ['ombre', 'base', 'lumiere'] as const) {
        // Rang entier inférieur en base 1, moyenne des onze pixels centrés sur ce rang.
        const rang = Math.floor(verts.length * centiles[nom] / 100);
        const voisins = verts.slice(rang - 6, rang + 5);
        const mesure = palette[nom].map((_, canal) =>
            Math.round(voisins.reduce((somme, pixel) => somme + pixel[canal]!, 0) / voisins.length));
        const ecart = Math.max(...mesure.map((valeur, canal) => Math.abs(valeur - HERBE_VILLAGE[nom][canal]!)));
        expect(ecart, `${nom} mesurée [${mesure.join(',')}], palette du rendu [${HERBE_VILLAGE[nom].join(',')}]`).toBeLessThanOrEqual(2);
    }
});

function distanceCarreeAuSegment(pixel: Rvb, a: Rvb, b: Rvb): number {
    const direction = b.map((valeur, canal) => valeur - a[canal]!);
    const longueurCarree = direction.reduce((somme, valeur) => somme + valeur ** 2, 0);
    const projection = direction.reduce((somme, valeur, canal) => somme + valeur * (pixel[canal]! - a[canal]!), 0);
    const t = Math.min(1, Math.max(0, projection / longueurCarree));
    return pixel.reduce((somme, valeur, canal) => somme + (valeur - a[canal]! - t * direction[canal]!) ** 2, 0);
}

it('[E1589] génère uniquement des pixels opaques sur les deux segments de la palette', () => {
    const cote = TAILLE_HERBE_VILLAGE;
    const pixels = pixelsHerbeVillage(cote, cote);
    expect(pixels).toHaveLength(cote * cote * 4);
    const { ombre, base, lumiere } = palette;
    for (let i = 0; i < pixels.length; i += 4) {
        const pixel: Rvb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
        const distanceCarree = Math.min(distanceCarreeAuSegment(pixel, ombre, base), distanceCarreeAuSegment(pixel, base, lumiere));
        if (pixels[i + 3] !== 255 || distanceCarree > 1.5 ** 2) {
            throw new Error(`Pixel ${i / 4} hors palette ou translucide, RGBA [${pixel.join(',')},${pixels[i + 3]}], distance ${Math.sqrt(distanceCarree)}`);
        }
    }
});

it('[E1589] pose la dalle carrée de la planche sur chaque case pavée du village', () => {
    expect(decoupePlace.planche).toBe('place_village.png');
    expect(decoupePlace.elements.find(element => element.id === 'dalle-carree')?.boite).toEqual([134, 82, 754, 411]);
    expect(atlasPlace.frames).toHaveProperty('sprite-dalle-carree.frame');

    const chemin = 'packages/renderer-phaser/src/view.ts';
    const source = ts.createSourceFile(chemin, readFileSync(chemin, 'utf8'), ts.ScriptTarget.Latest, true);
    const classe = source.statements.filter(ts.isClassDeclaration).find(declaration => declaration.name?.text === 'GameView');
    const methode = classe?.members.filter(ts.isMethodDeclaration).find(declaration => declaration.name.getText() === 'dessinerVillage');
    const variables = methode?.body?.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]);
    const sol = variables?.find(declaration => declaration.name.getText() === 'sol')?.initializer;
    expect(sol?.getText()).toMatch(/^tiled\.getLayer\(['"]sol['"]\)!$/);
    const allees = variables?.find(declaration => declaration.name.getText() === 'allees')?.initializer;
    expect(allees).toBeDefined();
    const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, allees!.getText());
    const jetons: string[] = [];
    while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) jetons.push(scanner.getTokenText());
    const corps = [
        /^sol\.data\.flatMap\(ligne=>ligne\.filter\(tuile=>tuile\.index===TUILE_PAVE\)\.map\(\(\{x,y\}\)=>/,
        /this\.add\.sprite\(bounds\.left\+x\*cellWidth,bounds\.top\+y\*cellHeight,/,
        /['"]v2-place-sol['"],['"]sprite-dalle-carree['"]\)/,
        /(?:\.(?:setCrop|setDisplayOrigin|setScale|setDepth)\([^()]*\))*\)\)$/
    ];
    expect(jetons.join('')).toMatch(new RegExp(corps.map(motif => motif.source).join('')));
});
