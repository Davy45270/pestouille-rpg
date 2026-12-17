import { expect, it } from 'vitest';
import { step } from '@pestouille/engine';
import { data, playSlice } from './slice-bot';

it('après trois victoires sans Moussin, l’orée offre encore une tentative en campagne', () => {
    const { state } = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true });
    expect(state.rewardedEncounters).toEqual(expect.arrayContaining(['forest_intro', 'forest_spring', 'blocs_racines']));
    expect(state.bestiary).not.toContain('mossling');
    expect(state.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
    const gate = step(state, data, { type: 'move', to: 'village.forest_gate' }).state;
    const entry = step(gate, data, { type: 'move', to: 'forest.entry' }).state;
    expect(entry.node).toBe('forest.entry');
    const retry = step(entry, data, { type: 'interact' }).state;
    expect(retry.battle?.units.some(u => u.definitionId === 'mossling' && u.recruitable)).toBe(true);
});
