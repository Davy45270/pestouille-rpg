// Replays golden versionnés : une graine, une version de règles et la liste exacte des actions jouées.
// Le rejeu doit retrouver l'empreinte d'état enregistrée. Un changement de règle qui modifie une empreinte
// exige de régénérer la fixture (GOLDEN_WRITE=1) et de justifier le changement dans le commit.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newGame, replayGame, stateHash, type GameAction, type RulesetVersion } from '@pestouille/engine';
import { data, playSlice } from './slice-bot';

interface Golden {
    description: string; seed: string; ruleset: RulesetVersion; actions: GameAction[];
    expected: { hash: string; node: string; quest: string; steps: number };
}
const DIR = 'tests/fixtures/golden';
const CASES: { file: string; seed: string; ruleset: RulesetVersion; description: string }[] = [
    { file: 'slice-1.1.json', seed: 'golden-histoire', ruleset: 'slice-1.1', description: 'Tranche verticale complète, règles slice-1.1, jouée par le bot de test.' },
    { file: 'v1.0.json', seed: 'golden-recettes', ruleset: 'v1.0', description: 'Même parcours sous les règles v1.0 (dégâts avec critique et variance).' }
];

if (process.env.GOLDEN_WRITE === '1') {
    for (const c of CASES) {
        const { state, actions } = playSlice(c.seed, data, c.ruleset);
        const golden: Golden = { description: c.description, seed: c.seed, ruleset: c.ruleset, actions,
            expected: { hash: stateHash(state), node: state.node, quest: state.quest.status, steps: actions.length } };
        writeFileSync(join(DIR, c.file), JSON.stringify(golden, null, 1) + '\n');
    }
}

const load = (file: string): Golden => JSON.parse(readFileSync(join(DIR, file), 'utf8')) as Golden;
const replay = (g: Golden, actions: readonly GameAction[] = g.actions) => {
    const initial = newGame(data, g.seed, g.ruleset);
    return replayGame(initial, data, { initialHash: stateHash(initial), actions });
};

describe('replays golden', () => {
    it('[E008][E235][E523] chaque version de règles a son replay golden versionné', () => {
        expect(existsSync(DIR)).toBe(true);
        const files = readdirSync(DIR).filter(f => f.endsWith('.json')).sort();
        expect(files).toEqual(CASES.map(c => c.file).sort());
        for (const f of files) expect(load(f).actions.length).toBeGreaterThan(50);
    });
    for (const c of CASES) {
        it(`[E235][E523][E872][E466][E521][E935] ${c.file} : le rejeu retrouve l'empreinte, le lieu et la quête enregistrés`, () => {
            const g = load(c.file);
            const result = replay(g);
            expect(result.events).toHaveLength(g.expected.steps);
            expect(result.state.node).toBe(g.expected.node);
            expect(result.state.quest.status).toBe(g.expected.quest);
            expect(result.hash).toBe(g.expected.hash);
        });
        it(`[E235] ${c.file} : retirer la dernière action change l'empreinte (le golden est discriminant)`, () => {
            const g = load(c.file);
            expect(replay(g, g.actions.slice(0, -1)).hash).not.toBe(g.expected.hash);
        });
    }
});
