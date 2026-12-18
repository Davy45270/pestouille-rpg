import { expect, it } from 'vitest';
import { narrate } from '../../apps/web/narrate';
import { type GameState, apercuRecrutement, battleRules, deserialize, newGame, serialize, retryMossling, step } from '@pestouille/engine';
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

function reservePleine() {
    let s = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true }).state;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    s = step(s, data, { type: 'interact' }).state;
    const feu = s.battle!.units.find(u => u.definitionId === 'flameling')!;
    s.reserve = Array.from({ length: 30 }, (_, i) => ({
        id: `flameling#${i + 1}`, definitionId: feu.definitionId, name: 'Flammèche', level: feu.level,
        xp: 0, hp: 1, mp: 0, creature: { stats: feu.stats, element: feu.element }
    }));
    s.bestiary = ['flameling'];
    expect(s.party).toHaveLength(4);
    return deserialize(serialize(s), data);
}

function capturer(s: GameState, jeu = data) {
    const b = s.battle!;
    const cible = b.units.find(u => u.definitionId === 'mossling')!;
    for (const u of b.units) if (u.team === 'enemy' && u !== cible) u.hp = 0;
    cible.hp = 1;
    b.rng = [1, 0, 1, 1];
    b.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
    return step(s, jeu, { type: 'battle', commands: [{ type: 'soothe', actorId: 'pestouille', targetId: cible.id }] });
}

it('quatre actifs et trente en réserve bloquent même le Moussin de quête, puis le camp libère une place', () => {
    const s = reservePleine();
    const refus = capturer(s);
    expect(refus.state.reserve).toHaveLength(30);
    expect(refus.state.party).toHaveLength(4);
    expect(refus.state.bestiary).not.toContain('mossling');
    expect(refus.state.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
    expect(refus.state.battle!.recruited).toEqual([]);
    expect(narrate(refus.events, data)).toContain('Réserve pleine : libère une place au camp');
    const reprise = deserialize(serialize(refus.state), data);
    expect(reprise).toEqual(refus.state);
    const action = { type: 'release', reserveId: s.reserve[0]!.id } as const;
    expect(step(reprise, data, action).state).toBe(reprise);
    let suite = step(reprise, data, { type: 'battle', commands: partyCommands(reprise, data) }).state;
    expect(suite.battle).toBeNull();
    for (const to of ['forest.glade', 'forest.spring', 'forest.camp']) suite = step(suite, data, { type: 'move', to }).state;
    expect(suite.node).toBe('forest.camp');
    suite = step(suite, data, action).state;
    expect(suite.reserve).toHaveLength(29);
    for (const to of ['forest.spring', 'forest.glade', 'forest.entry']) suite = step(suite, data, { type: 'move', to }).state;
    const fin = capturer(step(suite, data, { type: 'interact' }).state).state;
    expect(fin.sideQuests?.quest_moussin?.phase).toBe('READY');
    expect(fin.bestiary).toContain('mossling');
    expect(fin.reserve).toHaveLength(30);
    expect(fin.party).toHaveLength(4);
    expect(deserialize(serialize(fin), data).reserve.at(-1)).toMatchObject({ definitionId: 'mossling' });
});

it('au camp, seuls les compagnons créatures de réserve peuvent être relâchés', () => {
    const { state } = playSlice('graine-1');
    const camp = { ...state, node: 'forest.camp' };
    const action = { type: 'release', reserveId: state.reserve[0]!.id } as const;
    expect(step(state, data, action).state).toBe(state);
    expect(step(camp, data, action).state.reserve).toHaveLength(0);
    const echange = step(camp, data, { type: 'swap', activeId: 'nox', reserveId: action.reserveId }).state;
    for (const reserveId of ['nox', action.reserveId]) expect(step(echange, data, { ...action, reserveId }).state).toBe(echange);
});

it('une extension explicite à trente et une places conserve physiquement la recrue', () => {
    const jeu = { ...data, rules: { ...data.rules, reserveCapacity: 31 } };
    const fin = capturer(reservePleine(), jeu).state;
    expect(fin.reserve).toHaveLength(31);
    expect(deserialize(serialize(fin), jeu).reserve[30]?.definitionId).toBe('mossling');
    expect(() => deserialize(serialize(fin), data)).toThrow('invalide');
    expect(() => deserialize(serialize(fin))).toThrow('invalide');
});

it('une place active reste disponible même avec trente en réserve', () => {
    const s = reservePleine();
    const retire = s.party.pop()!;
    s.battle!.units = s.battle!.units.filter(u => u.id !== retire.id);
    const fin = capturer(s).state;
    expect(fin.reserve).toHaveLength(30);
    expect(fin.party[3]?.definitionId).toBe('mossling');
});

it('la quête du tutoriel ne réserve aucune place supplémentaire à une autre espèce', () => {
    const s = reservePleine();
    const b = s.battle!;
    const feu = b.units.find(u => u.definitionId === 'flameling')!;
    feu.recruitable = true;
    const rules = { ...battleRules(s, data, b), requiredRecruit: { species: 'mossling', exclusive: false } };
    expect(apercuRecrutement(b, b.units[0]!, feu.id, rules)).toEqual({ issue: 'refusee', raison: 'reserve_full' });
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

it('la reprise compte aussi les captures du combat en cours', () => {
    const s = reservePleine();
    const b = s.battle!;
    b.recruited.push({ ...b.units[0]!, id: 'mossling#1', definitionId: 'mossling' });
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('le journal explique le refus pour réserve pleine', () => {
    expect(narrate([{ type: 'rejected', reason: 'reserve_full' }], data)).toEqual(['Réserve pleine : libère une place au camp']);
});

it('le tutoriel remplit la place active disponible sans dépasser les trente en réserve', () => {
    let s = newGame(data, 'quête');
    s.reserve = reservePleine().reserve;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const b = s.battle!;
    const cible = b.units.find(u => u.definitionId === 'mossling')!;
    cible.hp = 1;
    expect(apercuRecrutement(b, b.units[0]!, cible.id, battleRules(s, data, b)).issue).toBe('garantie');
    const fin = deserialize(serialize(capturer(s).state), data);
    expect(fin.achieved).toContain('recruit_mossling');
    expect(fin.party[1]?.definitionId).toBe('mossling');
    expect(fin.reserve).toHaveLength(30);
});
