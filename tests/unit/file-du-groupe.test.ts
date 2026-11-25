import { expect, it } from 'vitest';
import { placerSurTrace, traceDuGroupe, type BoiteHeros } from '@pestouille/renderer-phaser/layout';
import { decalageRepere } from '@pestouille/renderer-phaser/sprites';
import { data } from './slice-bot';

// File en serpent (25/11) : hors du village, Pestouille marche en tête, puis Lila, Borin et Nox dans un ordre fixe, sur la
// trace de ses pas. Le cristal de la source est un décor plein : un obstacle (C0), que la trace ne traverse pas.
const foret = data.maps!['foret_murmures_overworld']!;
type Case = { x: number; y: number };
const libre = (terrain: readonly string[], { x, y }: Case) => terrain[y]?.[x] !== undefined && terrain[y][x] !== '#';
const PAS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as const;
type Regard = keyof typeof PAS;

// Proportions relevées dans le jeu : un héros fait 1,4 colonne sur 2,4 lignes en portrait 390×844, une colonne sur
// 1,7 ligne en 1280×800 ; Pestouille est dessiné 1,32 fois plus haut que les autres.
const formats = {
    portrait: { heros: 52, cellule: { x: 52 / 1.415, y: 52 / 2.404 } },
    bureau: { heros: 52, cellule: { x: 51.8, y: 30.2 } }
};
const boitesDe = (heros: number): BoiteHeros[] => [1.32, 1, 1, 1].map(k => ({ x: -heros / 2, y: -k * heros, width: heros, height: k * heros }));
const enPixels = (cellule: Case) => ({ x, y }: Case): [number, number] => [x * cellule.x, y * cellule.y + 3];
const chevauchement = (p: Case, b: BoiteHeros, q: Case, c: BoiteHeros) =>
    Math.min(p.x + b.x + b.width, q.x + c.x + c.width) - Math.max(p.x + b.x, q.x + c.x) > 1e-6
    && Math.min(p.y + b.y + b.height, q.y + c.y + c.height) - Math.max(p.y + b.y, q.y + c.y) > 1e-6;

/** Rejoue une marche case par case et vérifie chaque instant de chaque pas ; rend les fautes relevées. */
function marcher(terrain: readonly string[], chemin: readonly Case[], regards: readonly Regard[], format: keyof typeof formats): string[] {
    const { heros, cellule } = formats[format];
    const boites = boitesDe(heros), px = enPixels(cellule);
    const fautes: string[] = [];
    for (let k = 1; k < chemin.length; k++) {
        const traces = chemin.slice(0, k).reverse();
        const trace = traceDuGroupe(terrain, chemin[k]!, regards[k]!, traces);
        // Chaque segment de la trace relie deux cases libres et voisines : aucun coin de mur coupé en diagonale.
        trace.forEach((c, i) => {
            if (!libre(terrain, c)) fautes.push(`${format} pas ${k} : case murée ${c.x},${c.y}`);
            const d = trace[i + 1];
            if (d && Math.abs(d.x - c.x) + Math.abs(d.y - c.y) !== 1) fautes.push(`${format} pas ${k} : segment ${c.x},${c.y}→${d.x},${d.y}`);
        });
        const ligne = trace.map(px);
        for (let t = 0; t <= 20; t++) {
            const [ax, ay] = ligne[1]!, [bx, by] = ligne[0]!;
            const places = placerSurTrace([[ax + (bx - ax) * t / 20, ay + (by - ay) * t / 20], ...ligne.slice(1)], boites);
            places.forEach((p, i) => {
                // Le point est sur son segment de trace.
                // La ligne placée commence à Pestouille, à l'instant t de son pas : son segment 0 part de là.
                const a: readonly [number, number] = p.segment > 0 ? ligne[p.segment]! : [ax + (bx - ax) * t / 20, ay + (by - ay) * t / 20];
                const b: readonly [number, number] = ligne[p.segment + 1] ?? a;
                const croix = (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]);
                const dedans = Math.min(a[0], b[0]) - 1e-6 <= p.x && p.x <= Math.max(a[0], b[0]) + 1e-6
                    && Math.min(a[1], b[1]) - 1e-6 <= p.y && p.y <= Math.max(a[1], b[1]) + 1e-6;
                if (Math.abs(croix) > 1e-3 || !dedans) fautes.push(`${format} pas ${k} t=${t / 20} : membre ${i} hors de sa trace`);
                places.slice(i + 1).forEach((q, j) => {
                    if (chevauchement(p, boites[i]!, q, boites[i + 1 + j]!)) {
                        fautes.push(`${format} ${chemin[0]!.x},${chemin[0]!.y}→${chemin[k]!.x},${chemin[k]!.y} pas ${k} t=${t / 20} : ${i} et ${i + 1 + j}`);
                    }
                });
            });
        }
    }
    return fautes;
}

it('la trace suit les pas de Pestouille, puis se prolonge dans son dos sans case murée', () => {
    const terrain = ['#######', '#.....#', '#.###.#', '#.....#', '#######'];
    const trace = traceDuGroupe(terrain, { x: 5, y: 3 }, 'east', [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }]);
    expect(trace.slice(0, 5)).toEqual([{ x: 5, y: 3 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }, { x: 1, y: 3 }]);
    expect(trace.every(c => libre(terrain, c)), JSON.stringify(trace)).toBe(true);
    // Une trace qui saute une case est coupée : la file repart dans le dos du meneur, sur des cases libres.
    const coupee = traceDuGroupe(terrain, { x: 1, y: 1 }, 'west', [{ x: 5, y: 3 }]);
    expect(coupee[1]).toEqual({ x: 2, y: 1 });
    expect(coupee.every(c => libre(terrain, c))).toBe(true);
});

it('les suiveurs gardent leur ordre et ne doublent personne', () => {
    const { heros, cellule } = formats.bureau;
    const ligne = traceDuGroupe(foret.terrain, { x: 15, y: 4 }, 'north', []).map(enPixels(cellule));
    const places = placerSurTrace(ligne, boitesDe(heros));
    const abscisses = places.map(p => Math.hypot(p.x - ligne[0]![0], p.y - ligne[0]![1]));
    expect([...abscisses].sort((a, b) => a - b)).toEqual(abscisses);
});

it('le cristal de la source est sur une case murée, et la file se range dans le dos de Pestouille, à l’opposé', () => {
    const source = data.mapLocations!['forest.spring']!;
    const decalage = decalageRepere['forest.spring'];
    expect(decalage).toEqual({ x: 2, y: 0 });
    const cristal = { x: source.at.x + decalage!.x, y: source.at.y + decalage!.y };
    expect(libre(foret.terrain, source.at), 'le repère de la source reste accessible').toBe(true);
    expect(libre(foret.terrain, cristal), 'le cristal est un obstacle').toBe(false);
    const trace = traceDuGroupe(foret.terrain, source.at, 'east', []);
    expect(trace.slice(1, 12).some(c => c.x > source.at.x)).toBe(false);
});

it('invariant : sur toutes les marches de 6 pas de la forêt, aucun héros n’en touche un autre à aucun instant d’un pas (25/11)', () => {
    // CI de #11 (D1, marche-nord) : la file recalculée à chaque pas se réordonnait, et un suiveur traversait Pestouille.
    // Toutes les cases libres, les 4 regards, une marche de 6 pas en ligne droite partie à froid ; deux formats.
    const fautes: string[] = [];
    let marches = 0;
    for (const format of ['portrait', 'bureau'] as const) {
        for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
            for (const regard of Object.keys(PAS) as Regard[]) {
                const chemin = Array.from({ length: 7 }, (_, k) => ({ x: x - PAS[regard][0] * (6 - k), y: y - PAS[regard][1] * (6 - k) }));
                if (!chemin.every(c => libre(foret.terrain, c))) continue;
                if (format === 'portrait') marches++;
                fautes.push(...marcher(foret.terrain, chemin, chemin.map(() => regard), format));
            }
        }
    }
    expect(marches).toBeGreaterThan(1000);
    expect(fautes.slice(0, 5), `${fautes.length} fautes`).toEqual([]);
}, 120_000);

it('invariant : un demi-tour de Pestouille ne fait traverser personne, et personne ne quitte la trace (25/11)', () => {
    const fautes: string[] = [];
    let demiTours = 0;
    for (const format of ['portrait', 'bureau'] as const) {
        for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
            for (const regard of Object.keys(PAS) as Regard[]) {
                // Quatre pas dans un sens, puis quatre pas en arrière, sur la même ligne.
                const aller = Array.from({ length: 5 }, (_, k) => ({ x: x + PAS[regard][0] * k, y: y + PAS[regard][1] * k }));
                if (!aller.every(c => libre(foret.terrain, c))) continue;
                const chemin = [...aller, ...aller.slice(0, -1).reverse()];
                const dos = ({ north: 'south', south: 'north', east: 'west', west: 'east' } as const)[regard];
                if (format === 'portrait') demiTours++;
                fautes.push(...marcher(foret.terrain, chemin, chemin.map((_, k) => k < 5 ? regard : dos), format));
            }
        }
    }
    expect(demiTours).toBeGreaterThan(1000);
    expect(fautes.slice(0, 5), `${fautes.length} fautes`).toEqual([]);
}, 120_000);
