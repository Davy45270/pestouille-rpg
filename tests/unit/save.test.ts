import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { canonical } from '@pestouille/core';
import { sha256 } from '@pestouille/core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { computeStats, CONTENT_VERSION, deserialize, loadSnapshot, newGame, SaveError, saveSnapshot, seedRng, serialize, stateHash, step, type Actor, type GameSave, type GameState } from '@pestouille/engine';
import { data, partyCommands } from './slice-bot';

function debutCombat(): GameState {
    let s = newGame(data, 'sauvegarde');
    for (const to of ['village.inn', 'village.place', 'village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    return s;
}

function midBattle(): GameState {
    const s = debutCombat();
    return step(s, data, { type: 'battle', commands: partyCommands(s, data) }).state;
}

describe('sauvegarde', () => {
    it('[E098][E348][E368] T15 : reprise exacte en combat sur le chemin moteur deserialize(text)', () => {
        const debut = debutCombat();
        const attaque = { type: 'attack', actorId: 'lila', targetId: 'mossling-1' } as const;
        const blesse = step(debut, data, { type: 'battle', commands: [
            { ...attaque, actorId: 'pestouille' }, attaque
        ] }).state;
        const soigne = step(blesse, data, { type: 'battle', commands: [
            { type: 'item', actorId: 'pestouille', itemId: 'healing_herb', targetId: 'lila' }, attaque
        ] }).state;
        expect(soigne.battle?.round).toBe(3);
        expect(soigne.battle?.inventory.healing_herb).toBe(debut.battle!.inventory.healing_herb! - 1);
        expect(deserialize(serialize(soigne))).toEqual(soigne);

        const s = step(soigne, data, { type: 'battle', commands: [
            { type: 'soothe', actorId: 'pestouille', targetId: 'mossling-1' },
            { type: 'defend', actorId: 'lila' }
        ] }).state;
        const lila = s.battle!.units.find(u => u.id === 'lila')!;
        expect(lila.hp).toBeLessThan(lila.stats.hp);
        expect(s.battle!.recruited[0]?.definitionId).toBe('mossling');
        const back = deserialize(serialize(s));
        expect(back).toEqual(s);
        expect(back.battle?.rng).toEqual(s.battle?.rng);
        expect(back.inventory).toEqual(s.inventory);
        expect(stateHash(back)).toBe(stateHash(s));
        const next = (x: GameState): string => stateHash(step(x, data, { type: 'battle', commands: partyCommands(x, data) }).state);
        expect(next(back)).toBe(next(s));
    });
    it('[E369] T16 version future : erreur explicite', () => {
        const env = JSON.parse(serialize(midBattle())) as { version: number };
        env.version = 4;
        expect(() => deserialize(JSON.stringify(env))).toThrow(SaveError);
        expect(() => deserialize(JSON.stringify(env))).toThrow('plus récente que le jeu');
    });
    it('sauvegarde altérée, illisible ou étrangère : refusée', () => {
        const env = JSON.parse(serialize(midBattle())) as { state: GameState };
        env.state.gold = 9999;
        expect(() => deserialize(JSON.stringify(env))).toThrow('altérée');
        expect(() => deserialize('{')).toThrow('illisible');
        expect(() => deserialize('{"format":"autre"}')).toThrow('pas une sauvegarde');
    });
});

it('[E133][E391][E513] ancienne enveloppe migrée après contrôle, en conservant les tirages suivants', () => {
    const original = midBattle();
    const legacyState = structuredClone(original) as unknown as Record<string, unknown>;
    delete legacyState.rulesetVersion;
    delete legacyState.difficulty;
    delete legacyState.bestiary;
    delete legacyState.rewardedEncounters;
    delete legacyState.dialogueChoices;
    const previousBattle = legacyState.battle as Record<string, unknown>;
    delete previousBattle.rulesetVersion;
    delete previousBattle.seed;
    const migrated = deserialize(JSON.stringify({ format: 'pestouille-rpg', version: 1, hash: stateHash(legacyState), state: legacyState }));
    expect(migrated).toEqual(original);
    expect(step(migrated, data, { type: 'battle', commands: partyCommands(migrated, data) })).toEqual(
        step(original, data, { type: 'battle', commands: partyCommands(original, data) }));
});

it('[E129][E154][E155][E242][E570][E571][E572] propriété d’aller-retour du contrat GameSave dans les deux règles', () => {
    fc.assert(fc.property(fc.string(), fc.constantFrom('v1.0', 'slice-1.1'), fc.nat(1000),
        fc.integer({ min: 1, max: 50 }), fc.subarray(['lila', 'borin', 'nox']), (seed, rulesetVersion, quantity, level, allies) => {
            const stats = { hp: 25, mp: 12, attack: 13, defense: 7, magic: 10, resistance: 7, speed: 9, luck: 6 };
            const moss: GameSave['party'][number] = { instanceId: 'mossling#1', definitionId: 'mossling', team: 'player',
                level: 2, stats, currentHp: 3, currentMp: 7, statuses: [{ id: 'poison', turns: 2 }] };
            const save: GameSave = {
                schemaVersion: 1, rulesetVersion, contentVersion: '1', seed, rngState: seedRng(seed).join(','),
                world: { mapId: 'village', x: 1, y: 2, flags: ['first_flame'] },
                party: ['pestouille', ...allies].map(id => ({ ...moss, instanceId: id, definitionId: id, level })), reserve: [moss],
                inventory: [{ itemId: 'healing_herb', quantity }], quests: [{ questId: 'first_flame', state: 'ACTIVE', progress: { reach_forest: 1 } }], playtimeTicks: 10 + quantity
            };
            const before = structuredClone(save);
            const snapshot = saveSnapshot(save);
            if (!snapshot.ok) throw new Error(snapshot.error.message);
            expect(loadSnapshot(snapshot.value)).toEqual({ ok: true, value: save, events: [] });
            const env = JSON.parse(snapshot.value) as { envelopeVersion: number; hash: string; state: unknown };
            expect(env.envelopeVersion).toBe(2);
            expect(env.hash).toBe(createHash('sha256').update(canonical(save)).digest('hex'));
            expect(loadSnapshot(JSON.stringify({ hash: stateHash(save), state: save }))).toEqual({ ok: true, value: save, events: [] });
            expect(save).toEqual(before);
            const altered = JSON.parse(snapshot.value) as { state: GameSave };
            altered.state.playtimeTicks++;
            expect(loadSnapshot(JSON.stringify(altered))).toMatchObject({ ok: false, error: { code: 'invalid_checksum' } });
    }));
});

function groupePublic(): GameSave {
    const actor: Actor = {
        instanceId: 'mossling#1', definitionId: 'mossling', team: 'player', level: 2,
        stats: { hp: 25, mp: 12, attack: 13, defense: 7, magic: 10, resistance: 7, speed: 9, luck: 6 },
        currentHp: 3, currentMp: 7, statuses: []
    };
    return {
        schemaVersion: 1, rulesetVersion: 'v1.0', contentVersion: '1', seed: 'save', rngState: '1,2,3,4',
        world: { mapId: 'village', x: 1, y: 2, flags: [] }, party: [{ ...actor, instanceId: 'pestouille', definitionId: 'pestouille', level: 50 }], reserve: [actor],
        quests: [], inventory: [], playtimeTicks: 3
    };
}

it.each(['doublon', 'chef absent', 'cinq actifs', 'ennemi', 'réserve ennemie', 'niveau actif', 'niveau réserve'])(
    '[E179] GameSave refuse un groupe invalide en écriture et en lecture (%s)', cas => {
        const state = groupePublic();
        expect(saveSnapshot(state).ok).toBe(true);
        const chef = state.party[0]!;
        const recrue = state.reserve[0]!;
        switch (cas) {
            case 'doublon': state.party.push({ ...recrue }); break;
            case 'chef absent': chef.instanceId = chef.definitionId = 'borin'; break;
            case 'cinq actifs':
                for (let i = 2; i <= 5; i++) state.party.push({ ...recrue, instanceId: `mossling#${i}` });
                break;
            case 'ennemi': chef.team = 'enemy'; break;
            case 'réserve ennemie': recrue.team = 'enemy'; break;
            case 'niveau actif': chef.level = 51; break;
            case 'niveau réserve': recrue.level = 51; break;
        }
        const invalid = { ok: false, error: { code: 'invalid_save' } };
        expect.soft(saveSnapshot(state)).toMatchObject(invalid);
        expect(loadSnapshot(JSON.stringify({ envelopeVersion: 2, hash: sha256(canonical(state)), state }))).toMatchObject(invalid);
    });

it('[E075] les statistiques restent bornées et la version des formules survit à la sauvegarde', () => {
    const game = newGame(data, 'v1', 'v1.0');
    const next = (initial: GameState) => ['village.forest_gate', 'forest.entry'].reduce(
        (state, to) => step(state, data, { type: 'move', to }).state, initial);
    const original = next(game);
    const restored = deserialize(serialize(original));
    expect(restored.rulesetVersion).toBe('v1.0');
    expect(restored.battle?.rulesetVersion).toBe('v1.0');
    expect(restored).toEqual(original);
    const computed = computeStats({ hp: 9990, mp: 0, attack: 9999, defense: 0, magic: 0, resistance: 0, speed: 0, luck: 0 },
        { hp: 5, mp: -1, attack: 5, defense: 0, magic: 0, resistance: 0, speed: 0, luck: 0 }, 50);
    expect(computed).toMatchObject({ ok: true, value: { hp: 9999, mp: 0, attack: 9999 } });
});

it('SHA256 UTF8 correspond à Node aux frontières de bloc et sur plusieurs blocs', () => {
    for (const text of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'Églantine 🐉'.repeat(100)]) {
        expect(sha256(text)).toBe(createHash('sha256').update(text).digest('hex'));
    }
    const original = midBattle();
    expect(deserialize(JSON.stringify({ format: 'pestouille-rpg', version: 2, hash: stateHash(original), state: original }))).toEqual(original);
    expect(serialize(original)).toMatch(/"hash":"[0-9a-f]{64}"/);
});

it('la sauvegarde de campagne signe également les versions de contenu et de règles', () => {
    const original = midBattle();
    const env = JSON.parse(serialize(original)) as { schemaVersion: number; rulesetVersion: string; contentVersion: string; hash: string; state: unknown };
    const { schemaVersion, rulesetVersion, contentVersion, state } = env;
    expect([schemaVersion, rulesetVersion, contentVersion]).toEqual([1, 'slice-1.1', CONTENT_VERSION]);
    expect(env.hash).toBe(createHash('sha256').update(canonical({ schemaVersion, rulesetVersion, contentVersion, state })).digest('hex'));
    expect(() => deserialize(JSON.stringify({ ...env, contentVersion: 'future' }))).toThrow('contenu ou de règles incompatible');
});

it('[E369] le contrat GameSave refuse une version future avec une instruction explicite', () => {
    expect(loadSnapshot(JSON.stringify({ envelopeVersion: 2, hash: '', state: { schemaVersion: 2 } })))
        .toMatchObject({ ok: false, error: { code: 'future_version', message: 'Sauvegarde de version 2, plus récente que le jeu (version 1) : mets le jeu à jour' } });
    expect(loadSnapshot('{"envelopeVersion":8}')).toMatchObject({
        ok: false, error: { code: 'future_version', message: 'Enveloppe de sauvegarde 8, plus récente que le jeu (version 2) : mets le jeu à jour' }
    });
});

it('des champs hors contrat et les pertes de précision JSON sont refusés avant écriture', () => {
    const base: GameSave = {
        schemaVersion: 1, rulesetVersion: 'slice-1.1', contentVersion: '1', seed: 'save', rngState: '1,2,3,4',
        world: { mapId: 'village', x: 1, y: 2, flags: ['test'] }, party: groupePublic().party, reserve: [], quests: [], inventory: [], playtimeTicks: 3
    };
    const invalid = [
        { ...base, world: { ...base.world, x: -0 } },
        { ...base, world: { ...base.world, extra: true } },
        { ...base, inventory: Array<GameSave['inventory'][number]>(1) },
        { ...base, quests: [{ questId: 'first_flame', state: 'ACTIVE', progress: { step: Infinity } }] },
        { ...base, rngState: '0,0,0,0' },
        { ...base, playtimeTicks: -1 }
    ];
    for (const value of invalid) {
        expect(saveSnapshot(value)).toMatchObject({ ok: false, error: { code: 'invalid_save' } });
        if (!Object.is(value.world.x, -0)) expect(loadSnapshot(JSON.stringify({ hash: stateHash(value), state: value })).ok).toBe(false);
    }
});

it('[E566] le type du snapshot public respecte le contrat source au typage', () => {
    expectTypeOf<GameSave>().toEqualTypeOf<{
        schemaVersion: 1;
        rulesetVersion: string;
        contentVersion: string;
        seed: string;
        rngState: string;
        world: { mapId: string; x: number; y: number; flags: string[] };
        party: Actor[];
        reserve: Actor[];
        inventory: { itemId: string; quantity: number }[];
        quests: { questId: string; state: string; progress: Record<string, number> }[];
        playtimeTicks: number;
    }>();
});

it('une sauvegarde sans événements de quête reprend ses anciens choix et enregistre les suivants', () => {
    const original = { ...newGame(data, 'migration'), dialogueChoices: { 'village.place': 'ancien_choix' } };
    const restored = deserialize(serialize(original));
    expect(restored.dialogueChoices).toEqual(original.dialogueChoices);
    expect(restored.questEventsPlayed).toBeUndefined();
    const adapted = { ...data, nodes: { ...data.nodes, 'village.place': {
        name: 'Place', questEvents: [{ id: 'nouveau_dialogue', questId: original.quest.questId,
            event: { kind: 'talk' as const, speaker: 'Pestouille', lines: ['Bonjour !'], choices: [
                { id: 'reponse', flag: 'repondu', lines: ['À bientôt !'] }
            ] } }]
    } } };
    const started = step(restored, adapted, { type: 'interact' });
    expect(started.lines).toEqual(['Bonjour !']);
    const resumed = deserialize(serialize(started.state));
    const chosen = step(resumed, adapted, { type: 'choose_dialogue', choiceId: 'reponse' }).state;
    const loaded = deserialize(serialize(chosen));
    expect(loaded.dialogueChoices).toEqual({ ...original.dialogueChoices, nouveau_dialogue: 'reponse' });
    expect(loaded.questEventsPlayed).toEqual(['nouveau_dialogue']);
    expect(step(loaded, adapted, { type: 'interact' }).lines).toEqual([]);
});

it('enchaîne deux choix distincts au même lieu et conserve les deux après une reprise', () => {
    const start = newGame(data, 'deux-dialogues');
    const key = start.node;
    const adapted = { ...data, nodes: { ...data.nodes, [key]: {
        name: 'Place', questEvents: ['premier_echange', 'second_echange'].map(id => ({
            id, questId: start.quest.questId, event: { kind: 'talk' as const, speaker: 'Pestouille',
                lines: [id], choices: [{ id: 'accepter', flag: id, lines: [`Réponse à ${id}.`] }] }
        }))
    } } };
    const opening = step(start, adapted, { type: 'interact' });
    expect(opening.lines).toEqual(['premier_echange']);
    const choice = { type: 'choose_dialogue', choiceId: 'accepter' } as const;
    const first = step(opening.state, adapted, choice);
    expect(first.lines).toEqual(['Réponse à premier_echange.', 'second_echange']);
    const second = step(deserialize(serialize(first.state)), adapted, choice);
    expect(second.lines).toEqual(['Réponse à second_echange.']);
    expect(second.state.dialogueChoices).toEqual({ premier_echange: 'accepter', second_echange: 'accepter' });
    expect(step(second.state, adapted, { type: 'interact' }).state).toBe(second.state);
    expect(start.dialogueChoices).toEqual({});
});

it('la fresque se déclenche à l’entrée, se réinitialise avec trois lanternes et reste résolue après reprise', () => {
    const initial = newGame(data, 'fresque');
    const place = 'village.inn';
    const adapted = { ...data, nodes: { ...data.nodes, [place]: {
        name: 'Salle de la fresque',
        questEvents: [{ id: 'fresque', questId: initial.quest.questId, event: {
            kind: 'puzzle' as const, puzzle: 'switches' as const, layout: 'fresque' as const,
            step: 'solve_fresque', flag: 'fresque_solved', lines: []
        } }]
    } } };
    const enter = { type: 'move', to: place } as const;
    const opening = step(initial, adapted, enter).state;
    expect(opening.puzzle).toMatchObject({ kind: 'switches', on: [false, false, false] });
    const pressed = step(opening, adapted, { type: 'press', index: 0 }).state;
    expect(pressed.puzzle).toMatchObject({ on: [true, true, false] });
    const reset = step(deserialize(serialize(pressed)), adapted, { type: 'reset_puzzle' }).state;
    expect(reset.puzzle).toEqual(opening.puzzle);
    const premierAppui = step(reset, adapted, { type: 'press', index: 0 });
    expect(premierAppui.state.flags).not.toContain('fresque_solved');
    const result = step(premierAppui.state, adapted, { type: 'press', index: 2 });
    expect(result.lines).toContain("Énigme résolue : un passage s'ouvre.");
    const left = step(deserialize(serialize(result.state)), adapted, { type: 'move', to: initial.node }).state;
    const back = step(left, adapted, enter).state;
    expect(back.questEventsPlayed).toContain('fresque');
    expect(back.puzzle).toBeNull();
});

it.each(['groupe vide', 'chef absent', 'doublon', 'niveau', 'inventaire', 'difficulté', 'quête', 'combat', 'grille', 'énigme'])(
    'refuse un état invalide malgré une empreinte recalculée (%s)', cas => {
        const s = midBattle();
        switch (cas) {
            case 'groupe vide': s.party = []; break;
            case 'chef absent': s.party.shift(); break;
            case 'doublon': s.reserve.push(s.party[0]!); break;
            case 'niveau': s.party[0]!.level = 0; break;
            case 'inventaire': s.inventory.herbe = -1; break;
            case 'difficulté': Object.assign(s, { difficulty: 'autre' }); break;
            case 'quête': Object.assign(s.quest, { done: null }); break;
            case 'combat': s.battle!.units = []; break;
            case 'grille': s.grid = { mapId: 'village', at: { x: 0.5, y: 1 } }; break;
            case 'énigme': Object.assign(s, { puzzle: { kind: 'blocks' } }); break;
        }
        expect(() => deserialize(serialize(s))).toThrow(SaveError);
    });

it.each(['phase', 'recrutements', 'invocations', 'tutoriel', 'PV', 'PV ennemi', 'PM ennemi', 'niveau nul', 'niveau excessif', 'PM', 'doublon', 'player', 'enemy'])(
    'refuse un combat incohérent après vérification de l’empreinte (%s)', cas => {
        const s = midBattle();
        const b = s.battle!;
        switch (cas) {
            case 'phase': Object.assign(b, { bossPhase: 'D' }); break;
            case 'recrutements': Reflect.deleteProperty(b, 'recruitCount'); break;
            case 'invocations': b.summonCount = 0.5; break;
            case 'tutoriel': Reflect.deleteProperty(b, 'tutorialRecruitDone'); break;
            case 'PM': b.units[0]!.mp = b.units[0]!.stats.mp + 1; break;
            case 'doublon': b.units.push(structuredClone(b.units[0]!)); break;
            case 'niveau nul': b.units[0]!.level = 0; break;
            case 'niveau excessif': b.units.find(u => u.team === 'enemy')!.level = 51; break;
            case 'PM ennemi': {
                const ennemi = b.units.find(u => u.team === 'enemy')!;
                ennemi.mp = ennemi.stats.mp + 1;
                break;
            }
            case 'PV ennemi': {
                const ennemi = b.units.find(u => u.team === 'enemy')!;
                ennemi.hp = ennemi.stats.hp + 1;
                break;
            }
            case 'PV': b.units[0]!.hp = b.units[0]!.stats.hp + 1; break;
            default: for (const u of b.units) if (u.team === cas) u.hp = 0;
        }
        expect(() => deserialize(serialize(s))).toThrow(SaveError);
    });

it.each(['compteur', 'phase', 'lieu', 'espèce', 'quête'])('après migration de version 1, refuse une référence ou une donnée invalide (%s)', cas => {
    const s = midBattle();
    if (cas === 'compteur') Reflect.deleteProperty(s.battle!, 'recruitCount');
    if (cas === 'phase') Object.assign(s.battle!, { bossPhase: 'D' });
    if (cas === 'lieu') { s.node = 'absent'; s.battle = null; s.battleNode = null; }
    if (cas === 'espèce') s.reserve.push({ ...s.party[0]!, id: 'fantome#1', definitionId: 'fantome' });
    if (cas === 'quête') s.quest.questId = 'absente';
    const texte = JSON.stringify({ format: 'pestouille-rpg', version: 1, hash: stateHash(s), state: s });
    if (cas === 'compteur' || cas === 'phase') {
        expect(() => deserialize(texte)).toThrow(SaveError);
        expect(deserialize(texte, data).battle).toBeNull();
    } else expect(() => deserialize(texte, data)).toThrow(SaveError);
});

it('refuse cinq actifs distincts', () => {
    const s = newGame(data, 'groupe');
    while (s.party.length < 5) s.party.push({ ...s.party[0]!, id: `mossling#${s.party.length}`, definitionId: 'mossling' });
    expect(() => deserialize(serialize(s))).toThrow(SaveError);
});

it.each([0, 1, 2, 3])('borne le mot RNG %i sur 32 bits non signés', index => {
    const s = midBattle();
    for (const valeur of [-1, 0x100000000]) {
        Object.assign(s.battle!.rng, { [index]: valeur });
        expect(() => deserialize(serialize(s))).toThrow(SaveError);
    }
});

it.each(['hp', 'mp'] as const)('refuse le dépassement du maximum %s hors combat', key => {
    const s = newGame(data, 'maximum');
    s.party[0]![key]++;
    expect(() => deserialize(serialize(s), data)).toThrow(SaveError);
});

it('refuse une réserve au-delà de sa capacité même si le groupe actif est incomplet', () => {
    const s = newGame(data, 'réserve');
    s.reserve = [{ ...s.party[0]!, id: 'mossling#1', definitionId: 'mossling', hp: 1, mp: 0 }];
    expect(() => deserialize(serialize(s), { ...data, rules: { ...data.rules, reserveCapacity: 0 } })).toThrow(SaveError);
});

it('reprend à l’identique la sauvegarde avec Moussin antérieure au déplacement du catalogue', () => {
    const texte = readFileSync('tests/fixtures/avant-monsters.json', 'utf8');
    const reprise = deserialize(texte, data);
    expect(reprise.reserve.some(m => m.definitionId === 'mossling')).toBe(true);
    expect(serialize(reprise)).toBe(texte);
});

it('la campagne quitte un combat ordinaire sans valider le lieu ni perdre les PV et PM du groupe', () => {
    const s = midBattle();
    expect(s.battle).not.toBeNull();
    const reprise = deserialize(serialize(s), data);
    expect(reprise.battle).toBeNull();
    expect(reprise.battleNode).toBeNull();
    expect(reprise.cleared).not.toContain(s.node);
    expect(reprise).toEqual({ ...s, battle: null, battleNode: null });
});

it('la campagne ignore même un combat illisible mais contrôle toujours le groupe et le sac', () => {
    const s = midBattle();
    Object.assign(s, { battle: 1 });
    expect(() => deserialize(serialize(s))).toThrow(SaveError);
    expect(deserialize(serialize(s), data).battle).toBeNull();
    expect(() => deserialize(serialize({ ...s, inventory: { herbe: -1 } }), data)).toThrow(SaveError);
    s.party[0]!.hp = -1;
    expect(() => deserialize(serialize(s), data)).toThrow(SaveError);
});
