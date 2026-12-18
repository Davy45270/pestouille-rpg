import { expect, it } from 'vitest';
import { newGame, step } from '@pestouille/engine';
import { campaignRuleset } from '../../apps/web/campaign';
import { data, playSlice } from './slice-bot';

it.each(['graine-1', 'graine-3', 'alpha', 'beta-7'])(
    '%s : chaque rencontre en deux à quatre tours, puis trois phases du Roncier en six à huit tours', seed => {
    const { actions } = playSlice(seed, data, campaignRuleset, true);
    let state = newGame(data, seed, campaignRuleset);
    const expected = new Set([
        'oree_sentier', 'camp_braises', 'clairiere_phalenes', 'moussin_givre', 'potager_gouttes',
        'source_rafales', 'blocs_racines', 'lanternes_ombres', 'relais_gardiens',
        'forest_intro', 'forest_glade', 'forest_spring'
    ]);
    const phases = new Set<string>();
    let debutRoncier: { pv: number; groupe: number } | undefined;
    const seen = new Map<string, number>();
    for (const action of actions) {
        const { state: next, events } = step(state, data, action);
        const event = data.nodes[state.node]?.event;
        const id = state.activeQuestEvent ?? (event?.kind === 'battle' ? event.encounter : event?.kind === 'boss' ? 'roncier' : undefined);
        if (id && state.battle) {
            if (state.battle.bossPhase !== null) phases.add(state.battle.bossPhase);
            const roncier = state.battle.units.find(u => u.boss);
            if (roncier && state.battle.round === 1 && !debutRoncier) {
                debutRoncier = { pv: roncier.stats.hp, groupe: state.battle.units.filter(u => u.team === 'player' && u.hp > 0).length };
            }
            if (!next.battle && (expected.has(id) || id === 'roncier')) {
                expect(events.some(event => event.type === 'victory'), id).toBe(true);
                if (id === 'roncier') expect(state.battle.summonCount, 'invocation du rejeton en phase B').toBeGreaterThan(0);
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
    // E329/E398 amendées (décision de David du 26/11, option B) : 420 PV de référence, ajustés selon la taille
    // du groupe ; en Histoire avec le groupe complet, le Roncier a 885 PV et passe par ses trois phases.
    expect(state.difficulty).toBe('story');
    expect(debutRoncier, 'Roncier affronté avec le groupe complet, à 885 PV').toEqual({ pv: 885, groupe: 4 });
    expect([...phases]).toEqual(['A', 'B', 'C']);
});
