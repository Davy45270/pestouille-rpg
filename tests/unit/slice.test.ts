import { describe, expect, it } from 'vitest';
import { difficultyProfiles, enemyStatsForDifficulty, recordStep, replayGame, startReplayLog, stateHash, step, newGame, gridExits, type BattleEvent, type DifficultyId, type GameState, type ReplayLog } from '@pestouille/engine';
import { data, playSlice } from './slice-bot';

describe('tranche verticale jouée par le bot', () => {
    it('T24 : de la place du village au Roncier, quête accomplie et première flamme obtenue', () => {
        const { state, log } = playSlice('graine-1');
        expect(state.quest.status).toBe('completed');
        expect(state.quest.done).toEqual(data.quest.steps);
        expect(state.inventory.first_flame).toBe(1);
        expect(state.reserve.map(r => r.definitionId)).toContain('mossling');
        expect(state.finished).toBe(true);
        expect(log).toContain('Le groupe est au complet.');
    });
    it('rejeu du parcours : même graine, mêmes actions → même empreinte', () => {
        expect(stateHash(playSlice('graine-2').state)).toBe(stateHash(playSlice('graine-2').state));
    });
    it('plusieurs graines : le slice reste gagnable', () => {
        for (const seed of ['a', 'b', 'c', 'd', 'e']) expect(playSlice(seed).state.quest.status).toBe('completed');
    });
    it('sur le parvis, la porte refuse trois membres puis laisse entrer les quatre compagnons', () => {
        let village = newGame(data, 'porte');
        for (const to of ['village.inn', 'village.place', 'village.forge', 'village.place']) {
            village = step(village, data, { type: 'move', to }).state;
        }
        const entrer = (groupe: GameState) => {
            let parvis: GameState = { ...groupe, node: 'temple.parvis', grid: { mapId: 'foret_murmures_parvis', at: { x: 17, y: 12 } } };
            for (const y of [11, 10, 9, 8]) parvis = step(parvis, data, { type: 'walk', to: { x: 17, y } }).state;
            parvis = step(parvis, data, { type: 'walk', to: { x: 16, y: 8 } }).state;
            expect(gridExits(parvis, data).map(exit => exit.id)).toContain('porte_arbre');
            return step(parvis, data, { type: 'use_exit', id: 'porte_arbre' });
        };
        expect(village.party).toHaveLength(3);
        expect(entrer(village)).toMatchObject({ state: { node: 'temple.parvis' }, lines: ['Passage fermé.'] });
        const complet = step(village, data, { type: 'move', to: 'village.home' }).state;
        expect(complet.party).toHaveLength(4);
        expect(entrer(complet).state).toMatchObject({ node: 'temple.hall', grid: { mapId: 'foret_murmures_dungeon' } });
    });
});

it('[E333][E373] victoire sur Roncier donne une flamme et 180 XP une seule fois', () => {
    const { state, log } = playSlice('roncier');
    expect(state.inventory.first_flame).toBe(1);
    expect(log.filter(entry => entry === 'Quête « first_flame » accomplie : 180 XP.')).toHaveLength(1);
    const xp = state.party.map(member => member.xp);
    const leaveBoss = step(state, data, { type: 'move', to: 'temple.antechamber' }).state;
    const returnToBoss = step(leaveBoss, data, { type: 'move', to: 'temple.boss' }).state;
    expect(returnToBoss.battle).toBeNull();
    expect(returnToBoss.inventory.first_flame).toBe(1);
    expect(returnToBoss.party.map(member => member.xp)).toEqual(xp);
});

it('[E052][E312] le groupe initial est borné à quatre et contient Pestouille', () => {
    expect(() => newGame({ ...data, startParty: ['lila'] }, 'group')).toThrow('Groupe initial invalide');
    expect(() => newGame({ ...data, startParty: ['pestouille', 'lila', 'borin', 'nox', 'extra'] }, 'group')).toThrow('Groupe initial invalide');
    expect(newGame({ ...data, startParty: ['pestouille', 'lila', 'borin', 'nox'] }, 'group').party).toHaveLength(4);
});

it('[E069][E367] défaite en combat et retour au checkpoint avec restauration du groupe', () => {
    let s = newGame(data, 'defeat');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const battle = s.battle;
    if (!battle) throw new Error('Combat attendu');
    const player = battle.units.find(actor => actor.team === 'player');
    if (!player) throw new Error('Joueur attendu');
    player.hp = 1;
    const defeated = step(s, data, { type: 'battle', commands: [] });
    expect(defeated.events.some(e => e.type === 'defeat')).toBe(true);
    expect(defeated.state.node).toBe('village.place');
    expect(defeated.state.battle).toBeNull();
    expect(defeated.state.party[0]?.hp).toBe(player.stats.hp);
    expect(player.hp).toBe(1);
});

it('[E517][E054][E313][E314][E519] les recrues de la réserve peuvent combattre après un échange hors combat', () => {
    const played = playSlice('reserve').state;
    const state = { ...played, node: 'forest.camp' };
    const creature = state.reserve.find(member => member.definitionId === 'mossling');
    if (!creature) throw new Error('Créature attendue en réserve');
    expect(state.party.some(member => member.id === creature.id)).toBe(false);
    const action = { type: 'swap', activeId: 'lila', reserveId: creature.id } as const;
    expect(step(state, data, { ...action, activeId: 'pestouille' }).state).toEqual(state);
    const exchanged = step(state, data, action).state;
    expect(exchanged.party.map(member => member.id)).toContain(creature.id);
    expect(exchanged.reserve.map(member => member.id)).toContain('lila');

    // Rejoue une rencontre de fixture depuis le village avec la même équipe.
    const fixture = { ...exchanged, node: 'village.forest_gate',
        cleared: exchanged.cleared.filter(node => node !== 'forest.entry') };
    const fight = step(fixture, data, { type: 'move', to: 'forest.entry' }).state;
    expect(fight.battle?.units).toContainEqual(expect.objectContaining({ id: creature.id, team: 'player', definitionId: 'mossling' }));
    expect(step(fight, data, { type: 'swap', activeId: creature.id, reserveId: 'lila' }).state).toEqual(fight);
});

it('[E048][E049][E050][E247] profils de difficulté versionnés, appliqués dès l’entrée en combat', () => {
    const offense = (difficulty: DifficultyId) => {
        let state = newGame(data, 'difficulty', 'slice-1.1', difficulty);
        for (const to of ['village.forest_gate', 'forest.entry']) state = step(state, data, { type: 'move', to }).state;
        return state.battle?.units.find(unit => unit.team === 'enemy')?.stats.attack;
    };
    const story = offense('story');
    if (story === undefined) throw new Error('Ennemi attendu');
    expect(story).toBe(data.encounters.forest_intro?.foes[0]?.stats.attack);
    expect(offense('discovery')).toBe(Math.floor(story * 0.8));
    expect(offense('tactical')).toBe(Math.floor(story * 1.2));
    expect(Object.values(difficultyProfiles).map(profile => profile.version)).toEqual([1, 1, 1]);
    const reference = { hp: 100, mp: 20, attack: 100, defense: 20, magic: 100, resistance: 20, speed: 10, luck: 5 };
    expect(enemyStatsForDifficulty(reference, 'discovery')).toEqual({ ...reference, attack: 80, magic: 80 });
    expect(enemyStatsForDifficulty(reference, 'story')).toEqual(reference);
    expect(enemyStatsForDifficulty(reference, 'tactical')).toEqual({ ...reference, attack: 120, magic: 120 });
});

it('[E060] de la rencontre au bestiaire et à la réserve après affaiblissement et apaisement', () => {
    const { actions, state } = playSlice('bestiary');
    let replay = newGame(data, 'bestiary');
    for (const action of actions) {
        if (action.type === 'battle' && action.commands.some(command => command.type === 'soothe')) {
            const mossling = replay.battle?.units.find(unit => unit.definitionId === 'mossling');
            expect(mossling?.hp).toBeGreaterThan(0);
            expect(mossling?.hp).toBeLessThanOrEqual((mossling?.stats.hp ?? 0) * 0.3);
            expect(replay.bestiary).toEqual([]);
        }
        replay = step(replay, data, action).state;
    }
    expect(replay).toEqual(state);
    expect(state.bestiary).toEqual(['mossling']);
    expect(state.reserve.filter(member => member.definitionId === 'mossling')).toHaveLength(1);
});

it('[E144][E339] journal local facultatif, rejeu de la partie et événements ordonnés', () => {
    const run = playSlice('recorded');
    const initial = newGame(data, 'recorded');
    let state = initial;
    let log = startReplayLog(state);
    const events: BattleEvent[][] = [];
    expect(recordStep(initial, data, run.actions[0]!).log).toBeUndefined();
    for (const action of run.actions) {
        const result = recordStep(state, data, action, log);
        state = result.state;
        if (!result.log) throw new Error('Journal attendu');
        log = result.log;
        events.push(result.events);
    }
    expect(log.actions).toEqual(run.actions);
    expect(log.actions).not.toBe(run.actions);
    expect(replayGame(initial, data, JSON.parse(JSON.stringify(log)) as ReplayLog)).toEqual({
        state: run.state, events, hash: stateHash(run.state)
    });
    expect(() => replayGame(newGame(data, 'other'), data, log)).toThrow('État de départ incompatible');
    expect(initial.finished).toBe(false);
});

it('[E495][E079][E497] les choix déclaratifs ouvrent des branches exclusives selon leurs prérequis', () => {
    const place = 'village.place';
    const branchData = {
        ...data,
        nodes: { ...data.nodes, [place]: { name: 'Place', event: { kind: 'talk' as const, speaker: 'Guide', lines: [], choices: [
            { id: 'forest', flag: 'forest_invitation', lines: ['Va vers la forêt.'] },
            { id: 'temple', flag: 'temple_invitation', requires: ['party_four'], step: 'meet_lila', lines: ['Va vers le temple.'] }
        ] } } }
    };
    const origin = newGame(branchData, 'dialogue');
    const choose = (state: typeof origin, choiceId: string) => step(state, branchData, { type: 'choose_dialogue', choiceId });
    expect(choose(origin, 'temple').state).toEqual(origin);
    const forest = choose(origin, 'forest');
    expect(forest).toMatchObject({ state: { flags: ['forest_invitation'], dialogueChoices: { [place]: 'forest' } },
        lines: ['Va vers la forêt.'], events: [{ type: 'dialogue_choice', targetId: 'forest' }] });
    expect(choose({ ...forest.state, flags: [...forest.state.flags, 'party_four'] }, 'temple').events).toEqual([]);
    const temple = choose({ ...origin, flags: ['party_four'] }, 'temple').state;
    expect(temple.flags).toEqual(['party_four', 'temple_invitation']);
    expect(temple.quest.done).toEqual(['meet_lila']);
    expect(origin.dialogueChoices).toEqual({});
});

it('[E185] deux lieux du même encounter ne dupliquent ni or, ni XP, ni butin dans la partie', () => {
    const foe = data.encounters.forest_intro?.foes[0];
    if (!foe) throw new Error('Créature de test attendue');
    const nodeEvent = { kind: 'battle', encounter: 'shared' } as const;
    const scenario = {
        ...data,
        encounters: { shared: { foes: [{ ...foe, stats: { ...foe.stats, hp: 1 } }], xp: 20, gold: 5, loot: { healing_herb: 1 } } },
        nodes: {
            ...data.nodes, 'forest.entry': { name: 'Orée', event: nodeEvent },
            'forest.glade': { name: 'Clairière', event: nodeEvent }
        }
    };
    const move = (state: GameState, to: string) => step(state, scenario, { type: 'move', to }).state;
    const win = (state: GameState) => step(state, scenario, { type: 'battle',
        commands: [{ type: 'attack', actorId: 'pestouille', targetId: `${foe.definitionId}-1` }] }).state;
    const fresh = newGame(scenario, 'same encounter');
    const first = win(move(move(fresh, 'village.forest_gate'), 'forest.entry'));
    expect(first.inventory.healing_herb).toBe(4);
    expect(first.gold).toBe(5);
    expect(first.party[0]?.xp).toBe((fresh.party[0]?.xp ?? 0) + 20);
    const second = win(move(first, 'forest.glade'));
    expect(second.cleared).toContain('forest.glade');
    expect(second.inventory).toEqual(first.inventory);
    expect(second.gold).toBe(first.gold);
    expect(second.party[0]?.xp).toBe(first.party[0]?.xp);
});

it('[E055] le lieu de rencontre relie un drapeau de scénario et la maîtrise du héros au recrutement', () => {
    const origin = data.nodes['forest.entry'];
    const hero = data.heroes.pestouille;
    if (!origin || !hero || origin.event?.kind !== 'battle') throw new Error('Scène de test attendue');
    const scenario = {
        ...data,
        heroes: { ...data.heroes, pestouille: { ...hero, recruitmentMastery: 2 } },
        nodes: { ...data.nodes, 'forest.entry': { ...origin, event: { ...origin.event,
            recruitment: { flag: 'recruit_training', minMastery: 2 } } } }
    };
    const fresh = newGame(scenario, 'training');
    const gate = step(fresh, scenario, { type: 'move', to: 'village.forest_gate' }).state;
    const encounter = (state: GameState, gameData = scenario) => {
        const fight = step(state, gameData, { type: 'move', to: 'forest.entry' }).state;
        const target = fight.battle?.units.find(u => u.team === 'enemy' && u.recruitable);
        if (!target) throw new Error('Cible de recrutement attendue');
        target.hp = Math.floor(target.stats.hp * 0.3);
        return step(fight, gameData, { type: 'battle', commands: [{ type: 'soothe', actorId: 'pestouille', targetId: target.id }] });
    };
    const trained = { ...gate, flags: ['recruit_training'] };
    const inexperienced = { ...scenario, heroes: { ...scenario.heroes, pestouille: { ...hero, recruitmentMastery: 1 } } };
    for (const invalid of [encounter(gate), encounter(trained, inexperienced)]) {
        expect(invalid.events.some(e => e.type === 'rejected' && e.reason === 'recruitment_locked')).toBe(true);
    }
    expect(encounter(trained).events.some(e => e.type === 'soothed')).toBe(true);
});

it('[E179] une nouvelle recrue ne reprend pas l’identifiant d’un compagnon KO', () => {
    const { state } = playSlice('recruit instance');
    const creature = state.reserve.find(member => member.definitionId === 'mossling');
    if (!creature) throw new Error('Recrue attendue');
    const fixture = {
        ...state, node: 'village.forest_gate', cleared: state.cleared.filter(node => node !== 'forest.entry'),
        party: state.party.map(member => member.id === 'lila' ? { ...creature, hp: 0 } : member),
        reserve: state.reserve.filter(member => member.id !== creature.id)
    };
    const fight = step(fixture, data, { type: 'move', to: 'forest.entry' }).state;
    const target = fight.battle?.units.find(unit => unit.team === 'enemy' && unit.definitionId === 'mossling');
    if (!target) throw new Error('Cible attendue');
    target.hp = Math.floor(target.stats.hp * 0.3);
    const outcome = step(fight, data, { type: 'battle', commands: [{ type: 'soothe', actorId: 'pestouille', targetId: target.id }] });
    expect(outcome.state.battle?.recruited.map(unit => unit.id)).toEqual(['mossling#2']);
    expect(outcome.state.party.find(member => member.id === creature.id)?.hp).toBe(0);
});

it('une fausse annonce du joueur ne remplace ni sa commande ni la télégraphie ennemie', () => {
    let s = newGame(data, 'annonce');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const defend = { type: 'defend', actorId: 'pestouille' } as const;
    const expected = step(s, data, { type: 'battle', commands: [defend] });
    const result = step(s, data, { type: 'battle', commands: [
        { type: 'telegraph', actorId: 'pestouille', skillId: 'bramble_storm' }, defend
    ] });
    expect(result).toEqual(expected);
});

it('une fausse annonce ne remplace pas la télégraphie déjà posée par le Roncier', () => {
    const { actions } = playSlice('graine-1');
    let s = newGame(data, 'graine-1');
    for (const action of actions) {
        s = step(s, data, action).state;
        if (s.battle?.telegraph) break;
    }
    const boss = s.battle!.units.find(u => u.boss)!;
    expect(s.battle!.telegraph).toEqual({ actorId: boss.id, skillId: 'bramble_storm' });
    const defend = { type: 'defend', actorId: 'pestouille' } as const;
    const attendu = step(s, data, { type: 'battle', commands: [defend] });
    const tour = step(s, data, { type: 'battle', commands: [
        { type: 'telegraph', actorId: 'pestouille', skillId: 'thorn_strike' }, defend
    ] });
    expect(tour).toEqual(attendu);
});
