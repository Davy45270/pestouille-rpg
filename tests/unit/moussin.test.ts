import { expect, it } from 'vitest';
import { apercuRecrutement, battleRules, deserialize, newGame, serialize, retryMossling, step } from '@pestouille/engine';
import { data, partyCommands, playSlice } from './slice-bot';

it.each(['graphe', 'grille'])('après trois victoires sans Moussin, l’orée offre encore une tentative en campagne (%s)', mode => {
    const { state } = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true });
    expect(state.rewardedEncounters).toEqual(expect.arrayContaining(['forest_intro', 'forest_spring', 'blocs_racines']));
    expect(state.bestiary).not.toContain('mossling');
    expect(state.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
    const gate = step(state, data, { type: 'move', to: 'village.forest_gate' }).state;
    const entry = step(gate, data, { type: 'move', to: 'forest.entry' }).state;
    expect(entry.node).toBe('forest.entry');
    const position = mode === 'grille' ? { ...entry, grid: data.mapLocations![entry.node]! } : entry;
    const retry = step(position, data, { type: 'interact' }).state;
    expect(retry.battle).not.toBeNull();
    expect.soft(retry.battle!.units.filter(u => u.recruitable).map(u => u.definitionId)).toEqual(['mossling']);
    expect(retry.battle?.units.some(u => u.definitionId === 'mossling' && u.recruitable)).toBe(true);
    // Isoler la fin du combat du tirage et des dégâts des renforts.
    const combat = retry.battle!;
    const cible = combat.units.find(u => u.definitionId === 'mossling')!;
    for (const u of combat.units) if (u.team === 'enemy' && u !== cible) u.hp = 0;
    combat.rng = [1, 0, 1, 1];
    combat.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
    const suite = step(retry, data, { type: 'battle', commands: [
        { type: 'soothe', actorId: 'pestouille', targetId: cible.id }
    ] }).state;
    expect(suite.bestiary).toContain('mossling');
    expect(suite.sideQuests?.quest_moussin?.phase).toBe('READY');
    expect(retryMossling(suite, data)).toBe(false);
    expect(suite.gold).toBe(entry.gold);
    expect(suite.party.map(m => m.xp)).toEqual(entry.party.map(m => m.xp));
});

it('la garantie du tutoriel reste réservée au Moussin', () => {
    let s = newGame(data, 'espèce');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const b = s.battle!;
    const flame = b.units.find(u => u.definitionId === 'flameling')!;
    const moss = b.units.find(u => u.definitionId === 'mossling')!;
    flame.hp = moss.hp = 1;
    const actor = b.units.find(u => u.id === 'pestouille')!;
    const rules = battleRules(s, data, b);
    expect(apercuRecrutement(b, actor, moss.id, rules).issue).toBe('garantie');
    expect.soft(apercuRecrutement(b, actor, flame.id, rules).issue).toBe('tirage');
    moss.hp = 0;
    b.rng = [1, 0, 1, 1];
    actor.stats.speed = 999;
    const win = step(s, data, { type: 'battle', commands: [{ type: 'soothe', actorId: actor.id, targetId: flame.id }] }).state;
    expect(win.bestiary).toContain('flameling');
    expect(win.achieved).not.toContain('recruit_mossling');
    expect(win.cleared).not.toContain('forest.entry');
});

it.each(['v1.0', 'slice-1.1'] as const)('une réserve pleine de Flammèches laisse une place au Moussin indispensable en %s', version => {
    const campagne = version === 'v1.0';
    let s = campagne ? playSlice('graine-1', data, version, true, { sansRecrutement: true }).state : newGame(data, 'quête');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    if (campagne) s = step(s, data, { type: 'interact' }).state;
    const feu = s.battle!.units.find(u => u.definitionId === 'flameling')!;
    s.reserve = Array.from({ length: 30 }, (_, i) => ({
        id: `flameling#${i + 1}`, definitionId: feu.definitionId, name: 'Flammèche', level: feu.level,
        xp: 0, hp: feu.hp, mp: feu.mp, creature: { stats: feu.stats, element: feu.element }
    }));
    s.bestiary = ['flameling'];
    s = deserialize(serialize(s));
    const b = s.battle!;
    const cible = b.units.find(u => u.definitionId === 'mossling')!;
    cible.hp = 1;
    const acteur = b.units.find(u => u.id === 'pestouille')!;
    expect(apercuRecrutement(b, acteur, cible.id, battleRules(s, data, b)).issue).toBe(campagne ? 'tirage' : 'garantie');
    for (const u of b.units) if (u.team === 'enemy' && u !== cible) u.hp = 0;
    b.rng = [1, 0, 1, 1];
    acteur.stats.speed = 999;
    const fin = step(s, data, { type: 'battle', commands: [{ type: 'soothe', actorId: acteur.id, targetId: cible.id }] }).state;
    expect(fin.bestiary).toContain('mossling');
    if (campagne) expect(fin.sideQuests?.quest_moussin?.phase).toBe('READY');
    else expect(fin.achieved).toContain('recruit_mossling');
});

it.each(['flameling', 'mossling'])('les deux recrutements dans le même combat valident la quête en commençant par %s', premiere => {
    let s = newGame(data, 'ordre');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    for (const espece of [premiere, premiere === 'flameling' ? 'mossling' : 'flameling']) {
        const b = s.battle!;
        const cible = b.units.find(u => u.definitionId === espece)!;
        cible.hp = 1;
        b.rng = [1, 0, 1, 1];
        b.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
        const resultat = step(s, data, { type: 'battle', commands: [
            { type: 'soothe', actorId: 'pestouille', targetId: cible.id }
        ] });
        expect(resultat.events).toContainEqual(expect.objectContaining({ type: 'soothed', targetId: cible.id }));
        s = resultat.state;
    }
    expect(s.battle).toBeNull();
    expect(s.bestiary).toEqual(expect.arrayContaining(['mossling', 'flameling']));
    expect(s.achieved).toContain('recruit_mossling');
    expect(s.cleared).toContain('forest.entry');
});

it('deux relances sans capture puis reprise sur la grille et recrutement sans forcer le combat', () => {
    let s = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true }).state;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const grille = data.mapLocations!['forest.entry']!;
    s = { ...s, grid: grille };
    const or = s.gold;
    for (let essai = 0; essai < 3; essai++) {
        expect(s.grid).toEqual(grille);
        expect(s.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
        s = step(deserialize(serialize(s), data), data, { type: 'interact' }).state;
        expect(s.battle).not.toBeNull();
        for (let tour = 0; s.battle && tour < 30; tour++) {
            const commands = partyCommands(s, data, { recruitMossling: tour === 0, useResources: true });
            const round = step(s, data, { type: 'battle', commands });
            if (tour === 0) expect(round.events.map(e => e.type)).toContain(essai < 2 ? 'soothe_failed' : 'recruited');
            s = round.state;
        }
        expect(s.battle).toBeNull();
        expect(s.gold).toBe(or);
    }
    expect(s.bestiary).toContain('mossling');
    expect(s.sideQuests?.quest_moussin?.phase).toBe('READY');
});
