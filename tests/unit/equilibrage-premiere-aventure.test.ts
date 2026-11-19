import { expect, it } from 'vitest';
import { newGame, step } from '@pestouille/engine';
import { campaignRuleset } from '../../apps/web/campaign';
import { data, playSlice } from './slice-bot';

it('neuf nouvelles rencontres en deux à quatre tours, puis trois phases du Roncier en six à huit tours', () => {
    const seed = 'graine-1';
    const { actions } = playSlice(seed, data, campaignRuleset, true);
    let state = newGame(data, seed, campaignRuleset);
    const expected = new Set([
        'oree_sentier', 'camp_braises', 'clairiere_phalenes', 'moussin_givre', 'potager_gouttes',
        'source_rafales', 'blocs_racines', 'lanternes_ombres', 'relais_gardiens'
    ]);
    const phases = new Set<string>();
    const seen = new Map<string, number>();
    for (const action of actions) {
        const { state: next, events } = step(state, data, action);
        const id = state.activeQuestEvent ?? (state.node === 'temple.boss' ? 'roncier' : undefined);
        if (id && state.battle) {
            if (state.battle.bossPhase !== null) phases.add(state.battle.bossPhase);
            if (!next.battle && (expected.has(id) || id === 'roncier')) {
                expect(events.some(event => event.type === 'victory'), id).toBe(true);
                expect(seen.has(id), id).toBe(false);
                seen.set(id, state.battle.round);
            }
        }
        state = next;
    }
    expect(new Set(seen.keys())).toEqual(new Set([...expected, 'roncier']));
    for (const id of expected) {
        expect(seen.get(id), id).toBeGreaterThanOrEqual(2);
        expect(seen.get(id), id).toBeLessThanOrEqual(4);
    }
    expect(seen.get('roncier')).toBeGreaterThanOrEqual(6);
    expect(seen.get('roncier')).toBeLessThanOrEqual(8);
    expect([...phases]).toEqual(['A', 'B', 'C']);
});
