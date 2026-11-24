import { describe, expect, it } from 'vitest';
import { commands, landmarks, menuArt, texture } from '@pestouille/renderer-phaser/sprites';
import { cadreHabitant, habitantsVillage } from '../../packages/renderer-phaser/src/village';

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

it('chaque habitant v2 a sa propre figure dans sa table et paraît à son seul lieu', () => {
    const lieux = {
        'corbeau-saltimbanque': 'village.place',
        'paysan-renard': 'village.home',
        'cochon-moine-soigneur': 'village.clinic',
        'girafe-barde': 'village.inn',
        'garde-zebre': 'village.forest_gate',
        'garde-renard': 'village.forge'
    };
    expect(Object.fromEntries(habitantsVillage.flatMap(({ id, lieu }) => lieu ? [[id, lieu]] : []))).toEqual(lieux);
    const figures = new Set<string>();
    const cases = new Set<string>();
    for (const habitant of habitantsVillage) {
        const { id, at } = habitant;
        const { atlas, pose } = cadreHabitant(habitant);
        const { key, frame } = texture(pose, atlas);
        expect(key).toBe(`v2-pnj-${id}`);
        expect(frame).toBe(`sprite-${id}-bas-repos-a`);
        figures.add(`${key}/${frame}`);
        cases.add(`${at.x},${at.y}`);
    }
    expect(figures.size).toBe(habitantsVillage.length);
    expect(cases.size).toBe(habitantsVillage.length);
    expect(habitantsVillage.length).toBeGreaterThanOrEqual(10);
});

// La narration fait foi pour la logique du monde : Églantine est « retenue loin du village » et ne parle que par les
// lucioles, puis par la flamme. Le MVP ne la libère pas : sa figure ne paraît dans aucun lieu. Son portrait reste
// celui du panneau de dialogue, où l'on entend sa voix.
const figuresDEglantine = (decor: Record<string, readonly string[]>): string[] =>
    Object.entries(decor).flatMap(([lieu, l]) => l.filter(f => /eglantine|princ/i.test(f)).map(f => `${lieu}:${f}`));
describe('Églantine n\'apparaît dans aucun lieu', () => {
    it('aucun décor de lieu ne porte une figure d\'Églantine', () => {
        expect(figuresDEglantine(landmarks)).toEqual([]);
    });
    it('contre-épreuve : la figure de terrain posée sur la place est trouvée', () => {
        expect(figuresDEglantine({ ...landmarks, 'village.place': ['eglantine-terrain', 'pnj-sage'] })).toEqual(['village.place:eglantine-terrain']);
    });
});
