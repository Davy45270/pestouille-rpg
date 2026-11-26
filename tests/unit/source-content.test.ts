import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { buildGameData, compileSourceQuest, contentErrors, resolveBossId, sceneContentErrors, sourceContentErrors, sourceSchemaErrors, validateContent, type Scene, type SourceContent } from '@pestouille/content';
import { advanceQuest, createBattle, newGame, nextU32, resolveRound, solve, step, validateWorld, type QuestCommand, type QuestProgress } from '@pestouille/engine';
import dialogue from '../../content/dialogues/first_flame.json';
import scene from '../../content/scenes/first_flame.json';
import world from '../../content/world/first_flame.json';
import references from '../../content/v1.0/references.json';
import localisation from '../../content/v1.0/localisation.json';
import { loadContent, loadSourceContent, readContent } from '../../scripts/load-content';
import { unit } from './helpers';
import { data, playSlice } from './slice-bot';

const source = loadSourceContent('content/v1.0');
const slice = loadContent('content');
const entry = (collection: unknown[], id: string) => collection.find(value => (value as { id?: string }).id === id);

it('[E934][E020][E106][E117][E153][E234][E376][E465] T23 le build valide les deux jeux de données et vérifie leurs références', () => {
    expect(sourceContentErrors(source, references)).toEqual([]);
    expect(validateContent(slice)).toEqual({ ok: true, value: slice, events: [] });
    for (const kind of ['creatures', 'jobs', 'quests', 'encounters', 'items', 'skills'] as const) {
        const missing = { ...source, [kind]: [{}] };
        expect(sourceContentErrors(missing, references)).toContainEqual(expect.stringContaining("required property 'id'"));
    }
    expect(validateWorld(data.world)).toEqual([]);
});

it('[E041][E134][E136] les fichiers de contenu sont lus comme du JSON et leurs effets sont contrôlés', () => {
    expect(sourceContentErrors({ ...source, items: [{ id: 'fake', name: 'Faux', kind: 'material', price: 0,
        stackMax: 1, effects: ['execute_code'] }] }, references)).toContain('fake: référence inconnue execute_code');
    const record = { ...(entry(source.skills, 'basic_attack') as Record<string, unknown>), code: 'throw new Error()' };
    expect(sourceSchemaErrors('skill', record)).toContainEqual(expect.stringContaining('additional properties'));
    expect(sourceSchemaErrors('skill', { id: 'fake', name: 'Faux', element: 'neutral', mpCost: 0, power: 1, target: 'enemy',
        effects: ['execute_code'] })).toContainEqual(expect.stringContaining('/effects/0'));
    const folder = mkdtempSync(join(tmpdir(), 'pestouille-contenu-'));
    try {
        const text = join(folder, 'script.json');
        writeFileSync(text, 'throw new Error("Exécuté");');
        expect(() => readContent(text)).toThrow(SyntaxError);
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

it('[E135] le chargement rejette un fichier dépassant 256 Kio', () => {
    const folder = mkdtempSync(join(tmpdir(), 'pestouille-taille-'));
    try {
        const text = join(folder, 'limite.json');
        writeFileSync(text, JSON.stringify('a'.repeat(256 * 1024 - 2)));
        expect(readContent(text)).toHaveLength(256 * 1024 - 2);
        writeFileSync(text, JSON.stringify('a'.repeat(256 * 1024 - 1)));
        expect(() => readContent(text)).toThrow('trop volumineux (limite 256 Kio)');
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});

it('[E040][E241] les identifiants sont obligatoires et uniques dans chaque collection', () => {
    expect(sourceContentErrors(source, references)).toEqual([]);
    expect((source.creatures as { id: string }[]).map(creature => creature.id).sort()).toEqual(
        (slice.creatures as { id: string }[]).map(creature => creature.id).filter(id => id !== 'sporillon').sort());
    for (const kind of ['creatures', 'jobs', 'quests', 'encounters', 'items', 'skills'] as const) {
        const duplicate = { ...source, [kind]: [...source[kind], source[kind][0]] };
        expect(sourceContentErrors(duplicate, references)).toContainEqual(expect.stringContaining('identifiant en double'));
        const [{ id: omitted, ...missing } = {}] = source[kind] as { id?: string }[];
        expect(omitted).toEqual(expect.any(String));
        expect(sourceContentErrors({ ...source, [kind]: [missing] }, references)).toContainEqual(expect.stringContaining("required property 'id'"));
    }
});

it('[E192] les prérequis des quêtes source doivent exister et forment un graphe acyclique', () => {
    const quest = (id: string, prerequisites: string[]) => ({
        id, prerequisites, title: 'Quête', objectives: [{ id: 'reach', kind: 'visit', targetId: 'foret_murmures_overworld', count: 1 }],
        rewards: { xp: 0 }
    });
    const errors = (quests: SourceContent['quests']) => sourceContentErrors({ ...source, quests }, references);
    expect(errors([quest('root', ['branch']), quest('branch', [])])).toEqual([]);
    expect(errors([quest('root', ['branch'])])).toContain('dépendance de quête inconnue : branch');
    expect(errors([quest('root', ['branch']), quest('branch', ['root'])])).toContain('dépendance cyclique de quête : root');
});

it('le gardien des cartes et le Roncier du slice désignent le même boss', () => {
    expect(resolveBossId('boss_foret_murmures')).toBe(data.boss.unit.definitionId);
    expect(sourceContentErrors(source, { ...references, bosses: [] })).toContain(
        'quest_first_flame: référence inconnue roncier');
});

it('[E063][E222][E223] douze espèces distinctes, six recrutables avec une ou deux branches', () => {
    const creatures = source.creatures as { id: string; recruitable: boolean; evolutions: unknown[] }[];
    expect(new Set(creatures.map(c => c.id)).size).toBe(12);
    expect(creatures).toHaveLength(12);
    const recruitable = creatures.filter(c => c.recruitable);
    expect(recruitable).toHaveLength(6);
    for (const creature of recruitable) expect([1, 2]).toContain(creature.evolutions.length);
});

it('[E056][E316] les huit métiers gardent leurs identifiants et leurs noms français', () => {
    expect(source.jobs.map(job => (job as { id: string }).id).sort()).toEqual(
        ['alchemist', 'bard', 'druid', 'guardian', 'healer', 'mage', 'scout', 'warrior']);
    const { alchemist, bard, druid, guardian, healer, mage, scout, warrior } = localisation.fr;
    expect([warrior, guardian, mage, healer, scout, alchemist, bard, druid]).toEqual(
        ['Guerrier', 'Gardien', 'Mage', 'Guérisseur', 'Éclaireur', 'Alchimiste', 'Barde', 'Druide']);
});

it('[E221] les quatre héros du slice conservent leur identité et leur métier', () => {
    expect(Object.keys(data.heroes).sort()).toEqual(['borin', 'lila', 'nox', 'pestouille']);
    expect(data.heroes.pestouille?.name).toBe('Pestouille');
    expect(data.heroes.pestouille?.skills).toContain('dragon_claw');
    expect(data.heroes.pestouille?.element).toBe('fire');
    expect(data.heroes.lila?.name).toBe('Lila');
    expect(data.heroes.lila?.skills).toContain('spark');
    expect(data.heroes.borin?.name).toBe('Borin');
    expect(data.heroes.borin?.skills).toContain('shield_bash');
    expect(data.heroes.nox?.name).toBe('Nox');
    expect(data.heroes.nox?.skills).toContain('aimed_shot');
});

it('[E404] les contrats des quêtes source et des deux premières flammes restent distincts', () => {
    const quests = [...source.quests, ...slice.quests] as { id: string }[];
    expect(new Set(quests.map(quest => quest.id)).size).toBe(quests.length);
    expect(sourceSchemaErrors('quest', entry(source.quests, 'quest_first_flame'))).toEqual([]);
    for (const quest of source.quests) {
        const plan = compileSourceQuest(quest);
        const start: QuestProgress = { questId: plan.id, phase: 'LOCKED', progress: {}, seenEvents: [] };
        const commands: QuestCommand[] = [
            { type: 'unlock', completed: plan.dependencies }, { type: 'accept', eventId: 'accepter' },
            ...plan.objectives.map((objective): QuestCommand => ({ type: 'objective', eventId: objective.id,
                kind: objective.kind, targetId: objective.targetId, quantity: objective.quantity })),
            { type: 'claim', eventId: 'valider' }
        ];
        const final = commands.reduce((state, command) => {
            const result = advanceQuest(state, plan, command);
            if (!result.ok) throw new Error(result.error.message);
            return result.value;
        }, start);
        expect(final.phase, plan.id).toBe('COMPLETED');
    }
    expect(contentErrors({ ...slice, quests: [entry(slice.quests, 'first_flame')] })).toEqual([]);
    expect(data.quest.id).toBe('first_flame');
    expect(data.quest.steps).toEqual(['meet_lila', 'meet_borin', 'meet_nox', 'recruit_mossling', 'solve_blocks',
        'solve_switches', 'find_root_key', 'defeat_roncier', 'claim_first_flame']);
});

it('[E225][E329][E397][E398][E403] un seul Roncier versionné, à 420 PV, impossible à recruter', () => {
    expect(slice.bosses).toHaveLength(1);
    expect(slice.bosses[0]).toMatchObject({ id: 'roncier', hp: 420, recruitable: false, schemaVersion: 1 });
    expect(data.boss.unit).toMatchObject({ definitionId: 'roncier', hp: 420, stats: { hp: 420 }, recruitable: false, boss: true });
    expect(contentErrors({ ...slice, bosses: [{ ...(slice.bosses[0] as object), schemaVersion: 2 }] })).toContainEqual(
        expect.stringContaining('/schemaVersion'));
});

const growth = { hp: 3, mp: 2, attack: 2, defense: 2, magic: 2, resistance: 2, speed: 2, luck: 1 };

it('[E647][E648][E649][E650] définition et évolution de crystalimp', () => {
    expect(entry(source.creatures, 'crystalimp')).toMatchObject({
        id: 'crystalimp', name: 'Cristalin', element: 'ice', recruitable: true, baseChance: 25,
        baseStats: { hp: 55, attack: 20 }
    });
    expect(entry(source.creatures, 'crystalimp')).toHaveProperty('evolutions', [{"targetId": "prismite", "minLevel": 16, "minAffinity": 55}]);
});

it('[E651][E652][E653][E654] définition et évolution de dewdrop', () => {
    expect(entry(source.creatures, 'dewdrop')).toMatchObject({
        id: 'dewdrop', name: 'Gouttine', element: 'water', recruitable: true, baseChance: 45,
        baseStats: { hp: 45, attack: 16 }
    });
    expect(entry(source.creatures, 'dewdrop')).toHaveProperty('evolutions', [{"targetId": "riverwisp", "minLevel": 14, "minAffinity": 55}]);
});

it('[E655][E656][E657][E658] définition et évolution de emberdrake', () => {
    expect(entry(source.creatures, 'emberdrake')).toMatchObject({
        id: 'emberdrake', name: 'Emberdrake', element: 'fire', recruitable: false, baseChance: 0,
        baseStats: { hp: 35, attack: 12 }
    });
    expect(entry(source.creatures, 'emberdrake')).toHaveProperty('evolutions', []);
});

it('[E659][E660][E661][E662] définition et évolution de flameling', () => {
    expect(entry(source.creatures, 'flameling')).toMatchObject({
        id: 'flameling', name: 'Flammèche', element: 'fire', recruitable: true, baseChance: 30,
        baseStats: { hp: 35, attack: 12 }
    });
    expect(entry(source.creatures, 'flameling')).toHaveProperty('evolutions', [{"targetId": "emberdrake", "minLevel": 12, "minAffinity": 55}]);
});

it('[E663][E664][E665][E666] définition et évolution de groveguard', () => {
    expect(entry(source.creatures, 'groveguard')).toMatchObject({
        id: 'groveguard', name: 'Groveguard', element: 'earth', recruitable: false, baseChance: 0,
        baseStats: { hp: 40, attack: 14 }
    });
    expect(entry(source.creatures, 'groveguard')).toHaveProperty('evolutions', []);
});

it('[E667][E668][E669][E670] définition et évolution de gustling', () => {
    expect(entry(source.creatures, 'gustling')).toMatchObject({
        id: 'gustling', name: 'Soufflin', element: 'wind', recruitable: true, baseChance: 35,
        baseStats: { hp: 50, attack: 18 }
    });
    expect(entry(source.creatures, 'gustling')).toHaveProperty('evolutions', [{"targetId": "stormwing", "minLevel": 15, "minAffinity": 55}]);
});

it('[E671][E672][E673][E674] définition et évolution de moonmoth', () => {
    expect(entry(source.creatures, 'moonmoth')).toMatchObject({
        id: 'moonmoth', name: 'Moonmoth', element: 'shadow', recruitable: false, baseChance: 0,
        baseStats: { hp: 60, attack: 22 }
    });
    expect(entry(source.creatures, 'moonmoth')).toHaveProperty('evolutions', []);
});

it('[E675][E676][E677][E678] définition et évolution de mossling', () => {
    expect(entry(source.creatures, 'mossling')).toMatchObject({
        id: 'mossling', name: 'Moussin', element: 'earth', recruitable: true, baseChance: 40,
        baseStats: { hp: 40, attack: 14 }
    });
    expect(entry(source.creatures, 'mossling')).toHaveProperty('evolutions', [{"targetId": "groveguard", "minLevel": 13, "minAffinity": 55}]);
});

it('[E679][E680][E681][E682] définition et évolution de nightmoth', () => {
    expect(entry(source.creatures, 'nightmoth')).toMatchObject({
        id: 'nightmoth', name: 'Noctillon', element: 'shadow', recruitable: true, baseChance: 20,
        baseStats: { hp: 60, attack: 22 }
    });
    expect(entry(source.creatures, 'nightmoth')).toHaveProperty('evolutions', [{"targetId": "moonmoth", "minLevel": 17, "minAffinity": 55}]);
});

it('[E683][E684][E685][E686] définition et évolution de prismite', () => {
    expect(entry(source.creatures, 'prismite')).toMatchObject({
        id: 'prismite', name: 'Prismite', element: 'ice', recruitable: false, baseChance: 0,
        baseStats: { hp: 55, attack: 20 }
    });
    expect(entry(source.creatures, 'prismite')).toHaveProperty('evolutions', []);
});

it('[E687][E688][E689][E690] définition et évolution de riverwisp', () => {
    expect(entry(source.creatures, 'riverwisp')).toMatchObject({
        id: 'riverwisp', name: 'Riverwisp', element: 'water', recruitable: false, baseChance: 0,
        baseStats: { hp: 45, attack: 16 }
    });
    expect(entry(source.creatures, 'riverwisp')).toHaveProperty('evolutions', []);
});

it('[E691][E692][E693][E694] définition et évolution de stormwing', () => {
    expect(entry(source.creatures, 'stormwing')).toMatchObject({
        id: 'stormwing', name: 'Stormwing', element: 'wind', recruitable: false, baseChance: 0,
        baseStats: { hp: 50, attack: 18 }
    });
    expect(entry(source.creatures, 'stormwing')).toHaveProperty('evolutions', []);
});

it('[E695][E696] métier alchemist et croissance source', () => {
    expect(entry(source.jobs, 'alchemist')).toEqual({ id: 'alchemist', name: 'Alchemist', skills: ['basic_attack'], growth });
});

it('[E697][E698] métier bard et croissance source', () => {
    expect(entry(source.jobs, 'bard')).toEqual({ id: 'bard', name: 'Bard', skills: ['basic_attack'], growth });
});

it('[E699][E700] métier druid et croissance source', () => {
    expect(entry(source.jobs, 'druid')).toEqual({ id: 'druid', name: 'Druid', skills: ['basic_attack'], growth });
});

it('[E701][E702] métier guardian et croissance source', () => {
    expect(entry(source.jobs, 'guardian')).toEqual({ id: 'guardian', name: 'Guardian', skills: ['basic_attack'], growth });
});

it('[E703][E704] métier healer et croissance source', () => {
    expect(entry(source.jobs, 'healer')).toEqual({ id: 'healer', name: 'Healer', skills: ['basic_attack'], growth });
});

it('[E705][E706] métier mage et croissance source', () => {
    expect(entry(source.jobs, 'mage')).toEqual({ id: 'mage', name: 'Mage', skills: ['basic_attack'], growth });
});

it('[E707][E708] métier scout et croissance source', () => {
    expect(entry(source.jobs, 'scout')).toEqual({ id: 'scout', name: 'Scout', skills: ['basic_attack'], growth });
});

it('[E709][E710] métier warrior et croissance source', () => {
    expect(entry(source.jobs, 'warrior')).toEqual({ id: 'warrior', name: 'Warrior', skills: ['basic_attack'], growth });
});

it('[E711][E712][E713][E714][E715] rencontre d’origine de la forêt et butin', () => {
    expect(entry(source.encounters, 'forest_intro')).toEqual({
        id: 'forest_intro', regionId: 'foret_murmures', boss: false,
        enemies: [{ creatureId: 'mossling', level: 3 }, { creatureId: 'flameling', level: 3 }],
        rewards: { xp: 35, gold: 12 }
    });
    expect(data.encounters.forest_intro).toMatchObject({ xp: 35, gold: 12,
        foes: [{ definitionId: 'mossling', level: 3 }, { definitionId: 'flameling', level: 3 }] });
});

it('[E716][E717][E718] objet Herbe soignante d’origine', () => {
    expect(entry(source.items, 'healing_herb')).toEqual({
        id: 'healing_herb', name: 'Herbe soignante', kind: 'consumable', price: 15, stackMax: 99, effects: ['heal']
    });
});

it('[E719][E720][E721][E722][E723] objectifs et butin de la première flamme source', () => {
    const quest = entry(source.quests, 'quest_first_flame');
    expect(quest).toEqual({
        id: 'quest_first_flame', title: 'La première flamme', prerequisites: [],
        objectives: [{ id: 'reach_forest', kind: 'visit', targetId: 'foret_murmures_overworld', count: 1 },
            { id: 'defeat_root_guardian', kind: 'defeat', targetId: 'boss_foret_murmures', count: 1 }],
        rewards: { xp: 250, gold: 100, items: [{ itemId: 'healing_herb', quantity: 3 }] }
    });
    const plan = compileSourceQuest(quest);
    expect(plan).toMatchObject({
        id: 'quest_first_flame', dependencies: [],
        objectives: [{ kind: 'explore', targetId: 'foret_murmures_overworld', quantity: 1 }, { kind: 'kill', targetId: 'roncier', quantity: 1 }]
    });
    const ready: QuestProgress = { questId: plan.id, phase: 'READY', progress: { reach_forest: 1, defeat_root_guardian: 1 }, seenEvents: [] };
    const result = advanceQuest(ready, plan, { type: 'claim', eventId: 'valider' });
    expect(result).toMatchObject({ ok: true, events: [{ payload: { rewards: {
        xp: 250, gold: 100, itemStacks: [{ itemId: 'healing_herb', quantity: 3 }]
    } } }] });
});

it('[E724][E725][E726] compétence Attaque d’origine', () => {
    expect(entry(source.skills, 'basic_attack')).toEqual({
        id: 'basic_attack', name: 'Attaque', element: 'neutral', mpCost: 0, power: 15, target: 'enemy', effects: ['damage']
    });
});

it('[E043][E218] Églantine confie la restauration des Sept Flammes et la première quête au groupe', () => {
    const start = newGame(data, 'introduction');
    const intro = data.nodes[start.node]?.event;
    expect(intro).toMatchObject({ kind: 'talk', speaker: 'Églantine' });
    if (intro?.kind !== 'talk') throw new Error('Introduction attendue');
    expect(intro.lines.join(' ')).toContain('Le Seigneur des Brumes a dispersé les Sept Flammes et me retient loin du village');
    expect(intro.lines.join(' ')).toContain('me libérer');
    expect(intro.lines.join(' ')).toContain('Réunis Lila, Borin et Nox, puis rapporte la première flamme');
    expect(playSlice('introduction').state.inventory.first_flame).toBe(1);
});

it('[E229][E249] les mêmes identifiants de dialogue chargent les variantes française et anglaise', () => {
    expect(sceneContentErrors(scene, dialogue, slice)).toEqual([]);
    const english = buildGameData(slice, scene as unknown as Scene, world, 'en');
    const start = newGame(english, 'intro');
    expect(english.nodes[start.node]?.event).toMatchObject({ kind: 'talk', lines: dialogue.appel_eglantine.en });
    expect(data.nodes[start.node]?.event).toMatchObject({ kind: 'talk', lines: dialogue.appel_eglantine.fr });
    const missing = Object.fromEntries(Object.entries(dialogue).filter(([id]) => id !== 'appel_eglantine'));
    expect(sceneContentErrors(scene, missing)).toContain('scène/village.place: dialogue inconnu');
    expect(sceneContentErrors(scene, { ...dialogue, appel_eglantine: { fr: ['Bonjour'] } })).toContain(
        "dialogues/appel_eglantine: must have required property 'en'");
});

it('[E346] les événements de lieu rejettent un type arbitraire ou un champ script', () => {
    const scene = {
        nodes: {
            arbitraire: { event: { kind: 'execute_code' } },
            piratage: { event: { kind: 'talk', speaker: 'Pestouille', lines: [], script: 'return 1' } }
        }
    };
    expect(sceneContentErrors(scene, dialogue)).toEqual([
        'scène/arbitraire: événement déclaratif invalide',
        'scène/piratage: événement déclaratif invalide'
    ]);
});

it('[E131] les définitions assemblées sont gelées sans geler les données source', () => {
    const draft = structuredClone(scene) as unknown as Scene;
    const assembled = buildGameData(slice, draft, world);
    expect(Object.isFrozen(draft.nodes)).toBe(false);
    expect(Object.isFrozen(assembled)).toBe(true);
    expect(Object.isFrozen(assembled.rules.skills.fire_breath)).toBe(true);
    expect(Object.isFrozen(assembled.encounters.forest_intro?.foes[0]?.stats)).toBe(true);
    expect(Object.isFrozen(assembled.nodes['village.place']?.event)).toBe(true);
    const start = newGame(assembled, 'contenu');
    expect(step(start, assembled, { type: 'move', to: 'village.inn' }).state.party[1]?.definitionId).toBe('lila');
});

it('les bornes d’une rencontre refusent un ordre inversé ou des PV négatifs', () => {
    const invalid = { ...scene, balance: {
        a: { offense: [3, 2], health: [0] },
        b: { offense: [-1, 1], health: [-1] }
    } };
    expect(sceneContentErrors(invalid, dialogue)).toEqual([
        'équilibrage/a: bornes inversées', 'équilibrage/b/health/0: must be >= 0'
    ]);
});

it('[E227] le sanctuaire annonce le verrou et la quête possède un parcours sans blocage', () => {
    const start = { ...newGame(data, 'avertissement'), node: 'forest.camp' };
    const gate = step(start, data, { type: 'move', to: 'forest.temple_gate' });
    expect(gate.lines).toContain("La porte ne s'ouvre qu'à un groupe de quatre.");
    const denied = step(gate.state, data, { type: 'move', to: 'temple.hall' });
    expect(denied.state.node).toBe('forest.temple_gate');
    expect(denied.lines).toContain('Passage fermé.');
    expect(playSlice('avertissement').state.quest.status).toBe('completed');
});

it('la campagne classique joue sa première flamme et règle le butin intégral une seule fois', () => {
    const seed = 'première flamme source';
    let played = newGame(data, seed, 'v1.0');
    expect(played.quest.questId).toBe('quest_first_flame');
    const run = playSlice(seed, data, 'v1.0');
    let usedHerbs = 0;
    for (const action of run.actions) {
        const result = step(played, data, action);
        played = result.state;
        if (action.type !== 'battle') continue;
        for (const entry of result.events) {
            if (entry.type === 'heal' && action.commands.some(command => command.type === 'item'
                && command.actorId === entry.actorId && command.itemId === 'healing_herb')) usedHerbs++;
        }
    }
    expect(run.state.quest).toMatchObject({
        questId: 'quest_first_flame', done: ['reach_forest', 'defeat_root_guardian'], status: 'completed', rewarded: true
    });
    expect(run.state.gold).toBe(142);
    expect(run.state.inventory).toEqual({ healing_herb: 6 - usedHerbs, root_key: 1, bark_charm: 1 });
    expect(run.log.filter(line => line === 'Quête « quest_first_flame » accomplie : 250 XP.')).toHaveLength(1);
    const before = step(run.state, data, { type: 'move', to: 'temple.antechamber' }).state;
    const after = step(before, data, { type: 'move', to: 'temple.boss' }).state;
    expect(after.gold).toBe(142);
    expect(after.inventory).toEqual(run.state.inventory);
    expect(after.party.map(member => member.xp)).toEqual(run.state.party.map(member => member.xp));
});

it('une récompense de quête retenue par la pile reste attribuable sans transaction partielle', () => {
    const before = {
        ...newGame(data, 'pile', 'v1.0'),
        node: 'temple.antechamber', flags: ['root_key'], achieved: ['reach_forest', 'defeat_root_guardian'],
        inventory: { healing_herb: 97 }, cleared: ['temple.boss']
    };
    const blocked = step(before, data, { type: 'move', to: 'temple.boss' });
    expect(blocked.state.quest.status).toBe('active');
    expect(blocked.state.gold).toBe(0);
    expect(blocked.state.inventory.healing_herb).toBe(97);
    expect(blocked.lines).toContain('Pile maximale atteinte');
    const after = step({ ...blocked.state, inventory: { healing_herb: 96 } }, data, { type: 'move', to: 'temple.antechamber' });
    expect(after.state.quest.status).toBe('completed');
    expect(after.state.gold).toBe(100);
    expect(after.state.inventory.healing_herb).toBe(99);
});

it('les variantes du MVP vérifient les renforts et leurs références', () => {
    const invalid = { ...scene, mvpEncounters: {
        forest_intro: { ...scene.mvpEncounters.forest_intro, reinforcements: [{ creatureId: 'inconnu', level: 3 }] },
        roncier: { ...scene.mvpEncounters.roncier, reinforcements: [{ creatureId: 'riverwisp', level: 51 }] }
    } };
    expect(sceneContentErrors(invalid, dialogue, slice)).toEqual([
        'MVP/forest_intro: renfort inconnu inconnu', 'MVP/roncier/reinforcements/0/level: must be <= 50'
    ]);
});

it('[E042] le parcours en largeur relie les 19 lieux (parvis du temple compris) et signale la suppression d’un passage', () => {
    const graph = data.world;
    const reaches = solve(graph, graph.start);
    expect(reaches.reached).toHaveLength(19);
    expect(reaches.reached).toContain('temple.boss');
    const withoutForest = { ...graph, transitions: graph.transitions.filter(link => !link.includes('forest.entry')) };
    expect(validateWorld(withoutForest)).toContain('nœud non atteint : temple.boss');
    expect(solve(withoutForest, graph.start).reached).toHaveLength(6);
});

it('l’attaque classique lit les 15 points de puissance du contenu source', () => {
    const player = unit('pestouille', 'player', { s: { attack: 30, luck: 0 } });
    const target = unit('dewdrop', 'enemy', { s: { hp: 200, defense: 10 } });
    const battle = createBattle({ units: [player, target], seed: 'attaque source', rulesetVersion: 'v1.0' });
    const [, afterCrit] = nextU32(battle.rng);
    const [variance] = nextU32(afterCrit);
    const expected = Math.floor(25 * (95 + variance % 11) / 100);
    const commands = [{ type: 'attack', actorId: player.id, targetId: target.id }] as const;
    const result = resolveRound(battle, commands, data.rules);
    expect(result.events.find(event => event.type === 'damage')?.amount).toBe(expected);
});
