import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import table from '../../assets/cartes/tuiles-village.json';
import carte from '../../content/tiled/village.json';
import { readTiledMap } from '../../packages/content/src/tiled-map';
import { decodePng, type Rgba } from './png';

const verts = [0x2c6e3d, 0x6ba837, 0x77c51a, 0x98d00e];
const pave = readFileSync('tools/tuiles/palettes/pave.png');
const atlas = decodePng(readFileSync('public/assets/cartes/tuiles-village.png'));
const { layers: [sol, relief, , , decors] } = readTiledMap(carte);
const pleins = [table.gids.pave, table.gids['pave-v1'], table.gids['pave-v2']];
const terrain = readFileSync('tools/tuiles/sol-village.txt', 'utf8').trim().split('\n');
const sha = (data: ArrayLike<number>) => createHash('sha256').update(Buffer.from(data)).digest('hex');

function couleur({ width, data }: Rgba, x: number, y: number) {
    const j = 4 * (y * width + x);
    if (data[j + 3] !== 255) throw new Error(`Pixel translucide en ${x},${y}`);
    return data[j]! * 65536 + data[j + 1]! * 256 + data[j + 2]!;
}
const pixel = (gid: number, x: number, y: number) => couleur(atlas, (gid - 1) * 16 + x, y);
const pixels = (gid: number) => Array.from({ length: 256 }, (_, i) => pixel(gid, i % 16, i >> 4));

it('relie le pavé livré à la découpe et à la réduction de la maquette de David', () => {
    const planche = 'Pestouille_RPG_Maquette_01_Exploration_Combat.png';
    const boite = [838, 725, 870, 748];
    const { assets } = JSON.parse(readFileSync('assets/provenance.json', 'utf8')) as { assets: { id: string; transformations: string[] }[] };
    type Preuve = { planches: Record<string, string>; pave: { source: string; tuiles: string[] } };
    const preuve = JSON.parse(readFileSync('tests/assets/empreintes-planches.json', 'utf8')) as Preuve;
    for (const id of ['palette-village-pave', ...Object.keys(table.gids).filter(n => n.startsWith('pave')).map(n => 'sprite-' + n)]) {
        const origine = assets.find(a => a.id === id);
        expect(origine, id).toMatchObject({
            planche, boite, planche_sha256: preuve.planches[planche], echantillon_sha256: sha(pave),
        });
        expect(origine?.transformations).toEqual(expect.arrayContaining(['crop', 'Lanczos 16 × 16']));
    }
    expect(sha(decodePng(pave).data)).toBe(preuve.pave.source);
    expect(pleins.map(gid => sha(pixels(gid).flatMap(c => [c >> 16, c >> 8 & 255, c & 255])))).toEqual(preuve.pave.tuiles);
});

it('[E1589] garde les quatre verts de la planche et six tons du pavé, du joint au reflet', () => {
    const source = decodePng(pave);
    const palette = new Set(Array.from({ length: source.width * source.height }, (_, i) => couleur(source, i % source.width, Math.floor(i / source.width))));
    const tons = new Set(pixels(table.gids.pave));
    expect(tons.size).toBe(6);
    for (const c of tons) expect(palette.has(c)).toBe(true);
    const herbes = Object.entries(table.gids).filter(([nom]) => nom.startsWith('herbe')).map(([, gid]) => gid);
    expect(herbes).toHaveLength(4);
    expect(atlas.height).toBe(16);
    for (const gid of [...herbes, ...table.paves]) {
        const couleurs = new Set(pixels(gid));
        for (const c of couleurs) expect(verts.includes(c) || (table.paves.includes(gid) && tons.has(c)), String(gid)).toBe(true);
        if (pleins.includes(gid)) expect(couleurs).toEqual(tons);
    }
    expect(sol.data).toEqual(expect.arrayContaining([...herbes, ...pleins]));
    for (const [i, gid] of sol.data.entries()) {
        if (terrain[Math.floor(i / carte.width)]![i % carte.width] === '.') expect(herbes).toContain(gid);
    }
});

it('raccorde les deux axes entre toutes les variantes de pavé', () => {
    for (const a of pleins) for (const b of pleins) for (let i = 0; i < 16; i++) {
        expect(pixel(a, i, 15)).toBe(pixel(b, i, 0));
        expect(pixel(a, 15, i)).toBe(pixel(b, 0, i));
    }
});

it('prolonge le relief et les reflets entre pavés voisins sur toute la carte', () => {
    for (const [i, gid] of sol.data.entries()) {
        if (!table.paves.includes(gid)) continue;
        const est = sol.data[i + 1]!, sud = sol.data[i + carte.width]!;
        for (let k = 0; k < 16; k++) {
            if (i % carte.width < carte.width - 1 && table.paves.includes(est)) expect(pixel(gid, 15, k)).toBe(pixel(est, 0, k));
            if (table.paves.includes(sud)) expect(pixel(gid, k, 15)).toBe(pixel(sud, k, 0));
        }
    }
});

it('place les liserés, angles rentrants et saillants au contact de l’herbe', () => {
    const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
    const noms = new Map<number, string>(Object.entries(table.gids).map(([nom, gid]) => [gid, nom]));
    const ombre = 0xa45631;
    for (const [y, ligne] of terrain.entries()) for (const [x, signe] of ligne.split('').entries()) {
        if (signe !== '+') continue;
        const herbe = (dx: number, dy: number) => ['.', 'X'].includes(terrain[y + dy]?.[x + dx] ?? '');
        const gid = sol.data[y * carte.width + x]!;
        expect(table.paves).toContain(gid);
        let masque = 0;
        for (const [i, [dx, dy]] of directions.entries()) {
            const [ex, ey] = directions[(i + 1) % 4]!;
            const bord = herbe(dx, dy), voisin = herbe(ex, ey);
            const coin = !bord && !voisin && herbe(dx + ex, dy + ey);
            if (bord) masque |= 1 << i;
            if (coin) masque |= 16 << i;
            const cote = (d: number, retrait: number) => d > 0 ? 15 - retrait : retrait;
            const lire = (a: number, b: number) => pixel(gid, cote(dx || ex, dx ? a : b), cote(dy || ey, dy ? a : b));
            expect(verts.includes(lire(0, 7))).toBe(bord);
            if (bord) expect([lire(1, 7), lire(2, 7)]).toContain(ombre);
            expect(verts.includes(lire(0, 0))).toBe(bord || voisin || coin);
            if (bord && voisin) expect(verts.includes(lire(3, 3))).toBe(true);
            if (coin) expect(lire(1, 1)).toBe(ombre);
        }
        expect(noms.get(gid)!.replace(/-v\d+$/, '')).toBe(masque ? `pave-bord-${masque}` : 'pave');
    }
});

function luminance(c: number) {
    const canal = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
    return .2126 * canal((c >> 16) / 255) + .7152 * canal((c >> 8 & 255) / 255) + .0722 * canal((c & 255) / 255);
}

it.each(['pestouille', 'lila', 'borin', 'nox'])('préserve le contraste de chaque cadre de %s sur les trois pavés', nom => {
    const base = 'public/assets/cartes/personnages-village';
    const image = decodePng(readFileSync(base + '.png'));
    type Cadre = { personnage: string; frame: { x: number; y: number; w: number; h: number } };
    const { frames } = JSON.parse(readFileSync(base + '.json', 'utf8')) as { frames: Record<string, Cadre> };
    const cadres = Object.values(frames).filter(f => f.personnage === nom);
    expect(cadres.length).toBeGreaterThan(0);
    // Le plus clair des trois anciens pavés (avant la découpe) donne le rapport le plus exigeant.
    const ancien = .5786411339817632;
    for (const gid of pleins) {
        const fond = pixels(gid).reduce((s, c) => s + luminance(c), 0) / 256;
        expect(fond).toBeLessThan(.62);
        for (const { frame: f } of cadres) {
            let somme = 0, n = 0;
            for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) {
                if (image.data[4 * (y * image.width + x) + 3] !== 255) continue;
                somme += luminance(couleur(image, x, y));
                n++;
            }
            const sujet = somme / n;
            const rapport = (fond + .05) / (sujet + .05);
            expect(rapport).toBeGreaterThanOrEqual(Math.max(1.73, (ancien + .05) / (sujet + .05)));
        }
    }
});

it('conserve la dalle carrée décorative sur une case libre du calque de sol', () => {
    const dalle = decors!.objects.find(o => o.name === 'dalle-carree')!;
    expect(dalle.properties).toContainEqual(expect.objectContaining({ name: 'plan', value: 'sol' }));
    expect(relief.data[(dalle.y / 16 - 1) * carte.width + dalle.x / 16]).toBe(0);
});

it('[E1589] les 143 cases d’allée pointent dans l’atlas livré vers des découpes de la maquette', () => {
    const source = 'Pestouille_RPG_Maquette_01_Exploration_Combat.png';
    const { assets } = JSON.parse(readFileSync('assets/provenance.json', 'utf8')) as { assets: { id: string; atlas: string; transformations: string[] }[] };
    const { frames } = JSON.parse(readFileSync('public/assets/cartes/tuiles-village.json', 'utf8')) as {
        frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>
    };
    const tuiles = carte.tilesets[0]!;
    expect(tuiles.image).toBe('../../assets/cartes/tuiles-village.png');
    const allees = sol.data.filter((_, i) => terrain[Math.floor(i / carte.width)]![i % carte.width] === '+');
    expect(allees).toHaveLength(143);
    for (const gid of new Set(allees)) {
        const x = (gid - tuiles.firstgid) * tuiles.tilewidth;
        const ids = Object.keys(frames).filter(id => frames[id]!.frame.x === x);
        expect(ids, String(gid)).toHaveLength(1);
        const id = ids[0]!;
        expect(id).toMatch(/^sprite-pave(?:-|$)/);
        expect(frames[id]!.frame).toEqual({ x, y: 0, w: 16, h: 16 });
        const origine = assets.find(a => a.id === id && a.atlas === 'public/assets/cartes/tuiles-village.png');
        expect(origine).toMatchObject({ planche: source, boite: [838, 725, 870, 748], echantillon_sha256: sha(pave) });
        expect(origine?.transformations).toEqual(expect.arrayContaining(['crop', 'Lanczos 16 × 16']));
    }
});
