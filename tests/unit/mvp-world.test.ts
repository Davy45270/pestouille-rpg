import { premiereFlamme } from '../../apps/web/campaign';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { currentDialogue, deserialize, mapExitAt, maxStats, newGame, replayGame, serialize, solveMap, solveWorldRoute, startReplayLog, stateHash, step, type GameAction, type GameState } from '@pestouille/engine';
import { data, playSlice } from './slice-bot';
import sourceGraph from '../../content/world/world_graph.json';

it('[E220][E340][E341][E342][E407][E408][E409] les lieux du graphe se trouvent sur les trois cartes du MVP', () => {
    const { regions } = sourceGraph;
    const locations = data.mapLocations!;
    expect(Object.keys(locations).sort()).toEqual(Object.entries(regions).flatMap(([region, names]) =>
        names.map(name => `${region}.${name}`)).sort());
    const expectedMaps = { village: 'village_lucioles_overworld', forest: 'foret_murmures_overworld', temple: 'foret_murmures_dungeon' };
    // Le parvis est l'écran d'entrée du temple, sur la façade peinte (décision David 26/11, bouton).
    const carteDe = (node: string) => node === 'temple.parvis' ? 'foret_murmures_parvis' : expectedMaps[node.split('.')[0] as keyof typeof expectedMaps];
    const positions = new Set<string>();
    for (const [node, { mapId, at }] of Object.entries(locations)) {
        expect(mapId).toBe(carteDe(node));
        const map = data.maps?.[mapId];
        expect(map).toBeDefined();
        expect(solveMap(map!, map!.spawn, at).status).toBe('solved');
        positions.add(`${mapId}:${at.x},${at.y}`);
    }
    expect(positions.size).toBe(Object.keys(locations).length);
});

it('[E741][E748] la sortie suivante de la forêt exige la première flamme', () => {
    for (const id of ['foret_murmures_overworld', 'foret_murmures_dungeon']) {
        const map = data.maps?.[id];
        if (!map) throw new Error(`Carte absente : ${id}`);
        expect(mapExitAt(map, { x: 30, y: 12 }, [])).toBeUndefined();
        expect(mapExitAt(map, { x: 30, y: 12 }, ['flame_1'])).toEqual({
            id: 'exit_next', at: { x: 30, y: 12 }, targetMapId: 'grottes_cristal_overworld', targetSpawn: 'main', requiredFlags: ['flame_1']
        });
    }
});

it('[E315] Lila peut choisir le métier de Guérisseur à son recrutement', () => {
    const origin = newGame(data, 'métiers');
    const choose: GameAction = { type: 'choose_starting_job', heroId: 'lila', job: 'healer' };
    expect(step(origin, data, choose).state).toBe(origin);
    const inn = step(origin, data, { type: 'move', to: 'village.inn' }).state;
    const healer = step(inn, data, choose).state;
    const lila = healer.party.find(m => m.id === 'lila');
    expect(lila?.job).toBe('healer');
    expect(maxStats(data, lila!).hp).toBe(52);
    expect(inn.party.find(m => m.id === 'lila')?.job).toBeUndefined();
    expect(step(healer, data, { ...choose, job: 'mage' }).state).toBe(healer);
    const left = step(inn, data, { type: 'move', to: 'village.place' }).state;
    const returned = step(left, data, { type: 'move', to: 'village.inn' }).state;
    expect(returned.party.find(member => member.id === 'lila')?.job).toBe('mage');
    expect(step(returned, data, choose).state).toBe(returned);
    let fight = deserialize(serialize(healer));
    for (const to of ['village.forest_gate', 'forest.entry']) fight = step(fight, data, { type: 'move', to }).state;
    expect(fight.battle?.units.find(unit => unit.id === 'lila')).toMatchObject({ skills: ['basic_attack', 'heal'], stats: { hp: 52 } });
});

it('[E209] la première flamme est obtenue, les six suivantes sont annoncées', () => {
    const { state, log } = playSlice('graine-1');
    expect(state.inventory.first_flame).toBe(1);
    expect(state.flags.filter(flag => flag.startsWith('flame_'))).toEqual(['flame_1']);
    const campagne = deserialize(serialize(playSlice('graine-1', data, 'v1.0').state));
    expect(campagne.flags).toContain('flame_1');
    expect(premiereFlamme(campagne)).toBe(true);
    expect(premiereFlamme(state)).toBe(true);
    expect(premiereFlamme(newGame(data, 'début'))).toBe(false);
    expect(log).toContain('La première flamme est revenue. Il en reste six à rallumer.');
    expect(Object.keys(data.maps ?? {})).toHaveLength(4);
});

const questGoals = [
    ['quest_reunion', 'village.home'], ['quest_vigie', 'village.place'], ['quest_provisions', 'village.clinic'],
    // Plan de contenu, § 7 : quest_moussin se termine à la source, après moussin_givre.
    ['quest_oree', 'forest.entry'], ['quest_moussin', 'forest.spring'], ['quest_clairiere', 'forest.glade'],
    ['quest_source', 'forest.spring'], ['quest_camp', 'forest.camp'], ['quest_potager', 'forest.camp'],
    ['quest_sanctuaire', 'temple.hall'], ['quest_blocs', 'temple.blocks'], ['quest_lanternes', 'temple.switches'],
    ['quest_retour', 'village.place']
] as const;
const solveCampaign = () => playSlice('graine-1', data, 'slice-1.1', true);
let solution: ReturnType<typeof solveCampaign> | undefined;

describe('les quinze quêtes du MVP depuis le spawn', () => {
    it.each(questGoals)('[E224][E501] %s se termine au lieu %s par son déclencheur', (id, node) => {
        solution ??= solveCampaign();
        const claim = solution.actions.findIndex(action => action.type === 'claim_quest' && action.questId === id);
        expect(claim).toBeGreaterThanOrEqual(0);
        const initial = newGame(data, 'graine-1');
        const log = startReplayLog(initial);
        const before = replayGame(initial, data, { ...log, actions: solution.actions.slice(0, claim) }).state;
        expect(before.node).toBe(node);
        expect(before.sideQuests?.[id]?.phase).toBe('READY');
        const { state } = replayGame(initial, data, { ...log, actions: solution.actions.slice(0, claim + 1) });
        expect(state.sideQuests?.[id]?.phase).toBe('COMPLETED');
    });
    it.each(['slice-1.1', 'v1.0'] as const)('[E224] %s termine sa première flamme', ruleset => {
        const run = playSlice('graine-1', data, ruleset);
        const initial = newGame(data, 'graine-1', ruleset);
        const { state } = replayGame(initial, data, { ...startReplayLog(initial), actions: run.actions });
        expect(state.node).toBe('temple.boss');
        expect(state.quest.status).toBe('completed');
        expect(state.quest.questId).toBe(ruleset === 'v1.0' ? 'quest_first_flame' : 'first_flame');
    });
});

it('[E194][E252][E500] une collision de la carte bloque un déplacement pourtant admis par le graphe', () => {
    const mapId = 'village_lucioles_overworld';
    const map = data.maps?.[mapId];
    if (!map) throw new Error(`Carte absente : ${mapId}`);
    const scenario = { ...data, maps: { ...data.maps, [mapId]: {
        ...map, terrain: map.terrain.map(row => row.slice(0, 20) + '#' + row.slice(21))
    } } };
    const state = newGame(scenario, 'mur');
    expect(step(state, scenario, { type: 'move', to: 'village.inn' }).state).toBe(state);
    expect(step(state, scenario, { type: 'move', to: 'village.home' }).state.node).toBe('village.home');
});

it('[E083][E310][E365][E415] T12 la fresque, le bloc et deux actions sur les interrupteurs libèrent la clé unique', () => {
    const run = playSlice('graine-1');
    let state = newGame(data, 'graine-1');
    const appuis = new Map<string, number>();
    for (const action of run.actions) {
        if (action.type === 'press') appuis.set(state.node, (appuis.get(state.node) ?? 0) + 1);
        if (action.type === 'move' && action.to === 'temple.key') {
            expect(state.flags).toEqual(expect.arrayContaining(['fresque_solved', 'blocks_solved', 'switches_solved']));
            expect(step(state, data, { type: 'move', to: 'temple.antechamber' }).state).toBe(state);
        }
        state = step(state, data, action).state;
        if (state.node === 'temple.antechamber') break;
    }
    expect(state.node).toBe('temple.antechamber');
    expect(run.actions.filter(action => action.type === 'push')).toHaveLength(5);
    expect(Object.fromEntries(appuis)).toEqual({ 'temple.hall': 2, 'temple.switches': 2 });
    expect(state.flags).toContain('root_key');
    const restored = deserialize(serialize(state));
    const back = step(restored, data, { type: 'move', to: 'temple.key' });
    expect(back.state.node).toBe('temple.key');
    expect(back.state.inventory.root_key).toBe(1);
    expect(back.lines).toEqual(['Salle de la clé']);
});

it('[E871][E201][E202][E211][E240][E366][E377][E870] T13 et T24 le moteur atteint tous les lieux critiques puis retourne au village', () => {
    const { state, log } = playSlice('graine-1', data, 'slice-1.1', true);
    expect(log).toContain('Églantine\u00a0: Merci, Pestouille. La lumière est revenue au sanctuaire.');
    expect(state.node).toBe('village.place');
    expect(state.visited).toEqual(expect.arrayContaining(Object.keys(data.mapLocations!).filter(node => node !== 'forest.pond')));
    expect(state.cleared).toContain('temple.boss');
    expect(state.quest.status).toBe('completed');
    expect(state.sideQuests?.['quest_retour']?.phase).toBe('COMPLETED');
});

// Joue les événements du lieu courant comme un joueur : chaque dialogue, et la première branche d'un choix.
const jouerIci = (depart: GameState): GameState => {
    let s = depart;
    for (let i = 0; i < 30; i++) {
        const { key, event } = currentDialogue(s, data);
        const choix = event?.kind === 'talk' && !Object.hasOwn(s.dialogueChoices, key) ? event.choices?.[0] : undefined;
        const suivant = step(s, data, choix ? { type: 'choose_dialogue', choiceId: choix.id } : { type: 'interact' }).state;
        if (suivant === s) return s;
        s = suivant;
    }
    throw new Error('trop d’événements');
};

it('[E224][E501] la cueillette au dispensaire est localisée, unique et transactionnelle', () => {
    const initial = newGame(data, 'provisions');
    const claim: GameAction = { type: 'claim_quest', questId: 'quest_vigie' };
    const collect: GameAction = { type: 'collect_quest_item' };
    // Plan de contenu, § 7 : la vigie demande aussi de parler à Mirabelle, et l'herbe ne se cueille qu'après sauge_panier.
    // Contre-épreuve : sans ces deux pas, les provisions restent verrouillées.
    const sansDialogue = step(step(initial, data, claim).state, data, { type: 'move', to: 'village.clinic' }).state;
    expect(step(sansDialogue, data, collect).state.sideQuests?.['quest_provisions']?.phase ?? 'LOCKED').toBe('LOCKED');
    const vigie = step(jouerIci(initial), data, claim).state;
    expect(step(vigie, data, collect).state).toBe(vigie);
    const clinic = jouerIci(step(vigie, data, { type: 'move', to: 'village.clinic' }).state);
    const full = { ...clinic, inventory: { ...clinic.inventory, healing_herb: 99 } };
    expect(step(full, data, collect).state).toBe(full);
    const got = step(clinic, data, collect).state;
    expect(got.sideQuests?.['quest_provisions']?.phase).toBe('READY');
    expect(got.inventory.healing_herb).toBe((clinic.inventory.healing_herb ?? 0) + 1);
    expect(step(got, data, collect).state).toBe(got);
    const collectAt = (state: typeof got) => step(state, data, { type: 'claim_quest', questId: 'quest_provisions' }).state;
    const claimed = collectAt(got);
    expect(claimed.gold - got.gold).toBe(15);
    expect(collectAt(claimed)).toBe(claimed);
});


it('[E236][E415] le solveur logique distingue la limite de travail de la clé manquante', () => {
    const key = 'temple.key', arena = 'temple.boss';
    const flags = ['party_four', 'blocks_solved', 'switches_solved', 'root_key'];
    expect(solveWorldRoute(data.world, key, arena, flags, 1)).toEqual({ status: 'unknown' });
    expect(solveWorldRoute(data.world, key, arena, flags.slice(0, 3))).toEqual({ status: 'unsolvable' });
    expect(solveWorldRoute(data.world, key, arena, flags)).toEqual({ status: 'solved', moves: ['temple.antechamber', arena] });
});

it('mêmes actions et graine : empreinte stable, PV bornés et sauvegarde identique', () => {
    const run = playSlice('graine-1');
    fc.assert(fc.property(fc.string({ minLength: 1, maxLength: 24 }), fc.integer({ min: 0, max: run.actions.length }), (seed, count) => {
        const initial = newGame(data, seed);
        const log = { ...startReplayLog(initial), actions: run.actions.slice(0, count) };
        const before = stateHash(initial);
        const replay = replayGame(initial, data, log);
        expect(stateHash(initial)).toBe(before);
        expect(replayGame(initial, data, log)).toEqual(replay);
        expect(deserialize(serialize(replay.state))).toEqual(replay.state);
        for (const member of replay.state.party) {
            expect(member.hp).toBeGreaterThanOrEqual(0);
            expect(member.hp).toBeLessThanOrEqual(maxStats(data, member).hp);
        }
    }), { numRuns: 24 });
});


it('[E503] une liaison vers une autre région exige une sortie praticable de la carte', () => {
    const id = 'village_lucioles_overworld';
    const map = data.maps?.[id];
    if (!map) throw new Error('Carte du village absente');
    const destination = 'forest.entry';
    const start = newGame(data, 'sortie');
    const gate = step(start, data, { type: 'move', to: 'village.forest_gate' }).state;
    const move = { type: 'move', to: destination } as const;
    const noExit = { ...data, maps: { ...data.maps, [id]: { ...map, exits: [] } } };
    expect(step(gate, noExit, move).state).toBe(gate);
    expect(step(gate, data, move).state.node).toBe(destination);
});

it('[E340][E341][E342][E343][E410][E411][E416] les lieux repères utilisent les cases des plans originaux', () => {
    const maps = data.maps!;
    const village = maps['village_lucioles_overworld']!;
    const forest = maps['foret_murmures_overworld']!;
    const temple = maps['foret_murmures_dungeon']!;
    const locations = data.mapLocations!;
    expect(locations['village.place']?.at).toEqual(village.entities.find(e => e.kind === 'checkpoint')?.at);
    expect(locations['village.forest_gate']?.at).toEqual(village.exits.find(e => e.targetMapId === forest.id)?.at);
    expect(locations['forest.entry']?.at).toEqual(forest.spawn);
    expect(locations['forest.camp']?.at).toEqual(forest.entities.find(e => e.kind === 'checkpoint')?.at);
    const parvis = maps['foret_murmures_parvis']!;
    expect(locations['forest.temple_gate']?.at).toEqual(forest.exits.find(e => e.targetMapId === parvis.id)?.at);
    expect(locations['temple.parvis']?.at).toEqual(parvis.spawn);
    expect(temple.exits.find(e => e.id === 'leave_dungeon')?.targetMapId).toBe(parvis.id);
    expect(locations['temple.hall']?.at).toEqual(temple.spawn);
    expect(locations['temple.antechamber']?.at).toEqual(temple.entities.find(e => e.kind === 'checkpoint')?.at);
    expect(locations['temple.boss']?.at).toEqual(temple.entities.find(e => e.kind === 'boss')?.at);
});
