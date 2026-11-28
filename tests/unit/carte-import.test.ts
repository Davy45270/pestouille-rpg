import { expect, it, vi } from 'vitest';
import table from '../../assets/cartes/tuiles-village.json';
import { appliquerCarte, carteEditable, playableTiledMaps } from '@pestouille/content/game-data';
import { data } from '../../apps/web/content';
import { lireCarteImportee } from '../../apps/web/carte-import';

const base = 'village_lucioles_overworld';
const origine = playableTiledMaps[base]!;
const limite = 256 * 1024;

function fichier(carte: typeof origine, taille?: number) {
    const json = JSON.stringify(carte);
    const contenu = taille === undefined ? json : json + ' '.repeat(taille - new TextEncoder().encode(json).length);
    return { name: 'village.tmj', size: new TextEncoder().encode(contenu).length, text: vi.fn(() => Promise.resolve(contenu)) };
}

it('[E135] T01 refuse un fichier trop volumineux avant de lire son texte', async () => {
    const entree = fichier(origine, limite + 1);
    const resultat = await lireCarteImportee(entree, base, data).catch((erreur: unknown) => erreur);
    expect(entree.text).not.toHaveBeenCalled();
    expect(resultat).toBeInstanceOf(Error);
    expect(resultat).toHaveProperty('message', expect.stringMatching(/256 Kio/u));
});

it('[E135] T02 accepte un fichier valide de taille exactement égale à la limite', async () => {
    const entree = fichier(origine, limite);
    expect(entree.size).toBe(limite);
    await expect(lireCarteImportee(entree, base, data)).resolves.toEqual({ nom: 'village', lignes: carteEditable(base).lignes });
});

it('T03 refuse une carte privée de sa dernière rangée', async () => {
    const carte = structuredClone(origine);
    carte.height--;
    for (const calque of [carte.layers[0], carte.layers[1]]) {
        calque.height--;
        calque.data = calque.data.slice(0, -carte.width);
    }
    await expect(lireCarteImportee(fichier(carte), base, data)).rejects.toThrow(/taille/u);
});

it('T04 refuse une carte privée de sa dernière colonne', async () => {
    const carte = structuredClone(origine);
    carte.width--;
    for (const calque of [carte.layers[0], carte.layers[1]]) {
        calque.width--;
        calque.data = calque.data.filter((_, i) => (i + 1) % origine.width !== 0);
    }
    await expect(lireCarteImportee(fichier(carte), base, data)).rejects.toThrow(/taille/u);
});

it('T05 importe le village et une retouche libre que le jeu peut lancer et exporter', async () => {
    const { fixe, lignes } = carteEditable(base);
    const y = lignes.findIndex((ligne, j) => Array.from(ligne).some((c, x) => c === '.' && fixe[j]![x] === ','));
    const x = Array.from(lignes[y]!).findIndex((c, i) => c === '.' && fixe[y]![i] === ',');
    const carte = structuredClone(origine);
    const chemin = table.gids.pave;
    carte.layers[0].data[y * carte.width + x] = chemin;
    const retouche = [...lignes];
    retouche[y] = lignes[y]!.slice(0, x) + '-' + lignes[y]!.slice(x + 1);
    for (const [entree, attendu] of [[origine, lignes], [carte, retouche]] as const) {
        const importee = await lireCarteImportee(fichier(entree), base, data);
        expect(importee).toEqual({ nom: 'village', lignes: attendu });
        expect(() => appliquerCarte(data, { ...importee, base })).not.toThrow();
    }
});

it('refuse de remplacer le chemin du point de départ du village par de l’herbe', async () => {
    const carte = structuredClone(origine);
    const depart = carte.layers[2].objects.find(objet => objet.type === 'spawn')!;
    const x = depart.x / carte.tilewidth, y = depart.y / carte.tileheight;
    expect(carteEditable(base).fixe[y]![x]).toBe('-');
    const herbe = Math.min(...carte.layers[0].data);
    carte.layers[0].data[y * carte.width + x] = herbe;
    await expect(lireCarteImportee(fichier(carte), base, data)).rejects.toThrow(/case fixe/u);
});

it('[editeur] importe un export dont le tileset est à côté du fichier de carte', async () => {
    const carte = structuredClone(origine);
    carte.tilesets[0].image = 'tuiles.png';
    await expect(lireCarteImportee(fichier(carte), base, data)).resolves.toEqual({ nom: 'village', lignes: carteEditable(base).lignes });
    expect(() => carteEditable(base, carte)).toThrow(/tilesets\/0\/image/u);
    carte.tilesets[0].image = 'autre/tuiles.png';
    await expect(lireCarteImportee(fichier(carte), base, data)).rejects.toThrow(/tilesets\/0\/image/u);
});

it('importe le nom et la graine de la carte au lieu du nom du fichier', async () => {
    const carte = {
        ...origine, properties: [
            { name: 'nom', type: 'string', value: 'Village réinventé' },
            { name: 'graine', type: 'int', value: 0 }
        ]
    };
    await expect(lireCarteImportee(fichier(carte), base, data))
        .resolves.toEqual({ nom: 'Village réinventé', graine: 0, lignes: carteEditable(base).lignes });
});
