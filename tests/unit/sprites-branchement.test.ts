import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commands, habitants, landmarks, menuArt, texture } from '@pestouille/renderer-phaser/sprites';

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

type Habitants = Record<string, { nom: string; lieu: string }>;
const personnages = JSON.parse(readFileSync('content/dialogues/personnages.json', 'utf8')) as Habitants;
// Chaque habitant a une figure à lui, d'un atlas découpé, qui paraît à son lieu et nulle part ailleurs.
function erreursHabitants(gens: Habitants, figures: Record<string, string>, decor: Record<string, readonly string[]>): string[] {
    const erreurs: string[] = [];
    const vues = new Map<string, string>();
    for (const p of Object.values(gens)) {
        const figure = figures[p.nom.toLowerCase()];
        if (figure === undefined) { erreurs.push(`${p.nom} sans figure`); continue; }
        if (vues.has(figure)) erreurs.push(`${p.nom} et ${vues.get(figure)} partagent ${figure}`);
        vues.set(figure, p.nom);
        if (texture(figure).key !== 'e03-personnages') erreurs.push(`${figure} hors de l'atlas e03-personnages`);
        if (!decor[p.lieu]?.includes(figure)) erreurs.push(`${p.nom} absent de ${p.lieu}`);
        for (const [lieu, l] of Object.entries(decor)) if (lieu !== p.lieu && l.includes(figure)) erreurs.push(`${p.nom} aussi à ${lieu}`);
    }
    return erreurs;
}

describe('les habitants du village ont chacun leur figure, à leur lieu', () => {
    it('chaque habitant a une figure distincte, découpée de la planche Éléments 03, et paraît à son seul lieu', () => {
        expect(Object.keys(personnages).length).toBeGreaterThanOrEqual(4);
        expect(erreursHabitants(personnages, habitants, landmarks)).toEqual([]);
    });
    it('contre-épreuve : une figure partagée, absente ou déplacée est trouvée', () => {
        expect(erreursHabitants(personnages, { ...habitants, sauge: 'pnj-sage' }, landmarks)).toContain('Sauge et Aubépin partagent pnj-sage');
        const { mirabelle: _, ...sansMirabelle } = habitants;
        expect(erreursHabitants(personnages, sansMirabelle, landmarks)).toContain('Mirabelle sans figure');
        expect(erreursHabitants(personnages, habitants, { ...landmarks, 'forest.glade': ['pnj-villageoise'] })).toContain('Sauge aussi à forest.glade');
    });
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
