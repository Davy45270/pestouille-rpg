import { currentDialogue, newGame, stateHash, step, type GameAction, type BattleEvent, type GameData, type GameState, type ReplayLog, type Unit } from '@pestouille/engine';
import { ciblesSouffle } from '@pestouille/renderer-phaser/souffle';
import { newCampaign } from './campaign';
import campagne from '../../web/journal-campagne.json';
import journal from '../../web/journal-slice.json';

export const etapes = ['village', 'foret', 'parvis', 'temple', 'combat', 'boss', 'recrutement', 'dialogue', 'dialogue-pestouille', 'souffle', 'inventaire', 'carte', 'victoire', 'lisiere', 'pont', 'blocs', 'aubepin', 'village-inventaire', 'camp-inventaire', 'roncier-rejetons', 'boss-menace', 'clinique', 'source',
    'leviers', 'coffre'] as const;
export type Etape = typeof etapes[number];
export const graineSlice = journal.seed;
export const journalSlice = journal.log as ReplayLog;

function cibleApaisee(s: GameState, action: GameAction | undefined): Unit | undefined {
    if (action?.type !== 'battle') return undefined;
    const command = action.commands.find(c => c.type === 'soothe');
    return command?.type === 'soothe' ? s.battle?.units.find(u => u.id === command.targetId) : undefined;
}

export function repliqueExpressive(s: GameState, data: GameData): number {
    const { event } = currentDialogue(s, data);
    if (event?.kind !== 'talk' && event?.kind !== 'join') return -1;
    return event.lines.findIndex(line => {
        const ton = data.dialogueTones?.[line];
        return /^Pestouille\s*:/u.test(line) && ton !== undefined && ton !== 'joie';
    });
}

function correspond(etape: Etape, s: GameState, next: GameAction | undefined, data: GameData): boolean {
    switch (etape) {
        case 'clinique': return s.node === 'village.clinic';
        case 'lisiere': return s.node === 'village.forest_gate';
        case 'pont': return s.node === 'forest.temple_gate';
        case 'blocs': return s.node === 'temple.blocks' && s.puzzle?.kind === 'blocks';
        case 'aubepin': {
            const { event } = currentDialogue(s, data);
            return !s.battle && event?.kind === 'talk' && event.speaker === 'Aubépin';
        }
        // P16 (26/11) : la salle des leviers (leviers et interrupteur) et la salle de la clé (coffre doré, ouvert).
        case 'leviers': return s.node === 'temple.switches' && !s.battle;
        case 'coffre': return s.node === 'temple.key' && !s.battle && !!s.inventory.root_key;
        case 'village-inventaire': return s.node === 'village.place' && s.party.length === 1;
        case 'camp-inventaire': return s.node === 'forest.camp' && !s.battle;
        case 'roncier-rejetons': return !!s.battle?.units.some(u => u.id.startsWith('rejeton') && u.hp > 0);
        case 'boss-menace': return !!s.battle?.telegraph;
        case 'dialogue': {
            // L’appel par les lucioles illustre le panneau de la planche.
            const { event } = currentDialogue(s, data);
            return s.node === data.world.start && event?.kind === 'talk' && event.speaker === 'Églantine';
        }
        case 'dialogue-pestouille': return !s.battle && repliqueExpressive(s, data) >= 0;
        case 'souffle': {
            const p = data.presentation;
            if (!p || !s.battle || next?.type !== 'battle' || !next.commands.some(command =>
                command.type === 'skill' && command.actorId === p.leader && command.skillId === p.breath)) return false;
            return ciblesSouffle(next, step(s, data, next).events, p.leader, p.breath).length > 0;
        }
        case 'village':
        case 'carte': return s.node === 'village.place' && s.party.length === 4;
        case 'inventaire': return s.node === 'temple.key' && !!s.inventory.root_key;
        case 'foret': return s.node === 'forest.camp' && !s.battle;
        case 'source': return s.node === 'forest.spring' && !s.battle;
        // Parvis du temple : la façade peinte, écran d'entrée (décision David 26/11, bouton).
        case 'parvis': return s.node === 'temple.parvis' && !s.battle;
        case 'temple': return s.node === 'temple.hall' && s.flags.includes('fresque_solved');
        case 'combat': return !!s.battle && !s.battle.units.some(u => u.boss);
        case 'boss': return !!s.battle?.units.some(u => u.boss);
        case 'recrutement': return cibleApaisee(s, next) !== undefined;
        case 'victoire': return s.finished;
    }
}

// Étapes rejouées sur le journal de la CAMPAGNE (la partie d'un joueur) et non sur la tranche : le Roncier
// y a ses PV ajustés au groupe (885 avec le groupe complet en Histoire), comme pour le joueur.
export const etapesDeCampagne: ReadonlySet<Etape> = new Set(['clinique', 'boss']);

export function rejeu(etape: Etape, data: GameData,
    critere = (s: GameState, action: GameAction | undefined) => correspond(etape, s, action, data), partie = etapesDeCampagne.has(etape)) {
    const initial = partie ? newCampaign(data, campagne.seed) : newGame(data, graineSlice);
    const log = partie ? campagne.log as ReplayLog : journalSlice;
    if (log.initialHash !== stateHash(initial)) throw new RangeError('État de départ incompatible avec le journal');
    let state = initial;
    const lines: string[] = [];
    const events: BattleEvent[][] = [];
    for (const next of [...log.actions, undefined]) {
        if (critere(state, next)) {
            return { state, events, hash: stateHash(state), lines, cible: cibleApaisee(state, next), action: next };
        }
        if (next) {
            const result = step(state, data, next);
            state = result.state;
            events.push(result.events);
            if (next.type === 'battle') lines.push(...result.lines);
        }
    }
    throw new Error(`Le journal de rejeu n’atteint pas « ${etape} ».`);
}

export const lireEtape = (value: string | null): Etape | undefined => etapes.find(etape => etape === value);
