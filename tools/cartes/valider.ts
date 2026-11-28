import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { buildGameData, contentErrors, parseSourceMap, playableTiledMaps, readTiledMap, sceneContentErrors,
    tiledPoint, type Scene } from '@pestouille/content';
import { campaignEncounter, gridExits, gridRoute, maxStats, memberSkills, newGame, samePoint, simulateEncounter, solveMap,
    step, validateWorld, type Dir, type GameAction, type GameData, type GameState, type Unit } from '@pestouille/engine';
import echelles from '../../content/echelles.json' with { type: 'json' };
import scene from '../../content/scenes/first_flame.json' with { type: 'json' };
import dialogues from '../../content/dialogues/first_flame.json' with { type: 'json' };
import world from '../../content/world/first_flame.json' with { type: 'json' };
import { contentFileErrors } from '../../scripts/content-files.ts';
import { loadContent, readContent } from '../../scripts/load-content.ts';

const sorted = (values: readonly string[]): string[] => [...values].sort();
function verify(condition: unknown, message: string): asserts condition {
    if (!condition) throw new Error(message);
}

export function checkMaps(data: GameData, tiledMaps: Readonly<Record<string, unknown>> = playableTiledMaps) {
    const maps = data.maps ?? {};
    verify(isDeepStrictEqual(sorted(Object.keys(maps)), sorted(Object.keys(tiledMaps))), 'Liste des cartes divergente');
    const sourceMaps = new Map(readdirSync('content/maps', { recursive: true, encoding: 'utf8' })
        .filter(path => path.endsWith('.json')).map(path => {
            const source = parseSourceMap(readContent(join('content/maps', path)));
            return [source.id, source];
        }));
    const flags = new Set([...Object.values(data.world.grants), 'flame_1']);
    const encounters = new Set(Object.keys(data.encounters));
    const coverage = new Set<string>();
    const reports = Object.entries(tiledMaps).map(([id, raw]) => {
        const tiled = readTiledMap(raw);
        const map = maps[id]!;
        const expected = new Map<string, { at: { x: number; y: number }; properties: Record<string, string> }>();
        const place = (kind: string, name: string, at: { x: number; y: number }, properties: Record<string, string> = {}): void => {
            const key = `${kind}/${name}`;
            verify(!expected.has(key), `Repère en double : ${id}/${key}`);
            expected.set(key, { at, properties });
        };
        place('spawn', 'main', map.arrival ?? map.spawn);
        for (const { id: exitId, at, targetMapId, targetSpawn, requiredFlags = [] } of map.exits) {
            verify(sourceMaps.has(targetMapId) && targetSpawn === 'main' && requiredFlags.every(flag => flags.has(flag)),
                `Sortie sans destination ou drapeau : ${id}/${exitId}`);
            place('sortie', exitId, at, { carte: targetMapId, spawn: targetSpawn, requires: requiredFlags.join(' ') });
        }
        for (const entity of map.entities) {
            place('source', entity.id, entity.at, {
                kind: entity.kind, ...(entity.definitionId === undefined ? {} : { definition: entity.definitionId })
            });
        }
        for (const [node, location] of Object.entries(data.mapLocations ?? {})) {
            if (location.mapId !== id) continue;
            const entry = data.nodes[node];
            verify(entry && data.world.regions[node.split('.')[0] ?? '']?.includes(node.split('.')[1] ?? ''), `Lieu sans référence : ${node}`);
            const requirements = data.world.gates.filter(gate => gate.target === node).map(gate => gate.requires);
            const event = entry.event;
            place('lieu', node, location.at, {
                ...(requirements.length ? { requires: requirements.join(' ') } : {}),
                ...(event?.kind === 'chest' ? { item: event.item, grant: event.flag } : {})
            });
            for (const e of [event, ...(entry.questEvents ?? []).map(q => q.event)]) {
                if (e?.kind !== 'battle' && e?.kind !== 'boss') continue;
                const encounter = e.kind === 'battle' ? e.encounter : data.boss.unit.definitionId;
                verify(e.kind === 'boss' || encounters.has(encounter), `Rencontre inconnue : ${encounter}`);
                coverage.add(encounter);
                place('rencontre', encounter, location.at, { lieu: node });
            }
        }
        for (const marker of tiled.layers[2].objects) {
            if (marker.type === 'pnj') {
                const lieu = marker.properties?.find(p => p.name === 'lieu')?.value;
                verify(Object.hasOwn(echelles, marker.name) && (!lieu || data.mapLocations?.[lieu]?.mapId === id),
                    `Habitant inconnu : ${id}/${marker.name}`);
                verify(solveMap(map, map.spawn, tiledPoint(tiled, marker)).status === 'solved', `Habitant inaccessible : ${marker.name}`);
                continue;
            }
            const key = `${marker.type}/${marker.name}`;
            const target = expected.get(key);
            const at = tiledPoint(tiled, marker);
            const properties = Object.fromEntries((marker.properties ?? []).map(p => [p.name, p.value]));
            verify(target && samePoint(target.at, at) && isDeepStrictEqual(properties, target.properties),
                `Référence Tiled divergente : ${id}/${key}`);
            verify(solveMap(map, map.spawn, at).status === 'solved', `Repère inaccessible : ${id}/${key}`);
            expected.delete(key);
        }
        verify(!expected.size, `Repères absents : ${id}/${[...expected.keys()].join(', ')}`);
        verify(tiled.layers[1].data.every((gid, index) =>
            !!gid === (map.terrain[Math.floor(index / map.width)]?.[index % map.width] === '#')), `Collisions divergentes : ${id}`);
        return { id, walls: tiled.layers[1].data.filter(Boolean).length, objects: tiled.layers[2].objects.length };
    });
    verify([...encounters, data.boss.unit.definitionId].every(encounter => coverage.has(encounter)),
        'Rencontre sans placement Tiled');
    return reports;
}

export function checkProgression(data: GameData) {
    const errors = validateWorld(data.world);
    verify(!errors.length, errors.join('\n'));
    let state = newGame(data, 'validation-cartes', 'slice-1.1');
    const commands: GameAction[] = [];
    const act = (action: GameAction): void => {
        const next = step(state, data, action).state;
        verify(next !== state, `Progression bloquée : ${state.node}, ${JSON.stringify(action)}`);
        commands.push(action);
        state = next;
    };
    const travel = (to: string): GameState => {
        const route = gridRoute(state, data, to);
        verify(route, `Trajet BFS fermé : ${state.node} → ${to}`);
        for (const action of route) act(action);
        verify(state.node === to, `Trajet interrompu : ${to}`);
        return state;
    };
    const closed = (to: string, from: GameState = state): void => {
        verify(!gridRoute(from, data, to), `Porte ouverte prématurément : ${to}`);
    };
    const switches = (): void => {
        verify(state.puzzle?.kind === 'switches', `Interrupteurs absents : ${state.node}`);
        const indices = state.puzzle.target ? [0, 2] : [0, 3];
        for (const index of indices) act({ type: 'press', index });
    };
    for (const node of ['village.inn', 'village.forge', 'village.home', 'village.forest_gate']) travel(node);
    const exit = gridExits(state, data).find(p => p.open && p.to === 'forest.entry');
    verify(exit, 'Sortie vers la forêt inaccessible');
    act({ type: 'use_exit', id: exit.id });
    verify(state.battle === null, 'Arrivée de la forêt sur un ennemi');
    travel('forest.temple_gate');
    // Parvis : la façade peinte, écran d'entrée du temple (décision David 26/11, bouton) ; la porte-arbre mène au hall.
    travel('temple.parvis');
    closed('temple.hall', { ...state, flags: state.flags.filter(flag => flag !== 'party_four') });
    travel('temple.hall');
    switches();
    travel('temple.blocks');
    closed('temple.switches');
    for (const dir of ['down', 'right', 'up', 'right', 'down'] satisfies Dir[]) act({ type: 'push', dir });
    travel('temple.switches');
    closed('temple.key');
    switches();
    travel('temple.key');
    verify(state.inventory['root_key'] === 1 && state.flags.includes('root_key'), 'Clé du temple absente');
    travel('temple.antechamber');
    closed('temple.boss', { ...state, flags: state.flags.filter(flag => flag !== 'root_key') });
    const bossRoom = travel('temple.boss');
    verify(bossRoom.battle?.units.some(unit => unit.boss), 'Contact avec le boss absent');
    return { commands: commands.length, flags: [...state.flags] };
}

export function simulateMapEncounters(data: GameData) {
    const party = newGame({ ...data, startParty: [...data.partyFlag.members] }, 'simulation-cartes', 'v1.0');
    const players: Unit[] = party.party.map(member => ({
        id: member.id, definitionId: member.definitionId, team: 'player', level: member.level,
        hp: member.hp, mp: member.mp, stats: maxStats(data, member), skills: memberSkills(data, member),
        element: data.heroes[member.id]!.element, recruitable: false, boss: false, affinity: 0
    }));
    return [...Object.keys(data.encounters), data.boss.unit.definitionId].map(id => {
        const { enemies, balance, boss } = campaignEncounter(data, id, 'v1.0', players.length === 4);
        const result = simulateEncounter({
            seed: id, rulesetVersion: 'v1.0', units: [...players, ...enemies], ...(balance === undefined ? {} : { balance })
        }, data.rules, {
            trials: 16, maxRounds: 100, ...(boss === undefined ? {} : { boss }),
            player: battle => {
                const target = battle.units.filter(unit => unit.team === 'enemy' && unit.hp > 0).sort((a, b) => a.hp - b.hp)[0];
                return target ? battle.units.filter(unit => unit.team === 'player' && unit.hp > 0)
                    .map(unit => ({ type: 'attack', actorId: unit.id, targetId: target.id })) : [];
            }
        });
        verify(result.unfinished === 0, `Simulation non terminée : ${id}`);
        return { id, ...result };
    });
}

function writePreviews(output: string): void {
    const tilesPath = 'assets/cartes/tuiles.png';
    const png = readFileSync(tilesPath);
    for (const [id, map] of Object.entries(playableTiledMaps)) {
        const [tileset] = map.tilesets;
        const { width, height, tilewidth: tw, tileheight: th } = map;
        verify(png.readUInt32BE(16) === tileset.imagewidth && png.readUInt32BE(20) === tileset.imageheight,
            'Dimensions de la planche de tuiles divergentes');
        const tiles = execFileSync('magick', [tilesPath, '-depth', '8', 'rgb:-']);
        const preview = Buffer.alloc(width * height * tw * th * 3);
        for (const [index, gid] of map.layers[0].data.entries()) {
            const x = index % width, y = Math.floor(index / width);
            for (let row = 0; row < th; row++) {
                const from = (row * tileset.imagewidth + (gid - 1) * tw) * 3;
                const to = ((y * th + row) * width * tw + x * tw) * 3;
                tiles.copy(preview, to, from, from + tw * 3);
            }
        }
        execFileSync('magick', ['-size', `${width * tw}x${height * th}`, '-depth', '8', 'rgb:-', '-strip',
            `PNG24:${join(output, `${id}.png`)}`], { input: preview });
    }
}

function run(output: string): void {
    const bundle = loadContent('content');
    const errors = [...contentFileErrors('content'), ...contentErrors(bundle), ...sceneContentErrors(scene, dialogues, bundle)];
    verify(!errors.length, errors.join('\n'));
    const data = buildGameData(bundle, scene as unknown as Scene, world);
    const maps = checkMaps(data);
    const progress = checkProgression(data);
    const combat = simulateMapEncounters(data);
    mkdirSync(output, { recursive: true });
    writePreviews(output);
    const report = [
        '# Validation des cartes Tiled', '',
        '| Carte | Cases bloquées | Objets | Aperçu |', '| --- | ---: | ---: | --- |',
        ...maps.map(m => `| ${m.id} | ${m.walls} | ${m.objects} | [PNG](${m.id}.png) |`),
        '', `Schémas et références valides. Le BFS et le moteur rejouent ${progress.commands} commandes jusqu’au contact avec le boss.`,
        `Drapeaux obtenus au cours du parcours — ${progress.flags.join(', ')}.`, '',
        'Simulation de 16 graines par rencontre avec une équipe de quatre. Politique d’attaque simple.', '',
        '| Rencontre | Victoires | Défaites | Fuites | Inachevés |', '| --- | ---: | ---: | ---: | ---: |',
        ...combat.map(r => `| ${r.id} | ${r.victory} | ${r.defeat} | ${r.escaped} | ${r.unfinished} |`), ''
    ].join('\n');
    writeFileSync(join(output, 'rapport.md'), report);
    console.log(report);
}

if (import.meta.main) run(process.argv[2] ?? 'test-results/cartes');
