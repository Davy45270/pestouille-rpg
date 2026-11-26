import { IDBFactory } from 'fake-indexeddb';
import { expect, it, vi } from 'vitest';
import { deserialize, gridPosition, gridRoute, newGame, serialize, step, type GameAction, type GameState } from '@pestouille/engine';
import { mapProjection } from '@pestouille/renderer-phaser/layout';
import { commandeDirection } from '../../apps/web/commandes';
import { defaults, directionPour } from '../../apps/web/options';
import { narrate } from '../../apps/web/narrate';
import { loadSave, writeSave } from '../../apps/web/store';
import fixture from '../fixtures/commandes/clavier-village.json';
import { data, partyCommands } from '../unit/slice-bot';

it('[E080][E122][E130] du clavier au réducteur, à la projection et à l’instantané local', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    try {
        const original = newGame(data, fixture.seed);
        const before = structuredClone(original);
        const position = gridPosition(original, data)!;
        expect(position.at).toEqual(fixture.from);
        const direction = directionPour(defaults, fixture.key);
        expect(direction).toBe('right');
        if (!direction) throw new Error('Touche sans commande');
        const dto = commandeDirection(original, data, direction);
        if (!dto) throw new Error('Commande de déplacement absente');
        expect(dto).toEqual({ type: 'walk', to: fixture.to });

        const forbidden = step(original, data, { type: 'walk', to: fixture.invalid });
        expect(forbidden.state).toBe(original);
        expect(forbidden.events).toEqual([]);
        const moved = step(original, data, dto);
        expect(original).toEqual(before);
        expect(gridPosition(moved.state, data)?.at).toEqual(fixture.to);
        const map = data.maps![position.mapId]!;
        const project = mapProjection(map, { width: 960, height: 540 });
        const projected = gridPosition(moved.state, data)!;
        expect(project.point(projected.at)[0]).toBeGreaterThan(project.point(position.at)[0]);
        projected.at.x = 0;
        expect(gridPosition(moved.state, data)?.at).toEqual(fixture.to);

        const encounter = enterForest(moved.state);
        const command: GameAction = { type: 'battle', commands: partyCommands(encounter, data) };
        const round = step(encounter, data, command);
        expect(round).toEqual(step(encounter, data, command));
        expect(round.events).toContainEqual(expect.objectContaining({ type: 'damage', actorId: 'pestouille' }));
        expect(narrate(round.events, data)).toContainEqual(expect.stringContaining('Pestouille inflige'));
        const snapshot = serialize(round.state);
        expect(await writeSave(snapshot)).toBe(true);
        expect(await loadSave()).toBe(snapshot);
        expect(deserialize(snapshot)).toEqual(round.state);
    } finally {
        vi.unstubAllGlobals();
    }
});

function follow(state: GameState, target: string): GameState {
    const route = gridRoute(state, data, target);
    expect(route?.length, target).toBeGreaterThan(0);
    return route!.reduce((previous, command) => step(previous, data, command).state, state);
}

function enterForest(start: GameState): GameState {
    return follow(follow(start, 'village.forest_gate'), 'forest.entry');
}

it('[E936] la rencontre de forêt est atteignable et sa victoire libère le passage', () => {
    let state = newGame(data, 'graine-1');
    for (const target of ['village.inn', 'village.place', 'village.forge', 'village.place', 'village.home', 'village.place']) {
        state = follow(state, target);
    }
    expect(state.party).toHaveLength(4);
    state = enterForest(state);
    expect(state.node).toBe('forest.entry');
    expect(state.battle?.units.some(unit => unit.team === 'enemy')).toBe(true);
    for (let round = 0; state.battle && round < 30; round++) {
        state = step(state, data, { type: 'battle', commands: partyCommands(state, data) }).state;
    }
    expect(state.battle).toBeNull();
    expect(state.cleared).toContain('forest.entry');
    expect(follow(state, 'forest.glade').node).toBe('forest.glade');
});

it('[E081] rejoindre le lieu d’une alliée déclenche son dialogue et son recrutement une seule fois', () => {
    const start = newGame(data, 'interaction-contextuelle');
    expect(start.party.map(member => member.id)).toEqual(['pestouille']);
    const route = gridRoute(start, data, 'village.inn')!;
    expect(route.length).toBeGreaterThan(1);
    const approach = route.slice(0, -1).reduce((state, action) => step(state, data, action).state, start);
    expect(approach.party.map(member => member.id)).toEqual(['pestouille']);
    const arrival = step(approach, data, route.at(-1)!);
    expect(arrival.state.party.map(member => member.id)).toEqual(['pestouille', 'lila']);
    expect(arrival.lines).toContain(data.nodes['village.inn']!.name);
    const returned = follow(follow(arrival.state, 'village.place'), 'village.inn');
    expect(returned.party.map(member => member.id)).toEqual(['pestouille', 'lila']);
});

it('[E212] le raccourci vers le sanctuaire s’ouvre après avoir réuni le groupe', () => {
    // La porte de la forêt mène au parvis (façade peinte, décision David 26/11, bouton) ; la porte-arbre du parvis mène
    // au hall, fermée tant que le groupe n'est pas réuni.
    const atGate = { ...newGame(data, 'raccourci-sanctuaire'), node: 'forest.temple_gate' };
    expect(gridRoute(atGate, data, 'temple.parvis')).toContainEqual({ type: 'use_exit', id: 'enter_dungeon' });
    const atParvis = follow(atGate, 'temple.parvis');
    expect(atParvis.node).toBe('temple.parvis');
    expect(gridRoute(atParvis, data, 'temple.hall')).toBeUndefined();
    const prepared = { ...atParvis, flags: [...atParvis.flags, 'party_four'] };
    const route = gridRoute(prepared, data, 'temple.hall');
    expect(route).toContainEqual({ type: 'use_exit', id: 'porte_arbre' });
    expect(follow(prepared, 'temple.hall').node).toBe('temple.hall');
});
