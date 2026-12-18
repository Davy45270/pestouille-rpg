import { describe, expect, it } from 'vitest';
import { animationsHabitant, commands, landmarks, menuArt, texture } from '@pestouille/renderer-phaser/sprites';
import { readFileSync } from 'node:fs';
import { poseHabitant } from '../../packages/renderer-phaser/src/village';
import village from '../../content/tiled/village.json';

// Les icônes découpées de la planche des menus et de celle des commandes de combat sont celles que l'interface affiche :
// `menuArt` alimente les boutons de `#menus`, `commands` les commandes de combat (ui.ts, `button`).
describe('icônes des menus et des commandes branchées sur les atlas fusionnés', () => {
    it('le menu Objets affiche sprite-menu-objets (atlas e03-menu)', () => {
        expect(menuArt.inventaire).toBe('menu-objets');
        const { key, frame } = texture(menuArt.inventaire);
        expect([key, frame]).toEqual(['e03-menu', 'sprite-menu-objets']);
    });
    it('la commande Compétence du combat affiche sprite-commande-competence (atlas e04-icones)', () => {
        expect(commands.skills).toContain('commande-competence');
        expect(commands.skills).not.toContain('competence-souffle');
        const { key, frame } = texture('commande-competence');
        expect([key, frame]).toEqual(['e04-icones', 'sprite-commande-competence']);
    });
});

it('chaque habitant des planches a ses propres cadres réduits et sa propre case', () => {
    const atlas = JSON.parse(readFileSync('public/assets/cartes/personnages-village.json', 'utf8')) as { frames: Record<string, unknown> };
    const sources = JSON.parse(readFileSync('packages/renderer-phaser/src/sources-village.json', 'utf8')) as {
        pnj: Record<string, string[]>
    };
    const habitants = village.layers.find(l => l.name === 'reperes')!.objects!.filter(o => o.type === 'pnj');
    expect(new Set(habitants.map(o => `${o.x},${o.y}`)).size).toBe(habitants.length);
    const v2 = habitants.filter(o => Object.hasOwn(atlas.frames, `sprite-v2-pnj-${o.name}-${o.name}-bas-repos-a`));
    expect(v2).toHaveLength(12);
    for (const { name } of v2) {
        const key = `v2-pnj-${name}`;
        const tags = animationsHabitant(key)!;
        const reference = JSON.parse(readFileSync(`assets/export/${key}.manifest.json`, 'utf8')) as { tags: unknown };
        expect(tags).toEqual(reference.tags);
        expect(sources.pnj[key]).toEqual(tags[`${name}/idle`]!.frames);
        for (const [dx, dy] of [[16, 0], [-16, 0], [0, -16], [0, 16]] as const) {
            const { repos, pas } = poseHabitant(dx, dy, false, false);
            for (const [tag, n] of [[repos, 4], [pas, 6]] as const) {
                const frames = tags[`${name}/${tag}`]!.frames;
                expect(new Set(frames).size).toBe(n);
                for (const frame of frames) expect(atlas.frames).toHaveProperty(`sprite-${key}-${frame.slice(7)}`);
            }
        }
    }
});

it('Églantine est projetée sur la place et les autres lieux gardent leurs repères', () => {
    expect(village.layers.find(l => l.name === 'reperes')!.objects).toContainEqual(expect.objectContaining({ type: 'pnj', name: 'eglantine' }));
    expect(Object.values(landmarks).flat().filter(f => /eglantine/u.test(f))).toEqual([]);
});

it('le voisin fait un pas puis regarde le joueur, le locuteur reste orienté même à distance', () => {
    expect(poseHabitant(-16, 0, false, false)).toEqual({ repos: 'idle-gauche', pas: 'walk-gauche' });
    expect(poseHabitant(0, -16, false, true)).toEqual({ repos: 'idle-haut', pas: undefined });
    expect(poseHabitant(48, 16, true, false)).toEqual({ repos: 'idle-droite', pas: undefined });
    expect(poseHabitant(48, 16, false, false)).toEqual({ repos: 'idle', pas: undefined });
});
