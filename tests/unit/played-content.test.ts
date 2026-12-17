import { expect, it } from 'vitest';
import { deserialize, serialize, startReplayLog, replayGame, step } from '@pestouille/engine';
import { campaignRuleset, newCampaign } from '../../apps/web/campaign';
import { data, playSlice } from './slice-bot';

it('[E222][E223] le parcours du jeu rencontre douze ennemis ordinaires dont six espèces recrutables', () => {
    const seed = 'graine-1';
    const run = playSlice(seed, data, campaignRuleset);
    let state = newCampaign(data, seed);
    const enemies = new Set<string>();
    const recruits = new Set<string>();
    const bosses = new Set<string>();
    for (const action of run.actions) {
        state = step(state, data, action).state;
        for (const unit of state.battle?.units ?? []) {
            if (unit.team !== 'enemy' || unit.id.startsWith('rejeton#')) continue;
            if (unit.boss) bosses.add(unit.definitionId);
            else enemies.add(unit.definitionId);
            if (unit.recruitable) recruits.add(unit.definitionId);
        }
    }
    expect(state.finished).toBe(true);
    expect(enemies).toEqual(new Set(['crystalimp', 'dewdrop', 'emberdrake', 'flameling', 'groveguard', 'gustling',
        'moonmoth', 'mossling', 'nightmoth', 'prismite', 'riverwisp', 'stormwing']));
    expect(recruits).toEqual(new Set(['crystalimp', 'dewdrop', 'flameling', 'gustling', 'mossling', 'nightmoth']));
    expect(bosses).toEqual(new Set(['roncier']));
});

it('[E224] un seul journal du parcours joué termine la quête principale et réclame les quatorze quêtes secondaires', () => {
    const seed = 'graine-1';
    const initial = newCampaign(data, seed);
    const run = playSlice(seed, data, campaignRuleset, true);
    const { state } = replayGame(initial, data, { ...startReplayLog(initial), actions: run.actions });
    expect(state.node).toBe('village.place');
    expect(state.quest).toMatchObject({ questId: 'quest_first_flame', status: 'completed', rewarded: true });
    const completed = Object.values(state.sideQuests ?? {}).filter(quest => quest.phase === 'COMPLETED').map(quest => quest.questId);
    expect(completed.sort()).toEqual(['quest_blocs', 'quest_camp', 'quest_clairiere', 'quest_lanternes', 'quest_moussin',
        'quest_oree', 'quest_potager', 'quest_provisions', 'quest_relais', 'quest_retour', 'quest_reunion',
        'quest_sanctuaire', 'quest_source', 'quest_vigie']);
});

it.each(['discovery', 'story', 'tactical'] as const)('la difficulté %s est choisie à la création et conservée', difficulty => {
    expect(newCampaign(data, 'défaut').difficulty).toBe('story');
    const chosen = newCampaign(data, 'choix', difficulty);
    expect(deserialize(serialize(chosen)).difficulty).toBe(difficulty);
});
