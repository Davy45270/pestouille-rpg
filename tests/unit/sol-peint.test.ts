import { readFileSync } from 'node:fs';
import { playableTiledMaps } from '@pestouille/content';
import { describe, expect, it } from 'vitest';
import { data } from '../../apps/web/content';
import { regionOf } from '../../packages/renderer-phaser/src/layout';
import { CARTES_EN_TUILES, caseHorsSolTemple, casesHorsSolPeint, casesHorsSolTuiles, DECOR_TEMPLE, decorTemple, PALETTE_TEMPLE, recolorer, solPeint, TUILE_TEMPLE_MUR, tuilesInterieur } from '../../packages/renderer-phaser/src/sol';
import { explorationBackground } from '../../packages/renderer-phaser/src/sprites';

// Règle C0 (relecture P12 du 26/11 ; décision David 26/11, bouton : « Façade = entrée ») : on ne marche jamais sur un
// bâtiment. Aucune case praticable ne tombe sur une zone peinte en mur ; à l'intérieur en tuiles, la case murale est
// une tuile de mur et la case praticable une tuile de sol.

const fonds = JSON.parse(readFileSync('assets/export/m01-fonds.json', 'utf8')) as { frames: Record<string, { frame: { w: number; h: number } }> };
const cadre = (fond: string) => {
    const { w, h } = fonds.frames[`sprite-${fond}`]!.frame;
    return { width: w, height: h };
};
const sol = (id: string) => (playableTiledMaps[id]!.layers[0] as { data: number[] }).data;
const maps = Object.values(data.maps!);
const fondDe = (mapId: string) => {
    const lieu = Object.entries(data.mapLocations!).find(([, l]) => l.mapId === mapId)?.[0];
    return lieu ? explorationBackground(regionOf(lieu)) : undefined;
};

describe('C0 : le sol praticable est du sol dessiné', () => {
    it('intérieur du temple en tuiles : chaque case bloquée est une tuile de mur, chaque case praticable du sol', () => {
        const interieur = maps.filter(m => CARTES_EN_TUILES.has(m.id));
        expect(interieur.map(m => m.id)).toEqual(['foret_murmures_dungeon']);
        for (const m of interieur) {
            const tuiles = tuilesInterieur(m.terrain, sol(m.id));
            expect(casesHorsSolTuiles(m.terrain, tuiles), m.id).toBe(0);
            m.terrain.forEach((ligne, y) => { for (let x = 0; x < ligne.length; x++) expect(tuiles[y]![x] === TUILE_TEMPLE_MUR, `${m.id} ${x},${y}`).toBe(ligne[x] === '#'); });
        }
    });

    it('le diagnostic du temple distingue les deux sols, le mur et une texture inattendue', () => {
        expect(caseHorsSolTemple('.', 'temple-sol')).toBe(false);
        expect(caseHorsSolTemple('.', 'temple-sol-variante')).toBe(false);
        expect(caseHorsSolTemple('#', 'temple-pierre')).toBe(false);
        expect(caseHorsSolTemple('#', 'temple-sol')).toBe(true);
        expect(caseHorsSolTemple('.', 'temple-pierre')).toBe(true);
        expect(caseHorsSolTemple('#', '__MISSING')).toBe(true);
        expect(caseHorsSolTemple('.', '__MISSING')).toBe(true);
    });

    it('façade peinte (parvis) : chaque case praticable tombe sur le palier ou l\'escalier', () => {
        const peintes = maps.filter(m => !CARTES_EN_TUILES.has(m.id) && fondDe(m.id) !== undefined && solPeint[fondDe(m.id)!]);
        expect(peintes.map(m => m.id)).toEqual(['foret_murmures_parvis']);
        for (const m of peintes) expect(casesHorsSolPeint(m, fondDe(m.id)!, cadre(fondDe(m.id)!)), m.id).toBe(0);
    });

    it('toute carte peinte sur la façade du temple a son masque de sol', () => {
        for (const m of maps.filter(m => !CARTES_EN_TUILES.has(m.id) && fondDe(m.id) === 'fond-temple')) {
            expect(casesHorsSolPeint(m, 'fond-temple', cadre('fond-temple')), m.id).toBeDefined();
        }
    });

    it('contre-épreuve : le plan vu de dessus posé sur la façade (rendu du 26/11 au matin) a des cases sur les murs', () => {
        const donjon = data.maps!.foret_murmures_dungeon!;
        expect(casesHorsSolPeint(donjon, 'fond-temple', cadre('fond-temple'))).toBeGreaterThan(100);
        const mursEnSol = tuilesInterieur(donjon.terrain.map(l => l.replaceAll('#', '.')), sol(donjon.id));
        expect(casesHorsSolTuiles(donjon.terrain, mursEnSol)).toBeGreaterThan(0);
    });

    it('décor du temple (verdict P12 du 26/11) : chaque élément sur une face de mur, les quatre éléments présents', () => {
        const donjon = data.maps!.foret_murmures_dungeon!;
        const poses = decorTemple(donjon.terrain);
        expect(poses.length).toBeGreaterThanOrEqual(DECOR_TEMPLE.length * 3);
        for (const { x, y } of poses) {
            expect(donjon.terrain[y]![x], `${x},${y}`).toBe('#');
            expect(donjon.terrain[y + 1]![x], `${x},${y + 1}`).toBe('.');
            // Adossé (revue P12 de #36) : du mur au-dessus, jamais un bloc isolé au milieu du sol.
            expect(donjon.terrain[y - 1]?.[x], `${x},${y - 1}`).toBe('#');
        }
        expect(new Set(poses.map(p => p.nom))).toEqual(new Set(DECOR_TEMPLE.map(d => d.nom)));
        const { width, height } = cadre('fond-temple');
        for (const d of DECOR_TEMPLE) expect(d.x + d.w <= width && d.y + d.h <= height, d.nom).toBe(true);
    });
    it('palette du temple : la carte de dégradé envoie chaque pixel opaque sur la rampe, de l\'ombre au reflet', () => {
        const px = new Uint8ClampedArray([10, 200, 10, 255, 200, 255, 120, 255, 90, 160, 60, 255, 0, 0, 0, 0]);
        recolorer(px, PALETTE_TEMPLE.pierre);
        expect([...px.slice(4, 7)], 'le plus clair : le reflet').toEqual([...PALETTE_TEMPLE.pierre.at(-1)!]);
        expect([...px.slice(8, 11)], 'le plus sombre : l\'ombre').toEqual([...PALETTE_TEMPLE.pierre[0]]);
        expect([...px.slice(12, 16)]).toEqual([0, 0, 0, 0]);
        for (const rampe of Object.values(PALETTE_TEMPLE)) {
            for (const [r, g, b] of rampe) expect(b >= r && b >= g - 10, `${r},${g},${b} gris-bleu`).toBe(true);
        }
    });
});

