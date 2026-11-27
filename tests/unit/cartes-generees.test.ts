import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appliquerCarte, carteEditable, playableTiledMaps } from '@pestouille/content';
import { decoderCarte, encoderCarte } from '../../apps/web/carte-url';
import { data } from './slice-bot';

// Cartes d'exploration générées par Sturgeon (tools/cartes/sturgeon.py), jugées par le moteur du jeu.
const DOSSIER = 'content/cartes-generees';
const fichiers = readdirSync(DOSSIER).filter(f => f.endsWith('.tmj')).sort();
const lire = (f: string) => JSON.parse(readFileSync(`${DOSSIER}/${f}`, 'utf8')) as {
    properties: { name: string; value: string | number }[]; layers: { data?: number[] }[];
};
const prop = (t: ReturnType<typeof lire>, n: string) => t.properties.find(p => p.name === n)?.value;

describe('cartes générées', () => {
    it('au moins trois cartes, chacune avec sa graine et la version de Sturgeon', () => {
        expect(fichiers.length).toBeGreaterThanOrEqual(3);
        for (const f of fichiers) {
            const t = lire(f);
            expect(prop(t, 'generateur')).toMatch(/^sturgeon-pub@[0-9a-f]{12}$/u);
            expect(Number.isInteger(prop(t, 'graine'))).toBe(true);
        }
    });

    it.each(fichiers)('%s : le moteur du jeu l’accepte, aller-retour Tiled sans perte', f => {
        const t = lire(f);
        const base = String(prop(t, 'base'));
        const { lignes } = carteEditable(base, t);
        const { data: jeu, tiled } = appliquerCarte(data, { nom: String(prop(t, 'nom')), base, lignes });
        expect(jeu.maps?.[base]?.terrain).toEqual(lignes.map(l => l.replace(/-/gu, '.')));
        expect(tiled[base]!.layers[0].data).toEqual(t.layers[0]!.data);
        expect(tiled[base]!.layers[1].data).toEqual(t.layers[1]!.data);
        expect(lignes).not.toEqual(carteEditable(base).lignes);
        // Chaque mur est listé pour le rendu ; ceux absents de l'illustration du lieu portent `ajoute`.
        const murs = lignes.join('').split('').filter(c => c === '#').length;
        const ajoutes = lignes.join('').split('').filter((c, i) => c === '#' && !playableTiledMaps[base]!.layers[1].data[i]).length;
        type Obstacle = { properties?: { name: string; value: unknown }[] };
        const obstacles = (tiled[base]!.layers as unknown as { name: string; objects?: Obstacle[] }[]).find(l => l.name === 'obstacles');
        expect(ajoutes).toBeGreaterThan(0);
        expect(obstacles?.objects).toHaveLength(murs);
        expect(obstacles?.objects?.filter(o => o.properties?.find(p => p.name === 'ajoute')?.value === true)).toHaveLength(ajoutes);
    });

    it('l’index de l’éditeur reprend le relief de chaque .tmj', () => {
        const index = JSON.parse(readFileSync('apps/web/pilote-cartes.json', 'utf8')) as { fichier: string; base: string; lignes: string[] }[];
        expect(index.map(e => e.fichier).sort()).toEqual(fichiers);
        for (const e of index) expect(e.lignes).toEqual(carteEditable(e.base, lire(e.fichier)).lignes);
    });

    it('cartes toutes différentes les unes des autres', () => {
        const empreintes = new Set(fichiers.map(f => JSON.stringify(lire(f).layers[1]!.data)));
        expect(empreintes.size).toBe(fichiers.length);
    });
});

describe('juge : le moteur refuse une carte injouable', () => {
    const base = 'village_lucioles_overworld';
    const origine = carteEditable(base);
    const lieu = data.mapLocations?.['village.forge']?.at ?? { x: 0, y: 0 };

    it('un lieu emmuré est refusé', () => {
        const lignes = origine.lignes.map((l, y) => Array.from(l, (c, x) =>
            origine.fixe[y]![x] === ',' && Math.max(Math.abs(x - lieu.x), Math.abs(y - lieu.y)) === 1 ? '#' : c).join(''));
        expect(() => appliquerCarte(data, { nom: 'témoin', base, lignes })).toThrow(/inaccessible/u);
    });

    it('refuse les murs qui imposent de traverser la place pour atteindre les autres lieux', () => {
        const { lignes } = carteEditable(base, lire('village-1.tmj'));
        lignes[11] = lignes[11]!.slice(0, 16) + '#' + lignes[11]!.slice(17);
        lignes[12] = lignes[12]!.slice(0, 17) + '#' + lignes[12]!.slice(18);
        expect(lignes[13]![16]).toBe('#');
        expect(() => appliquerCarte(data, { nom: 'Variante isolée', base, lignes }))
            .toThrow(/Lieu inaccessible sur la carte éditée/u);
    });

    it('une case fixe modifiée est refusée', () => {
        const lignes = origine.lignes.map((l, y) => y === lieu.y ? l.slice(0, lieu.x) + '#' + l.slice(lieu.x + 1) : l);
        expect(() => appliquerCarte(data, { nom: 'témoin', base, lignes })).toThrow(/case fixe/u);
    });

    it('la carte d’origine reste acceptée et le jeu d’origine intact', () => {
        const avant = structuredClone(data.maps?.[base]);
        expect(() => appliquerCarte(data, { nom: 'origine', base, lignes: origine.lignes })).not.toThrow();
        expect(data.maps?.[base]).toEqual(avant);
        expect(Object.keys(playableTiledMaps)).toContain(base);
    });
});

describe('adresse de la carte éditée', () => {
    it('encode en utf-8 (base64url) : un nom hors latin-1 fait l’aller-retour', () => {
        const carte = { nom: 'Village — variante 1 (retouchée) ✿', base: 'village_lucioles_overworld', graine: 1, lignes: ['#.-'] };
        const code = encoderCarte(carte);
        expect(code).toMatch(/^[A-Za-z0-9_-]+$/u);
        expect(decoderCarte(code)).toEqual(carte);
    });

    it('rejette une adresse illisible', () => {
        expect(decoderCarte('%%%')).toBeUndefined();
        expect(decoderCarte(encoderCarte({ nom: 'x', base: 'y', lignes: [] }).slice(0, 3))).toBeUndefined();
    });
});
