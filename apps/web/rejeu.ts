import { currentDialogue, newGame, replayGame, step, type GameAction, type GameData, type GameState, type ReplayLog, type Unit } from '@pestouille/engine';
import { ciblesSouffle } from '@pestouille/renderer-phaser/souffle';
import journal from '../../web/journal-slice.json';

export const etapes = ['village', 'foret', 'temple', 'combat', 'boss', 'recrutement', 'dialogue', 'dialogue-pestouille', 'souffle', 'inventaire', 'carte', 'victoire'] as const;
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
        case 'temple': return s.node === 'temple.hall' && s.flags.includes('fresque_solved');
        case 'combat': return !!s.battle && !s.battle.units.some(u => u.boss);
        case 'boss': return !!s.battle?.units.some(u => u.boss);
        case 'recrutement': return cibleApaisee(s, next) !== undefined;
        case 'victoire': return s.finished;
    }
}

export function rejeu(etape: Etape, data: GameData) {
    const initial = newGame(data, graineSlice);
    let state = initial;
    const lines: string[] = [];
    for (const [index, next] of [...journalSlice.actions, undefined].entries()) {
        if (correspond(etape, state, next, data)) {
            const result = replayGame(initial, data, { ...journalSlice, actions: journalSlice.actions.slice(0, index) });
            return { ...result, lines, cible: cibleApaisee(result.state, next), action: next };
        }
        if (next) {
            const result = step(state, data, next);
            state = result.state;
            if (next.type === 'battle') lines.push(...result.lines);
        }
    }
    throw new Error(`Le journal du slice n’atteint pas « ${etape} ».`);
}

export const lireEtape = (value: string | null): Etape | undefined => etapes.find(etape => etape === value);
