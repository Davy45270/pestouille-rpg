import { step, type GameAction, type GameData, type GameState, type StepResult } from './game.ts';
import { stateHash } from '@pestouille/core';

export interface ReplayLog {
    initialHash: string; actions: readonly GameAction[];
}

export const startReplayLog = (state: GameState): ReplayLog => ({ initialHash: stateHash(state), actions: [] });

export function recordStep(
    state: GameState, data: GameData, action: GameAction, log?: ReplayLog
): StepResult & { log?: ReplayLog } {
    const result = step(state, data, action);
    if (log === undefined) return result;
    return { ...result, log: { initialHash: log.initialHash, actions: [...log.actions, structuredClone(action)] } };
}

export function replayGame(initial: GameState, data: GameData, log: ReplayLog) {
    if (log.initialHash !== stateHash(initial)) throw new RangeError('État de départ incompatible avec le journal');
    let state = initial;
    const events = [];
    for (const action of log.actions) {
        const result = step(state, data, action);
        state = result.state;
        events.push(result.events);
    }
    return { state, events, hash: stateHash(state) };
}
