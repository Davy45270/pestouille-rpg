import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { deserialize, encounterAt, gridPosition, newGame, samePoint, step } from '@pestouille/engine';
import { saveAfter } from '../../apps/web/sauvegarde';
import { loadSave } from '../../apps/web/store';
import { data, playSlice } from './slice-bot';

it.each(['slice-1.1', 'v1.0'] as const)('Sauvegarde hors combat ⇒ reprise identique avec catalogue (%s)', async regles => {
    const { actions, state } = playSlice('graine-1', data, regles);
    expect(state.quest.status).toBe('completed');
    let partie = newGame(data, 'graine-1', regles);
    let derniere: typeof partie | undefined;
    for (const action of actions) {
        const avant = partie;
        partie = step(avant, data, action).state;
        await saveAfter(avant, partie, action, texte => {
            expect(partie.battle).toBeNull();
            derniere = deserialize(texte, data);
            expect(derniere).toEqual(partie);
            return Promise.resolve(true);
        });
    }
    expect(derniere).toEqual(state);
    if (regles === 'slice-1.1') expect(state.reserve.some(m => m.creature)).toBe(true);
});

it('[E053] le recrutement excédentaire entre en réserve et le camp échange les membres', () => {
    const initial = newGame(data, 'graine-1', 'slice-1.1');
    let state = initial;
    for (const action of playSlice('graine-1').actions) {
        state = step(state, data, action).state;
        if (state.node === 'forest.camp' && state.reserve.length) break;
    }
    expect(state.party).toHaveLength(4);
    const recruit = state.reserve[0]!;
    expect(recruit.creature).toBeDefined();
    const member = state.party[1]!;
    const exchange = { type: 'swap', activeId: member.id, reserveId: recruit.id } as const;
    const before = structuredClone(state);
    const result = step(state, data, exchange).state;
    expect(result.party[1]).toEqual(recruit);
    expect(result.reserve).toContainEqual(member);
    expect(state).toEqual(before);
    const away = step(state, data, { type: 'move', to: 'forest.temple_gate' }).state;
    expect(away.node).toBe('forest.temple_gate');
    expect(step(away, data, exchange).state).toBe(away);
    const fourth = state.party[3]!;
    const guest = 'compagnon_fixture';
    const extra = {
        ...data,
        heroes: { ...data.heroes, [guest]: { ...data.heroes[fourth.id]!, name: 'Compagnon' } },
        nodes: { ...data.nodes, 'forest.temple_gate': {
            name: 'Col', event: { kind: 'join' as const, hero: guest, step: 'rejoindre', lines: [] }
        } }
    };
    const joined = step(state, extra, { type: 'move', to: 'forest.temple_gate' }).state;
    expect(joined.party).toHaveLength(4);
    expect(joined.reserve.map(entry => entry.id)).toContain(guest);
});

it('[E084] chaque combat de campagne correspond à un repère et les autres cases restent paisibles', () => {
    const encounters = new Set(Object.keys(data.encounters));
    for (const [node, entry] of Object.entries(data.nodes)) {
        const events = [entry.event, ...(entry.questEvents ?? []).map(event => event.event)];
        for (const event of events) {
            if (event?.kind !== 'battle' && event?.kind !== 'boss') continue;
            const location = data.mapLocations?.[node];
            expect(location, node).toBeDefined();
            expect(data.maps?.[location!.mapId]?.terrain[location!.at.y]?.[location!.at.x], node).toBe('.');
            if (event.kind === 'battle') encounters.delete(event.encounter);
        }
    }
    expect([...encounters]).toEqual([]);
    const markedByMap = Object.values(data.mapLocations ?? {});
    for (const seed of ['paisible', 'orage', 'luciole']) {
        const initial = newGame(data, seed);
        for (const map of Object.values(data.maps ?? {})) {
            const positions = new Set(markedByMap.filter(location => location.mapId === map.id)
                .map(({ at }) => `${at.x},${at.y}`));
            for (const [y, row] of map.terrain.entries()) {
                for (const [x, cell] of Array.from(row).entries()) {
                    const to = { x: x + 1, y };
                    if (cell !== '.' || row[to.x] !== '.' || positions.has(`${to.x},${to.y}`)) continue;
                    const state = { ...initial, grid: { mapId: map.id, at: { x, y } } };
                    const result = step(state, data, { type: 'walk', to }).state;
                    if (result.battle || !samePoint(gridPosition(result, data)!.at, to)) {
                        throw new Error(`Pas sans ennemi invalide : ${map.id} (${to.x}, ${to.y})`);
                    }
                }
            }
        }
    }
});

it('[E084] un combat de quête se voit et démarre sur la case de son repère', () => {
    const { mapId, at } = data.mapLocations!['forest.glade']!;
    const state = {
        ...newGame(data, 'clairiere'), node: 'forest.glade', cleared: ['forest.glade'],
        grid: { mapId, at: { x: at.x + 1, y: at.y } },
        questEventsPlayed: ['clairiere_murmures', 'clairiere_ecoute'],
        sideQuests: { quest_clairiere: { questId: 'quest_clairiere', phase: 'ACTIVE' as const, progress: {}, seenEvents: [] } }
    };
    expect(encounterAt(state, data, state.node)).toBe('clairiere_phalenes');
    expect(step(state, data, { type: 'interact' }).state.battle).toBeNull();
    const contact = step(state, data, { type: 'walk', to: at }).state;
    expect(contact.activeQuestEvent).toBe('clairiere_phalenes');
    expect(contact.battle?.units.some(unit => unit.team === 'enemy')).toBe(true);
});

it('[E085] écrit au déplacement sûr et au repos et conserve cette sauvegarde pendant le combat', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    try {
        const initial = newGame(data, 'repos');
        const travel = { type: 'move', to: 'village.clinic' } as const;
        const clinic = step(initial, data, travel).state;
        expect(await saveAfter(initial, clinic, travel)).toBe(true);
        expect(deserialize((await loadSave())!).node).toBe(travel.to);
        const injured = { ...clinic, party: clinic.party.map(member => ({ ...member, hp: 1 })) };
        const rest = { type: 'rest' } as const;
        const recovered = step(injured, data, rest).state;
        expect(await saveAfter(injured, recovered, rest)).toBe(true);
        expect(deserialize((await loadSave())!).party[0]!.hp).toBeGreaterThan(1);
        const gate = { ...recovered, node: 'village.forest_gate' };
        const contact = { type: 'move', to: 'forest.entry' } as const;
        const fighting = step(gate, data, contact).state;
        expect(fighting.battle).not.toBeNull();
        const snapshot = await loadSave();
        expect(await saveAfter(gate, fighting, contact)).toBeUndefined();
        expect(await saveAfter(fighting, fighting, rest)).toBeUndefined();
        expect(await loadSave()).toBe(snapshot);
    } finally {
        vi.unstubAllGlobals();
    }
});
