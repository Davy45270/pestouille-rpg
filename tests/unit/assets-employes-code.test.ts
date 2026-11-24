import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { habitantsVillage } from '../../packages/renderer-phaser/src/village';

// P16 (barrière de qualité) tient un cadre pour employé s'il est cité TEL QUEL dans le code : nom de l'élément, du cadre
// ou d'une étiquette d'animation qui le contient. Un nom construit (`${id}-bas-repos-a`) n'est pas une citation
// (arbitrage du 24/11 : on corrige le jeu, pas l'outil). Même règle ici, sur les tables du village.
const code = (dossier: string): string[] => readdirSync(dossier).flatMap(nom => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === 'node_modules' || nom === 'test' ? [] : code(chemin);
    return /\.(ts|js|json)$/.test(nom) && !/\.test\./.test(nom) ? [readFileSync(chemin, 'utf8')] : [];
});
const texte = [...code('packages'), ...code('apps')].join('\n');
const cite = (noms: readonly string[]) => noms.some(n => new RegExp(`(["'\`])${n.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\1`).test(texte));

const tables = readdirSync('assets/manifests').filter(f => /^v2-/.test(f)).map(f => f.replace(/\.json$/, ''));

it.each(tables)('chaque cadre de %s est cité tel quel dans le code', table => {
    const { frames } = JSON.parse(readFileSync(`public/assets/${table}.json`, 'utf8')) as { frames: Record<string, unknown> };
    const { tags = {} } = JSON.parse(readFileSync(`assets/manifests/${table}.json`, 'utf8')) as { tags?: Record<string, { frames: string[] }> };
    const absents = Object.keys(frames).filter(cadre => {
        const element = cadre.replace(/^sprite-/, '');
        const etiquettes = Object.entries(tags).filter(([, t]) => t.frames.includes(cadre) || t.frames.includes(element)).map(([k]) => k);
        return !cite([element, cadre, ...etiquettes]);
    });
    expect(absents).toEqual([]);
});

it('les objets e03 qui signalent les bâtiments sont cités tels quels', () => {
    expect(['tonneau', 'chaudron', 'pot'].filter(n => !cite([n]))).toEqual([]);
});

it('la table des habitants porte atlas, pose et animation en toutes lettres', () => {
    for (const h of habitantsVillage) {
        expect(h.atlas, h.id).toBe(`v2-pnj-${h.id}`);
        expect(h.pose, h.id).toBe(`${h.id}-bas-repos-a`);
        expect(h.animation, h.id).toBe(`${h.id}/idle`);
    }
});
