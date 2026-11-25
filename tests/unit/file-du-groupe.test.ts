import { expect, it } from 'vitest';
import { fileDuGroupe } from '@pestouille/renderer-phaser/layout';
import { decalageRepere } from '@pestouille/renderer-phaser/sprites';
import { data } from './slice-bot';

// Arbitrage du 24/11 : hors du village, les suiveurs marchent sur les cases libres derrière Pestouille ; aucun
// ne s'arrête sur une case murée. Le cristal de la source est un décor plein : un obstacle (C0), à l'écart du groupe.
const foret = data.maps!['foret_murmures_overworld']!;
const libre = (terrain: readonly string[], { x, y }: { x: number; y: number }) => terrain[y]?.[x] !== undefined && terrain[y][x] !== '#';

it('la file suit les traces du meneur et ne pose jamais un suiveur sur une case murée', () => {
    const terrain = ['#######', '#.....#', '#.###.#', '#.....#', '#######'];
    const file = fileDuGroupe(terrain, { x: 5, y: 3 }, 'east', [{ x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }], 4, { x: 2, y: 2 });
    expect(file[0]).toEqual({ x: 5, y: 3 });
    expect(file[1]).toEqual({ x: 3, y: 3 });
    expect(file.every(c => libre(terrain, c)), JSON.stringify(file)).toBe(true);
    // Une trace qui saute une case est ignorée : la file repart derrière le meneur, sur des cases libres.
    const sansTrace = fileDuGroupe(terrain, { x: 1, y: 1 }, 'west', [{ x: 5, y: 3 }], 4, { x: 2, y: 2 });
    expect(sansTrace.every(c => libre(terrain, c)), JSON.stringify(sansTrace)).toBe(true);
});

it('dans la forêt, depuis chaque case libre et chaque regard, toute la file est sur des cases libres', () => {
    const fautes: string[] = [];
    for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
        if (ligne[x] === '#') continue;
        for (const regard of ['north', 'south', 'east', 'west'] as const) {
            const file = fileDuGroupe(foret.terrain, { x, y }, regard, [], 4, { x: 2, y: 2 });
            if (!file.every(c => libre(foret.terrain, c))) fautes.push(`${x},${y} ${regard}`);
        }
    }
    expect(fautes).toEqual([]);
});

it('dans la forêt, deux membres de la file ne se chevauchent jamais, même dans un virage', () => {
    // Écart du rendu 1280×800 : environ 1,4 case en colonnes et 2,4 en lignes pour un héros de 52 px.
    const ecart = { x: 1.4, y: 2.4 };
    const fautes: string[] = [];
    for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
        if (ligne[x] === '#') continue;
        for (const regard of ['north', 'south', 'east', 'west'] as const) {
            const file = fileDuGroupe(foret.terrain, { x, y }, regard, [{ x: x - 1, y }, { x: x - 1, y: y + 1 }, { x: x - 1, y: y + 2 }], 4, ecart);
            file.forEach((a, i) => file.slice(i + 1).forEach(b => {
                if (Math.abs(a.x - b.x) < ecart.x && Math.abs(a.y - b.y) < ecart.y) fautes.push(`${x},${y} ${regard} ${JSON.stringify(file)}`);
            }));
        }
    }
    expect(fautes.slice(0, 5)).toEqual([]);
});

it('le cristal de la source est sur une case murée, à deux cases du repère où le groupe s’arrête', () => {
    const source = data.mapLocations!['forest.spring']!;
    const decalage = decalageRepere['forest.spring'];
    expect(decalage).toEqual({ x: 2, y: 0 });
    const cristal = { x: source.at.x + decalage!.x, y: source.at.y + decalage!.y };
    expect(libre(foret.terrain, source.at), 'le repère de la source reste accessible').toBe(true);
    expect(libre(foret.terrain, cristal), 'le cristal est un obstacle').toBe(false);
    // Le groupe se range derrière Pestouille, à l'opposé du cristal : la case entre les deux reste dégagée.
    const file = fileDuGroupe(foret.terrain, source.at, 'east', [], 4, { x: 2, y: 2 });
    expect(file.some(c => c.x > source.at.x)).toBe(false);
});

it('dans la forêt, la file tient dans le cadre de la caméra autour de Pestouille quand la place le permet (25/11)', () => {
    // Demi-champ d'un téléphone 390×844 : environ 2,4 colonnes et 5,5 lignes autour de Pestouille.
    const cadre = { x: 2.4, y: 5.5 };
    const fautes: string[] = [];
    let hors = 0, total = 0;
    for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
        if (ligne[x] === '#') continue;
        for (const regard of ['north', 'south', 'east', 'west'] as const) {
            const file = fileDuGroupe(foret.terrain, { x, y }, regard, [], 4, { x: 1.4, y: 2.4 }, cadre);
            total++;
            if (!file.every(c => libre(foret.terrain, c))) fautes.push(`${x},${y} ${regard} : case murée`);
            if (file.some(c => Math.abs(c.x - x) > cadre.x || Math.abs(c.y - y) > cadre.y)) hors++;
        }
    }
    expect(fautes).toEqual([]);
    // Sortir du cadre reste le dernier recours (cases cernées d'eau ou de murs) : moins de 2 % des positions.
    expect(hors / total, `${hors} positions sur ${total} avec un suiveur hors cadre`).toBeLessThan(0.02);
});

it('invariant : pour toute passe, la resserrée comprise, deux héros restent écartés d’au moins une largeur de héros (25/11)', () => {
    // CI de #11 (pipeline 54) : la passe resserrée à 0,5 × l'écart posait deux héros l'un sur l'autre près du camp,
    // une fois le coffre et le panneau devenus des murs ; seul un rejeu e2e l'avait vu. Rendu 1280×800 : héros de 52 px,
    // pas de 58 px, cases d'environ 51,8 × 30,2 px ; l'écart de confort vaut 1,25 pas. Toutes les cases libres de la
    // forêt (camp compris, avec ses murs), les 4 regards, avec et sans traces, et des cadres de plus en plus serrés pour
    // forcer la passe resserrée.
    const heros = 52, pas = heros + 6, cellule = { x: 51.8, y: 30.2 };
    const ecart = { x: 1.25 * pas / cellule.x, y: 1.25 * pas / cellule.y };
    const largeur = { x: heros / cellule.x, y: heros / cellule.y };
    const fautes: string[] = [];
    let serres = 0;
    for (const cadre of [{ x: Infinity, y: Infinity }, { x: 2.4, y: 5.5 }, { x: 1.6, y: 3 }, { x: 1.2, y: 2 }]) {
        for (const [y, ligne] of foret.terrain.entries()) for (let x = 0; x < ligne.length; x++) {
            if (ligne[x] === '#') continue;
            for (const regard of ['north', 'south', 'east', 'west'] as const) {
                for (const traces of [[], [{ x, y: y + 1 }, { x, y: y + 2 }, { x, y: y + 3 }]]) {
                    const file = fileDuGroupe(foret.terrain, { x, y }, regard, traces, 4, ecart, cadre);
                    file.forEach((a, i) => file.slice(i + 1).forEach(b => {
                        const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
                        if (dx < largeur.x && dy < largeur.y) fautes.push(`cadre ${cadre.x}×${cadre.y} ${x},${y} ${regard} ${JSON.stringify(file)}`);
                        else if (dx < ecart.x && dy < ecart.y) serres++;
                    }));
                }
            }
        }
    }
    expect(fautes.slice(0, 5), `${fautes.length} chevauchements`).toEqual([]);
    expect(serres, 'la passe resserrée a bien servi').toBeGreaterThan(0);
});
