import { describe, expect, it } from 'vitest';
import { commands, landmarks, menuArt, texture } from '@pestouille/renderer-phaser/sprites';
import { readFileSync } from 'node:fs';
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
    const habitants = village.layers.find(l => l.name === 'reperes')!.objects!.filter(o => o.type === 'pnj');
    expect(new Set(habitants.map(o => `${o.x},${o.y}`)).size).toBe(habitants.length);
    const v2 = habitants.filter(o => Object.hasOwn(atlas.frames, `v2-pnj-${o.name}/sprite-${o.name}-bas-repos-a`));
    expect(v2.length).toBeGreaterThanOrEqual(10);
});

it('Églantine est projetée sur la place et les autres lieux gardent leurs repères', () => {
    expect(village.layers.find(l => l.name === 'reperes')!.objects).toContainEqual(expect.objectContaining({ type: 'pnj', name: 'eglantine' }));
    expect(Object.values(landmarks).flat().filter(f => /eglantine/u.test(f))).toEqual([]);
});
