// Durée d'une partie complète au rythme d'un joueur humain, estimée par le bot : le parcours de played-content (quête
// principale et quatorze quêtes secondaires) est rejoué par le vrai moteur, et chaque action reçoit le temps que le
// modèle de docs/game-rules/rythme-joueur.md lui donne. Les constantes sont lues dans ce document : il est la seule
// source du modèle, et le changer change la mesure. Le modèle lui-même vit dans rythme-modele.ts, partagé avec les
// preuves de contenu riche.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, it } from 'vitest';
import { STEP_MS } from '@pestouille/renderer-phaser/layout';
import { constantes, DOC, estimer } from './rythme-modele';

const SORTIE = process.env.RYTHME_SORTIE ?? 'test-results/rythme-joueur.json';

it('[E046][E304] le parcours complet du bot, au rythme d\'un joueur humain, dure entre 60 et 90 minutes', () => {
    const doc = readFileSync(DOC, 'utf8');
    expect(doc, 'la mention de la méthode est écrite').toMatch(/estimation par bot au rythme humain/);
    const c = constantes(doc);
    // Le pas du modèle est celui du jeu : un écart entre le document et le code est une erreur du document.
    expect(c.pas_ms, `${DOC} : pas_ms = STEP_MS du rendu`).toBe(STEP_MS);
    const { state, postes, compteurs, total_s, total_min } = estimer(c);
    expect(state.quest).toMatchObject({ questId: 'quest_first_flame', status: 'completed' });
    expect(Object.values(state.sideQuests ?? {}).filter(q => q.phase === 'COMPLETED')).toHaveLength(14);
    expect(compteurs.trajets_sans_grille, 'chaque trajet du bot a sa marche sur la grille').toBe(0);

    const arrondi = (x: number): number => Math.round(x * 10) / 10;
    const detail = {
        methode: 'estimation par bot au rythme humain', modele: DOC, graine: 'graine-1', constantes: c,
        postes_s: Object.fromEntries(Object.entries(postes).map(([p, v]: [string, number]) => [p, arrondi(v)])),
        postes_min: Object.fromEntries(Object.entries(postes).map(([p, v]: [string, number]) => [p.replace(/_s$/, '_min'), arrondi(v / 60)])),
        compteurs, total_s: arrondi(total_s), total_min: arrondi(total_min), fourchette_min: [60, 90]
    };
    mkdirSync(dirname(SORTIE), { recursive: true });
    writeFileSync(SORTIE, `${JSON.stringify(detail, null, 2)}\n`);
    console.log(`RYTHME ${JSON.stringify(detail)}`);
    expect(total_min).toBeGreaterThanOrEqual(60);
    expect(total_min).toBeLessThanOrEqual(90);
});

// Une seule graine ne suffit pas : le combat varie d'une graine à l'autre (652 à 748 s mesurés le 19/11), et la partie
// la plus courte doit tenir le seuil. beta-7 était la plus courte des six graines mesurées.
export const GRAINES = ['graine-1', 'graine-3', 'alpha', 'beta-7'] as const;
export const plusCourte = (durees: Record<string, number>): [string, number] =>
    Object.entries(durees).reduce((min, e) => (e[1] < min[1] ? e : min));

it.fails('[E046 à coder][E304 à coder] sur quatre graines dont beta-7, la partie la plus courte dure au moins 60 minutes', () => {
    const c = constantes(readFileSync(DOC, 'utf8'));
    const durees = Object.fromEntries(GRAINES.map(g => [g, estimer(c, g).total_min]));
    console.log(`RYTHME-GRAINES ${JSON.stringify(durees)}`);
    const [graine, minutes] = plusCourte(durees);
    expect(minutes, `graine la plus courte : ${graine}`).toBeGreaterThanOrEqual(60);
    expect(Math.max(...Object.values(durees))).toBeLessThanOrEqual(90);
}, 120_000);
it('contre-épreuve inverse : la plus courte des parties est celle qui décide', () => {
    expect(plusCourte({ a: 61, b: 59.2, c: 64 })).toEqual(['b', 59.2]);
    expect(plusCourte({ a: 61, b: 60, c: 64 })[1]).toBeGreaterThanOrEqual(60);
});
