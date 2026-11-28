import decor from '../../content/world/mvp-decor.json';
import village from '../../content/maps/village_lucioles/overworld.json';
import forest from '../../content/maps/foret_murmures/overworld.json';
import temple from '../../content/maps/foret_murmures/dungeon.json';
import { expect, it } from 'vitest';
import { deserialize, facingAfterStep, gridPosition, gridRoute, newGame, serialize, solveMap, step, type Facing, type GameState, type TilePoint } from '@pestouille/engine';
import { data, playSlice } from './slice-bot';

const walk = (state: GameState, to: TilePoint) => step(state, data, { type: 'walk', to }).state;

it('le moteur oriente Pestouille à chaque pas cardinal et conserve sa pose sans déplacement', () => {
    const map = data.maps!.village_lucioles_overworld!;
    const start = { ...newGame(data, 'orientation'), grid: { mapId: map.id, at: { x: 20, y: 12 } } };
    const origin = gridPosition(start, data)!;
    const cases: [number, number, Facing][] = [[0, -1, 'north'], [0, 1, 'south'], [-1, 0, 'west'], [1, 0, 'east']];
    for (const [dx, dy, facing] of cases) {
        const moved = walk(start, { x: origin.at.x + dx, y: origin.at.y + dy });
        expect(moved, facing).not.toBe(start);
        expect(facingAfterStep('east', origin, gridPosition(moved, data))).toBe(facing);
    }
    expect(facingAfterStep('north', origin, gridPosition(walk(start, origin.at), data))).toBe('north');
    expect(facingAfterStep('west')).toBe('west');
    expect(facingAfterStep('south', origin, { ...origin, mapId: 'autre' })).toBe('south');
});

it('[E384][E498] les trois décors livrés bloquent des cases intérieures et laissent tous les repères accessibles', () => {
    for (const map of Object.values(data.maps!)) {
        // Le parvis du temple (décision David 26/11, bouton) suit la façade peinte : 30×14 ; les plans d'origine, 32×24.
        expect([map.width, map.height]).toEqual(map.id === 'foret_murmures_parvis' ? [30, 14] : [32, 24]);
        expect(map.terrain.slice(1, -1).some(row => row.slice(1, -1).includes('#')), map.id).toBe(true);
        const goals = [...map.exits, ...map.entities, ...Object.values(data.mapLocations!).filter(l => l.mapId === map.id)];
        for (const { at } of goals) expect(solveMap(map, map.spawn, at).status, `${map.id} ${at.x},${at.y}`).toBe('solved');
    }
});

it('[E011][E251] les terrains jouables du MVP intègrent les empreintes des décors', () => {
    for (const original of [village, forest, temple]) {
        if (!(original.id in decor)) throw new Error(`Décor absent pour ${original.id}`);
        const footprints = decor[original.id as keyof typeof decor];
        const map = data.maps?.[original.id];
        expect(map?.terrain, original.id).toBeDefined();
        if (original.id === village.id) expect(map?.terrain, original.id).toEqual(original.terrain);
        else expect(map?.terrain, original.id).not.toEqual(original.terrain);
        for (const { x, y, width, height } of footprints) {
            for (let row = y; row < y + height; row++) {
                expect(map!.terrain[row]?.slice(x, x + width), `${original.id} ${x},${row}`).toBe('#'.repeat(width));
            }
        }
        expect(map?.spawn).toEqual(original.spawn);
    }
});

it('un pas est cardinal, quitte le repère et garde ses coordonnées en sauvegarde', () => {
    const start = newGame(data, 'pas');
    const at = gridPosition(start, data)!.at;
    const next = { x: at.x + 1, y: at.y };
    expect(walk(start, { x: at.x + 1, y: at.y + 1 })).toBe(start);
    const moved = walk(start, next);
    expect(gridPosition(moved, data)?.at).toEqual(next);
    expect(gridPosition(start, data)?.at).toEqual(at);
    expect(gridPosition(deserialize(serialize(moved)), data)?.at).toEqual(next);

    const map = data.maps![gridPosition(start, data)!.mapId]!;
    expect(map.terrain[7]?.[8]).toBe('#');
    const besideHouse = { ...start, grid: { mapId: map.id, at: { x: 7, y: 7 } } };
    expect(walk(besideHouse, { x: 8, y: 7 })).toBe(besideHouse);
});

it('[E384][E498] la sortie exige sa case et ses drapeaux, puis la rencontre se déclenche au pas suivant', () => {
    const start = newGame(data, 'sortie');
    const cross = { type: 'use_exit', id: 'exit_next' } as const;
    expect(step(start, data, cross).state).toBe(start);
    const gate = gridRoute(start, data, 'village.forest_gate')!.reduce((s, action) => step(s, data, action).state, start);
    expect(gate.node).toBe('village.forest_gate');
    const id = gridPosition(gate, data)!.mapId;
    const map = data.maps![id]!;
    const scenario = { ...data, maps: { ...data.maps, [id]: {
        ...map, exits: map.exits.map(exit => ({ ...exit, requiredFlags: ['inconnu'] }))
    } } };
    expect(step(gate, scenario, cross).state).toBe(gate);
    expect(gridRoute(gate, scenario, 'forest.entry')).toBeUndefined();
    const forest = step(gate, data, cross).state;
    expect(forest.node).toBe('forest.entry');
    expect(forest.battle).toBeNull();
    const mapForest = data.maps!.foret_murmures_overworld!;
    expect(gridPosition(forest, data)?.at).toEqual(mapForest.arrival);
    expect(walk(forest, mapForest.spawn).battle).not.toBeNull();
});

it.each([false, true])('le journal marche jusqu’au sanctuaire et revient au village (quêtes secondaires : %s)', sideQuests => {
    const run = playSlice('graine-1', data, 'slice-1.1', sideQuests);
    let state = newGame(data, 'graine-1');
    const { id, spawn } = data.maps!.village_lucioles_overworld!;
    state = { ...state, grid: { mapId: id, at: { ...spawn } } };
    const returnNodes = ['temple.antechamber', 'temple.key', 'temple.switches', 'temple.blocks', 'temple.hall',
        'temple.parvis', 'forest.temple_gate', 'forest.entry', 'village.forest_gate', 'village.place'];
    const actions = sideQuests ? run.actions : [...run.actions, ...returnNodes.map(to => ({ type: 'move', to } as const))];
    for (const action of actions) {
        if (action.type !== 'move') { state = step(state, data, action).state; continue; }
        const route = gridRoute(state, data, action.to);
        expect(route, `${state.node} → ${action.to}`).toBeDefined();
        for (const move of route!) {
            const next = step(state, data, move).state;
            expect(next, JSON.stringify(move)).not.toBe(state);
            state = next;
        }
        expect(state.node).toBe(action.to);
        expect(gridPosition(state, data)?.at).toEqual(data.mapLocations![action.to]?.at);
    }
    expect(state.node).toBe('village.place');
    for (const flag of ['blocks_solved', 'switches_solved', 'root_key', 'flame_1']) expect(state.flags).toContain(flag);
    expect(state.quest.status).toBe('completed');
    expect(state.sideQuests?.quest_retour?.phase).toBe(sideQuests ? 'COMPLETED' : 'READY');
});

it('dans le sanctuaire, pousser déplace le groupe sur le plan et la clé verrouille le boss', () => {
    const start = newGame(data, 'sanctuaire');
    const hall = { ...start, node: 'temple.hall', flags: ['party_four'] };
    const route = gridRoute(hall, data, 'temple.blocks')!;
    const blocks = route.reduce((s, action) => step(s, data, action).state, hall);
    const anchor = data.mapLocations!['temple.blocks']!.at;
    expect(blocks.puzzle?.kind).toBe('blocks');
    const pushed = step(blocks, data, { type: 'push', dir: 'down' }).state;
    expect(gridPosition(pushed, data)?.at).toEqual({ x: anchor.x, y: anchor.y + 1 });
    const reset = step(pushed, data, { type: 'reset_puzzle' }).state;
    expect(gridPosition(reset, data)?.at).toEqual(anchor);

    const boss = data.mapLocations!['temple.boss']!;
    const beforeDoor = { ...hall, grid: { mapId: boss.mapId, at: { x: boss.at.x, y: boss.at.y + 1 } } };
    expect(walk(beforeDoor, boss.at)).toBe(beforeDoor);
    expect(walk({ ...beforeDoor, flags: [...hall.flags, 'root_key'] }, boss.at).battle).not.toBeNull();
});

it('une recrue visible se joint au groupe seulement sur sa case', () => {
    const start = newGame(data, 'rencontre');
    const inn = data.mapLocations!['village.inn']!;
    const approach = { ...start, grid: { mapId: inn.mapId, at: { x: inn.at.x - 2, y: inn.at.y } } };
    const nearby = walk(approach, { x: inn.at.x - 1, y: inn.at.y });
    expect(nearby.node).toBe('village.place');
    expect(nearby.party.map(member => member.id)).not.toContain('lila');
    const arrived = walk(nearby, inn.at);
    expect(arrived.node).toBe('village.inn');
    expect(arrived.party.map(member => member.id)).toContain('lila');
    expect(step(arrived, data, { type: 'walk', to: { x: inn.at.x - 1, y: inn.at.y } }).state.party).toEqual(arrived.party);
});

it('[E307] les trois trajets depuis la place recrutent les héros avec leur réplique et avancent la quête', () => {
    const { id, spawn } = data.maps!.village_lucioles_overworld!;
    let state: GameState = { ...newGame(data, 'graine-1', 'slice-1.1'), grid: { mapId: id, at: spawn } };
    for (const [lieu, recrue, replique] of [
        ['village.inn', 'lila', "Lila : Ce sort-là m'obéit."],
        ['village.forge', 'borin', 'Borin : Le feu ne prend plus.'],
        ['village.home', 'nox', 'Nox : Sans elle, je ne sors pas.']
    ] as const) {
        const progression = state.quest.done.length;
        const lignes: string[] = [];
        for (const action of gridRoute(state, data, lieu)!) {
            const result = step(state, data, action);
            state = result.state;
            lignes.push(...result.lines);
        }
        expect(lignes.some(line => line.startsWith(replique)), lieu).toBe(true);
        expect(state.party.at(-1)?.id).toBe(recrue);
        expect(state.quest.done.length).toBeGreaterThan(progression);
        for (const action of gridRoute(state, data, 'village.place')!) state = step(state, data, action).state;
    }
    expect(state.party.map(member => member.id)).toEqual(['pestouille', 'lila', 'borin', 'nox']);
});
