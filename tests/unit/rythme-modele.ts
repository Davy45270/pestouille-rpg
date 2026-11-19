// Modèle de rythme d'un joueur humain, partagé par les oracles de durée (rythme-joueur) et de richesse du contenu
// (preuves-contenu-riche). Le parcours de played-content (quête principale et quatorze quêtes secondaires) est rejoué
// par le vrai moteur, et chaque action reçoit le temps que docs/game-rules/rythme-joueur.md lui donne. Les constantes
// sont lues dans ce document : il est la seule source du modèle.
import { gridRoute, step, type Command, type GameAction, type GameData, type GameState } from '@pestouille/engine';
import { campaignRuleset, newCampaign } from '../../apps/web/campaign';
import { narrate } from '../../apps/web/narrate';
import { data, playSlice } from './slice-bot';

export const DOC = 'docs/game-rules/rythme-joueur.md';

/** Les constantes du tableau « | `clé` | valeur | … » du document. */
export function constantes(texte: string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [, cle, valeur] of texte.matchAll(/^\|\s*`([a-z_]+)`\s*\|\s*([0-9]+(?:[.,][0-9]+)?)\s*\|/gm)) {
        out[cle!] = Number(valeur!.replace(',', '.'));
    }
    return out;
}

export const mots = (ligne: string): number => ligne.split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length;

export interface Postes { lecture_s: number; combat_s: number; menus_s: number; trajets_s: number; deplacement_s: number }
export interface Compteurs {
    lignes: number; mots: number; tours: number; commandes: number; sous_menus: number; cibles: number;
    trajets: number; cases: number; ouvertures_menu: number; actions_menu: number; trajets_sans_grille: number;
}
/** Une action du parcours, le poste où son temps de saisie est compté, et les lignes qu'elle affiche. */
export interface Pas {
    action: GameAction;
    poste: 'combat_s' | 'menus_s' | 'trajets_s';
    saisie_s: number; deplacement_s: number;
    /** Les lignes du moteur (lieux, dialogues, coffres, quêtes) et la narration des événements de combat. */
    lignes: string[];
    /** Le lieu atteint après l'action, et le combat ouvert (identifiants et définitions des ennemis) s'il y en a un. */
    noeud: string;
    combat?: { ennemis: string[] };
}

export interface Estimation { state: GameState; postes: Postes; compteurs: Compteurs; total_s: number; total_min: number; journal: Pas[] }

const aUneCible = (cmd: Command): boolean => 'targetId' in cmd;

export function estimer(c: Record<string, number>, seed = 'graine-1', d: GameData = data): Estimation {
    const k = (cle: string): number => {
        const v = c[cle];
        if (v === undefined) throw new Error(`constante absente de ${DOC} : ${cle}`);
        return v;
    };
    const clic = k('pointer_s') + k('clic_s');
    const decision = k('preparation_mentale_s') + clic;
    const run = playSlice(seed, d, campaignRuleset, true);
    let s: GameState = newCampaign(d, seed);
    const postes: Postes = { lecture_s: 0, combat_s: 0, menus_s: 0, trajets_s: 0, deplacement_s: 0 };
    const n: Compteurs = { lignes: 0, mots: 0, tours: 0, commandes: 0, sous_menus: 0, cibles: 0, trajets: 0, cases: 0,
        ouvertures_menu: 0, actions_menu: 0, trajets_sans_grille: 0 };
    const journal: Pas[] = [];
    let precedente: GameAction['type'] | undefined;
    for (const action of run.actions) {
        let poste: Pas['poste'] = 'menus_s', saisie = 0, marche = 0;
        if (action.type === 'move') {
            // L'interface remplace l'ordre « Aller vers » par la marche case par case de gridRoute, STEP_MS entre deux pas.
            const route = gridRoute(s, d, action.to);
            if (!route) n.trajets_sans_grille++;
            const pas = route?.length ?? 0;
            n.trajets++; n.cases += pas;
            poste = 'trajets_s'; saisie = decision;
            marche = Math.max(0, pas - 1) * k('pas_ms') / 1000;
        } else if (action.type === 'battle') {
            n.tours++; poste = 'combat_s';
            for (const cmd of action.commands) {
                n.commandes++;
                saisie += decision;
                if (cmd.type === 'skill' || cmd.type === 'item') { n.sous_menus++; saisie += clic; }
                if (aUneCible(cmd)) { n.cibles++; saisie += clic; }
            }
        } else if (action.type === 'claim_quest') {
            // Menu Quêtes : l'ouvrir (décision) puis le refermer, une fois par suite de réclamations ; chaque « Réclamer » est un clic.
            if (precedente !== 'claim_quest') { n.ouvertures_menu++; saisie += decision + clic; }
            n.actions_menu++; saisie += clic;
        } else {
            // Ramasser, choisir un métier ou un dialogue, pousser un bloc, allumer une lanterne : un bouton choisi.
            n.actions_menu++; saisie = decision;
        }
        postes[poste] += saisie;
        postes.deplacement_s += marche;
        precedente = action.type;
        const avant = s.battle;
        const r = step(s, d, action);
        s = r.state;
        const lignes = [...narrate(r.events, d), ...r.lines];
        for (const ligne of lignes) { n.lignes++; n.mots += mots(ligne); }
        const ouvert = !avant && s.battle
            ? { ennemis: s.battle.units.filter(u => u.team === 'enemy').map(u => u.definitionId) } : undefined;
        journal.push({ action, poste, saisie_s: saisie, deplacement_s: marche, lignes, noeud: s.node, ...(ouvert ? { combat: ouvert } : {}) });
    }
    postes.lecture_s = n.mots / k('lecture_mots_par_minute') * 60;
    const total_s = postes.lecture_s + postes.combat_s + postes.menus_s + postes.trajets_s + postes.deplacement_s;
    return { state: s, postes, compteurs: n, total_s, total_min: total_s / 60, journal };
}
