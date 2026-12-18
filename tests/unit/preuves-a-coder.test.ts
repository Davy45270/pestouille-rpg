// Contrôles de structure et de séparation entre contenu et interface.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');
const json = (chemin: string): unknown => JSON.parse(lire(chemin));
function fichiers(racine: string): string[] {
    return readdirSync(racine).flatMap(nom => {
        const chemin = join(racine, nom);
        return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
    });
}
const ids = (dossier: string): string[] => readdirSync(dossier).filter(f => f.endsWith('.json')).map(f => (json(join(dossier, f)) as { id: string }).id);

describe('architecture attendue', () => {
    it('[E103] la scène d’exploration est construite avec les tilemaps de Phaser', () => {
        const rendu = ['web', 'apps', ...readdirSync('packages').map(p => join('packages', p))].flatMap(d => existsSync(d) ? fichiers(d) : [])
            .filter(f => /\.(ts|js)$/.test(f) && !f.includes('node_modules')).map(lire).join('\n');
        expect(rendu).toMatch(/\.(make|add)\.tilemap\(|tilemapTiledJSON\(/);
    });
});

describe('contenu attendu', () => {
    it('[E019] les composants d’interface ne codent en dur aucune donnée de jeu', () => {
        // Identifiants et noms du contenu : objets, compétences, créatures, héros, boss.
        const donnees = new Set([...ids('content/items'), ...ids('content/skills'), ...ids('content/monsters'), ...ids('content/bosses'),
            ...Object.keys((json('content/scenes/first_flame.json') as { heroes: Record<string, unknown> }).heroes)]);
        const noms = ['Roncier', 'Églantine', 'Moussin', 'Lila', 'Borin', 'Nox'];
        const fautes: string[] = [];
        for (const f of ['apps/web/ui.ts', 'packages/renderer-phaser/src/view.ts', 'apps/web/main.ts']) {
            const texte = lire(f).replace(/^\s*\/\/.*$/gm, '');
            for (const [, litteral] of texte.matchAll(/'([^'\n]+)'/g)) {
                if (donnees.has(litteral!) || noms.some(n => litteral!.includes(n))) fautes.push(`${f} : '${litteral}'`);
            }
        }
        expect(fautes).toEqual([]);
    });

    // E039 : l'oracle à liste de chemins figée est remplacé par
    // tests/unit/lot13-preuves.test.ts « [E039] … », qui parcourt le disque, exige un schéma pour chaque JSON de
    // contenu et porte sa contre-épreuve (JSON sans schéma ou invalide → refusé).

    it('[E999] le contenu suit content/{maps,monsters,skills,quests,dialogues}', () => {
        for (const d of ['maps', 'monsters', 'skills', 'quests', 'dialogues']) {
            expect(existsSync(join('content', d)) && readdirSync(join('content', d)).length > 0, `content/${d}`).toBe(true);
        }
    });
});
