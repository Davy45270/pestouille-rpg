// Durée d'une partie complète au rythme d'un joueur humain, estimée par le bot : le parcours de played-content (quête
// principale et quatorze quêtes secondaires) est rejoué par le vrai moteur, et chaque action reçoit le temps que le
// modèle de docs/game-rules/rythme-joueur.md lui donne. Les constantes sont lues dans ce document : il est la seule
// source du modèle, et le changer change la mesure.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, it } from 'vitest';
import { gridRoute, step, type Command, type GameAction, type GameState } from '@pestouille/engine';
import { STEP_MS } from '@pestouille/renderer-phaser/layout';
import { campaignRuleset, newCampaign } from '../../apps/web/campaign';
import { narrate } from '../../apps/web/narrate';
import { data, playSlice } from './slice-bot';

const DOC = 'docs/game-rules/rythme-joueur.md';
const SORTIE = process.env.RYTHME_SORTIE ?? 'test-results/rythme-joueur.json';

/** Les constantes du tableau « | `clé` | valeur | … » du document. */
export function constantes(texte: string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [, cle, valeur] of texte.matchAll(/^\|\s*`([a-z_]+)`\s*\|\s*([0-9]+(?:[.,][0-9]+)?)\s*\|/gm)) {
        out[cle!] = Number(valeur!.replace(',', '.'));
    }
    return out;
}

const mots = (ligne: string): number => ligne.split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length;

interface Postes { lecture_s: number; combat_s: number; menus_s: number; trajets_s: number; deplacement_s: number }
interface Compteurs {
    lignes: number; mots: number; tours: number; commandes: number; sous_menus: number; cibles: number;
    trajets: number; cases: number; ouvertures_menu: number; actions_menu: number; trajets_sans_grille: number;
}

interface Estimation { state: GameState; postes: Postes; compteurs: Compteurs; total_s: number; total_min: number }

export function estimer(c: Record<string, number>, seed = 'graine-1'): Estimation {
    const k = (cle: string): number => {
        const v = c[cle];
        if (v === undefined) throw new Error(`constante absente de ${DOC} : ${cle}`);
        return v;
    };
    const clic = k('pointer_s') + k('clic_s');
    const decision = k('preparation_mentale_s') + clic;
    const run = playSlice(seed, data, campaignRuleset, true);
    let s: GameState = newCampaign(data, seed);
    const postes: Postes = { lecture_s: 0, combat_s: 0, menus_s: 0, trajets_s: 0, deplacement_s: 0 };
    const n: Compteurs = { lignes: 0, mots: 0, tours: 0, commandes: 0, sous_menus: 0, cibles: 0, trajets: 0, cases: 0,
        ouvertures_menu: 0, actions_menu: 0, trajets_sans_grille: 0 };
    let precedente: GameAction['type'] | undefined;
    for (const action of run.actions) {
        if (action.type === 'move') {
            // L'interface remplace l'ordre « Aller vers » par la marche case par case de gridRoute, STEP_MS entre deux pas.
            const route = gridRoute(s, data, action.to);
            if (!route) n.trajets_sans_grille++;
            const pas = route?.length ?? 0;
            n.trajets++; n.cases += pas;
            postes.trajets_s += decision;
            postes.deplacement_s += Math.max(0, pas - 1) * k('pas_ms') / 1000;
        } else if (action.type === 'battle') {
            n.tours++;
            for (const cmd of action.commands) {
                n.commandes++;
                postes.combat_s += decision;
                if (cmd.type === 'skill' || cmd.type === 'item') { n.sous_menus++; postes.combat_s += clic; }
                if (aUneCible(cmd)) { n.cibles++; postes.combat_s += clic; }
            }
        } else if (action.type === 'claim_quest') {
            // Menu Quêtes : l'ouvrir (décision) puis le refermer, une fois par suite de réclamations ; chaque « Réclamer » est un clic.
            if (precedente !== 'claim_quest') { n.ouvertures_menu++; postes.menus_s += decision + clic; }
            n.actions_menu++; postes.menus_s += clic;
        } else {
            // Ramasser, choisir un métier ou un dialogue, pousser un bloc, allumer une lanterne : un bouton choisi.
            n.actions_menu++; postes.menus_s += decision;
        }
        precedente = action.type;
        const r = step(s, data, action);
        s = r.state;
        for (const ligne of [...narrate(r.events, data), ...r.lines]) {
            n.lignes++; n.mots += mots(ligne);
        }
    }
    postes.lecture_s = n.mots / k('lecture_mots_par_minute') * 60;
    const total_s = postes.lecture_s + postes.combat_s + postes.menus_s + postes.trajets_s + postes.deplacement_s;
    return { state: s, postes, compteurs: n, total_s, total_min: total_s / 60 };
}

const aUneCible = (cmd: Command): boolean => 'targetId' in cmd;

it.fails('[E046 à coder][E304 à coder] le parcours complet du bot, au rythme d\'un joueur humain, dure entre 60 et 90 minutes', () => {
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
