// Assemble les données de la partie à partir des fichiers de contenu validés.
import originalGraph from '../../../content/world/world_graph.json' with { type: 'json' };
import type { ValidateFunction } from 'ajv';
import { mapDecor as validateDecor, mapLocations as validateLocations } from './generated/validators.mjs';
import { compileSourceQuest } from './source-content.ts';
import decor from '../../../content/world/mvp-decor.json' with { type: 'json' };
import { parseSourceMap } from './map-validation.ts';
import { piedTiled, readTiledMap, tiledPoint, withTiledGeometry, type TiledMap } from './tiled-map.ts';
import tableVillage from '../../../assets/cartes/tuiles-village.json' with { type: 'json' };
import villageTiled from '../../../content/tiled/village.json' with { type: 'json' };
import forestTiled from '../../../content/tiled/foret.json' with { type: 'json' };
import templeTiled from '../../../content/tiled/temple.json' with { type: 'json' };
import parvisTiled from '../../../content/tiled/parvis.json' with { type: 'json' };
import locations from '../../../content/world/mvp-locations.json' with { type: 'json' };
import villageMap from '../../../content/maps/village_lucioles/overworld.json' with { type: 'json' };
import forestMap from '../../../content/maps/foret_murmures/overworld.json' with { type: 'json' };
import templeMap from '../../../content/maps/foret_murmures/dungeon.json' with { type: 'json' };
import parvisMap from '../../../content/maps/foret_murmures/parvis.json' with { type: 'json' };
import quest_blocs from '../../../content/v1.0/quests/quest_blocs.json' with { type: 'json' };
import quest_camp from '../../../content/v1.0/quests/quest_camp.json' with { type: 'json' };
import quest_clairiere from '../../../content/v1.0/quests/quest_clairiere.json' with { type: 'json' };
import quest_lanternes from '../../../content/v1.0/quests/quest_lanternes.json' with { type: 'json' };
import quest_moussin from '../../../content/v1.0/quests/quest_moussin.json' with { type: 'json' };
import quest_oree from '../../../content/v1.0/quests/quest_oree.json' with { type: 'json' };
import quest_potager from '../../../content/v1.0/quests/quest_potager.json' with { type: 'json' };
import quest_provisions from '../../../content/v1.0/quests/quest_provisions.json' with { type: 'json' };
import quest_relais from '../../../content/v1.0/quests/quest_relais.json' with { type: 'json' };
import quest_retour from '../../../content/v1.0/quests/quest_retour.json' with { type: 'json' };
import quest_reunion from '../../../content/v1.0/quests/quest_reunion.json' with { type: 'json' };
import quest_sanctuaire from '../../../content/v1.0/quests/quest_sanctuaire.json' with { type: 'json' };
import quest_source from '../../../content/v1.0/quests/quest_source.json' with { type: 'json' };
import quest_vigie from '../../../content/v1.0/quests/quest_vigie.json' with { type: 'json' };
import { feuRoncier, seuilsRoncier, solveMap, statsAt, walkingRoute, type BossDef, type DialogueCondition, type DialogueTone, type EncounterBalance, type EvolutionBranch, type EquipmentDef, type EncounterDef, type FoeDef, type GameData, type HeroDef, type ItemDef, type MvpEncounter, type NodeEvent, type QuestSceneEvent, type SkillDef, type Stats, type TutorialGesture, type Unit, type WorldGraph, type MapLocation } from '@pestouille/engine';
import type { ContentBundle } from './validate.ts';
import personnages from '../../../content/dialogues/personnages.json' with { type: 'json' };
import dialogues from '../../../content/dialogues/first_flame.json' with { type: 'json' };
import mvpQuestSource from '../../../content/v1.0/quests/quest_first_flame.json' with { type: 'json' };
import { resolveBossId } from './aliases.ts';
import mvpAttack from '../../../content/v1.0/skills/basic_attack.json' with { type: 'json' };
import localisation from '../../../content/v1.0/localisation.json' with { type: 'json' };

interface Creature extends Pick<FoeDef, 'elements' | 'statusImmunities' | 'skills'> { evolutions: EvolutionBranch[]; id: string; name: string; element: FoeDef['element']; recruitable: boolean; baseChance: number; baseStats: Stats }
interface Job { id: string; name: string; skills: string[]; growth: Stats }
interface Item { id: string; kind: string; name: string; heal?: number; recruitBonus?: number; price: number; stackMax: number; slot?: EquipmentDef['slot']; bonus?: EquipmentDef['bonus'] }
interface Skill extends SkillDef { name: string }
interface Encounter { id: string; enemies: { creatureId: string; level: number }[]; rewards: { xp: number; gold: number; loot?: Record<string, number> }; lesson?: { hero: string; skill: string; line: Record<Locale, string> } }
interface Boss {
    id: string; hp: number; recruitable: boolean; rewards: Quest['rewards'];
    phases: { id: 'A' | 'B' | 'C'; skills: string[]; hpAbovePercent: number; fireDamagePercent?: number }[];
}
interface Quest { id: string; steps: string[]; rewards: { xp: number; items: string[] } }
interface HeroScene { recruitmentMastery?: number; name: string; job: string; level: number; element: FoeDef['element']; baseStats: Stats }
export interface Scene {
    onboarding: {
        intro: { title: Record<Locale, string>; lines: Record<Locale, string[]>; skip: Record<Locale, string> };
        tutorial: Record<TutorialGesture, Record<Locale, string>>;
    };
    presentation: Omit<NonNullable<GameData['presentation']>, 'bossWarning'> & { bossWarning: Record<Locale, string> };
    balance?: Record<string, EncounterBalance>;
    mvpEncounters?: Record<string, { balance: EncounterBalance; tacticalBalance?: EncounterBalance; reinforcements: Encounter['enemies'] }>;
    quest: string; boss: string; bossStats: Stats; summons: Record<string, { creatureId: string; level: number }>;
    heroes: Record<string, HeroScene>; startParty: string[]; partyFlag: { flag: string; members: string[] };
    nodes: Record<string, { name: string; dialogueId?: string; dialogueIds?: string[]; event?: NodeEvent; questEvents?: QuestSceneEvent[] }>;
}
type GraphOverlay = Pick<WorldGraph, 'start' | 'gates' | 'grants'>;
export type WorldFile = GraphOverlay | (GraphOverlay & {
    regions: WorldGraph['regions']; transitions: string[][]; checkpoints: string[];
});

const byId = <T extends { id: string }>(xs: unknown[]): Record<string, T> => Object.fromEntries((xs as T[]).map(x => [x.id, x]));
const growthOf = (b: Stats): Stats => ({ hp: Math.floor(b.hp / 10), mp: Math.floor(b.mp / 10), attack: Math.floor(b.attack / 10),
    defense: Math.floor(b.defense / 10), magic: Math.floor(b.magic / 10), resistance: Math.floor(b.resistance / 10), speed: Math.floor(b.speed / 10), luck: Math.floor(b.luck / 10) });

export function toWorld(w: WorldFile): WorldGraph {
    const graph = 'regions' in w ? w : { ...originalGraph, ...w, gates: [...originalGraph.gates, ...w.gates] };
    return { ...graph, transitions: graph.transitions.map(([from, to]) => [from ?? '', to ?? '']) };
}

const sideQuestSources = [quest_blocs, quest_camp, quest_clairiere, quest_lanternes, quest_moussin, quest_oree, quest_potager, quest_provisions, quest_relais, quest_retour, quest_reunion, quest_sanctuaire, quest_source, quest_vigie];
const sideQuests = sideQuestSources.map(compileSourceQuest);
const checkLocations = validateLocations as ValidateFunction<Record<string, MapLocation>>;
if (!checkLocations(locations)) throw new Error('Lieux du MVP invalides');
const mapLocations: Record<string, MapLocation> = locations;
if (!validateDecor(decor)) throw new Error('Décor du MVP invalide');
const footprintsByMap: Record<string, { x: number; y: number; width: number; height: number }[]> = decor;
const mapsAndTiles = [[villageMap, villageTiled], [forestMap, forestTiled], [templeMap, templeTiled], [parvisMap, parvisTiled]] as const;
export const playableTiledMaps = Object.fromEntries(mapsAndTiles.map(([map, tiled]) => [map.id, readTiledMap(tiled)]));
const maps = Object.fromEntries(mapsAndTiles.map(([raw]) => {
    const tiled = playableTiledMaps[raw.id]!;
    const footprints = footprintsByMap[raw.id];
    const marge = raw.id === villageMap.id ? 0 : 1;
    if (!footprints || footprints.some(({ x, y, width, height }) =>
        x < marge || y < marge || x + width > raw.width - marge || y + height > raw.height - marge)) {
        throw new Error(`Décor absent ou hors carte : ${raw.id}`);
    }
    const terrain = raw.terrain.map((row, y) => Array.from(row, (cell, x) =>
        footprints.some(f => x >= f.x && x < f.x + f.width && y >= f.y && y < f.y + f.height) ? '#' : cell).join(''));
    return [raw.id, withTiledGeometry(parseSourceMap({ ...raw, terrain }), tiled)] as const;
}));
if (Object.keys(decor).some(id => !Object.hasOwn(maps, id))) throw new Error('Décor associé à une carte inconnue');
for (const [node, location] of Object.entries(mapLocations)) {
    const map = maps[location.mapId];
    if (!map || solveMap(map, map.spawn, location.at).status !== 'solved') throw new Error(`Lieu inaccessible : ${node}`);
}

/** Carte éditée (éditeur tactile) : relief d'une carte jouable, en lignes « # » mur, « - » chemin, « . » herbe. */
export interface CarteEditee { nom: string; base: string; graine?: number; versionRelief?: 2; lignes: readonly string[] }
export interface CarteEditable { base: string; lignes: string[]; fixe: string[] }

const dansEmprise = (id: string, x: number, y: number): boolean =>
    (footprintsByMap[id] ?? []).some(f => x >= f.x && x < f.x + f.width && y >= f.y && y < f.y + f.height);

/** Relief d'une carte Tiled et masque des cases fixes (bordure, emprises du décor, repères) : « , » = case libre. */
export function carteEditable(id: string, tiled: unknown = playableTiledMaps[id]): CarteEditable {
    // Les propriétés Tiled d'une carte générée (base, graine, générateur, nom) ne font pas partie du schéma de jeu.
    const { properties: _proprietes, ...sansProprietes } = (tiled ?? {}) as Record<string, unknown>;
    const reference = playableTiledMaps[id];
    if (reference && (sansProprietes.width !== reference.width || sansProprietes.height !== reference.height)) {
        throw new Error('Relief de taille invalide');
    }
    const map = readTiledMap(sansProprietes);
    const [sol, collisions, reperes] = map.layers;
    const village = map.tilesets[0].name === 'village-sol';
    const chemins = new Set(village ? tableVillage.paves : [[...new Set(sol.data)].sort((a, b) => a - b)[1]]);
    const obstacles = new Set([...tableVillage.impraticables, tableVillage.gids.pont]);
    const lignes = Array.from({ length: map.height }, (_, y) => Array.from({ length: map.width }, (_, x) => {
        const i = y * map.width + x;
        return collisions.data[i] ? '#' : chemins.has(sol.data[i]) ? '-' : '.';
    }).join(''));
    const marques = new Set(reperes.objects.map(o => { const p = tiledPoint(map, o); return `${p.x},${p.y}`; }));
    const fixe = lignes.map((ligne, y) => Array.from(ligne, (c, x) =>
        x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1 || (village ? piedTiled(map, x, y) || obstacles.has(sol.data[y * map.width + x]!) : dansEmprise(id, x, y)) || marques.has(`${x},${y}`)
            ? c : ',').join(''));
    return { base: id, lignes, fixe };
}

/** Conserve le relief d'une variante historique hors des nouveaux décors et des accès du village. */
export function recalerReliefVillage(id: string, relief: readonly string[]): string[] {
    const { lignes, fixe } = carteEditable(id);
    if (relief.length !== lignes.length || relief.some((ligne, y) => ligne.length !== lignes[y]!.length || /[^#.-]/u.test(ligne))) {
        throw new Error('Relief de taille ou de caractères invalides');
    }
    return relief.map((ligne, y) => Array.from(ligne, (c, x) => {
        const base = lignes[y]![x]!, masque = fixe[y]![x]!;
        return masque !== ',' ? masque : base === '-' && c === '#' ? base : c;
    }).join(''));
}

/** Le jeu avec une carte éditée à la place de sa base. Le moteur juge : relief conforme au masque, chaque lieu et
 *  chaque sortie de la carte atteignables depuis l'arrivée. Lève une erreur lisible sinon ; ne modifie pas `data`. */
export function appliquerCarte(data: GameData, carte: CarteEditee): { data: GameData; tiled: Record<string, TiledMap> } {
    const base = mapsAndTiles.find(([raw]) => raw.id === carte.base);
    const origine = base && playableTiledMaps[carte.base];
    if (!base || !origine) throw new Error(`Carte de base inconnue : ${carte.base}`);
    const { lignes, fixe } = carteEditable(carte.base);
    if (carte.lignes.length !== lignes.length || carte.lignes.some((l, y) => l.length !== lignes[y]!.length || /[^#.-]/u.test(l))) {
        throw new Error('Relief de taille ou de caractères invalides');
    }
    if (carte.lignes.some((l, y) => Array.from(l).some((c, x) => fixe[y]![x] !== ',' && fixe[y]![x] !== c))) {
        throw new Error('Une case fixe (bordure, décor ou repère) a été modifiée');
    }
    const [herbe, chemin, mur] = [...new Set(origine.layers[0].data)].sort((a, b) => a - b);
    const tiled = structuredClone(origine);
    const cases = carte.lignes.join('');
    const village = origine.tilesets[0].name === 'village-sol';
    tiled.layers[0].data = Array.from(cases, (c, i) => {
        if (!village) return (c === '#' ? mur : c === '-' ? chemin : herbe) ?? 1;
        if (c === lignes[Math.floor(i / origine.width)]?.[i % origine.width]) return origine.layers[0].data[i]!;
        return c === '#' ? tableVillage.gids.roche : c === '-' ? tableVillage.gids.pave : tableVillage.gids.herbe;
    });
    tiled.layers[1].data = Array.from(cases, c => c === '#' ? 1 : 0);
    const terrain = carte.lignes.map(l => l.replace(/-/gu, '.'));
    const map = withTiledGeometry(parseSourceMap({ ...base[0], terrain }), readTiledMap(tiled));
    const arrivee = map.arrival ?? map.spawn;
    for (const [node, location] of Object.entries(data.mapLocations ?? {})) {
        if (location.mapId === map.id && !walkingRoute(data, map, arrivee, location.at)) {
            throw new Error(`Lieu inaccessible sur la carte éditée : ${node}`);
        }
    }
    for (const exit of map.exits) {
        if (!walkingRoute(data, map, arrivee, exit.at)) throw new Error(`Sortie inaccessible : ${exit.id}`);
    }
    // Le calque des obstacles complète les illustrations des cartes peintes.
    const murOrigine = origine.layers[1].data;
    const obstacles = Array.from(cases).flatMap((c, i) => c === '#' ? [{
        id: 100000 + i, name: 'mur', type: 'obstacle', x: (i % map.width) * tiled.tilewidth, y: Math.floor(i / map.width) * tiled.tileheight,
        width: 0, height: 0, rotation: 0, visible: true, point: true,
        properties: [{ name: 'ajoute', type: 'bool', value: !murOrigine[i] }]
    }] : []);
    const avecObstacles = { ...tiled, layers: [...tiled.layers, { id: 99, name: 'obstacles', type: 'objectgroup', visible: true,
        opacity: 1, x: 0, y: 0, objects: obstacles }] } as unknown as TiledMap;
    return {
        data: freezeData({ ...structuredClone(data), maps: { ...structuredClone(data.maps), [map.id]: map } }),
        tiled: { ...playableTiledMaps, [map.id]: village ? tiled : avecObstacles }
    };
}

type Locale = 'fr' | 'en';
const dictionary: Readonly<Record<string, Readonly<Record<Locale, readonly string[]> & { tons?: Readonly<Record<string, string>>; conditions?: Readonly<Record<string, DialogueCondition>> }>>> = dialogues;

function freezeData<T>(value: T): T {
    if (value !== null && typeof value === 'object') {
        for (const child of Object.values(value) as unknown[]) freezeData(child);
        Object.freeze(value);
    }
    return value;
}

export function buildGameData(bundle: ContentBundle, scene: Scene, world: WorldFile, locale: Locale = 'fr'): GameData {
    const creatures = byId<Creature>(bundle.creatures), jobs = byId<Job>(bundle.jobs), items = byId<Item>(bundle.items);
    const skills = byId<Skill>(bundle.skills), encounters = byId<Encounter>(bundle.encounters), bosses = byId<Boss>(bundle.bosses);
    const quest = byId<Quest>(bundle.quests)[scene.quest];
    const boss = bosses[scene.boss];
    if (!quest || !boss) throw new Error('scène : quête ou boss inconnu');
    // Les récompenses du boss passent par la quête de la tranche, une seule fois.
    const phases = boss.phases;
    if (boss.hp !== scene.bossStats.hp || boss.recruitable || phases.length !== 3
        || new Set(phases.map(p => p.id)).size !== 3
        || phases.some(p => p.hpAbovePercent !== seuilsRoncier[p.id]
            || p.fireDamagePercent !== (p.id === 'C' ? feuRoncier : undefined))
        || boss.rewards.xp !== quest.rewards.xp || boss.rewards.items.length !== quest.rewards.items.length
        || boss.rewards.items.some((item, i) => item !== quest.rewards.items[i])) {
        throw new Error('Roncier : paramètres de combat ou récompenses incohérents');
    }
    const foe = (creatureId: string, level: number): FoeDef => {
        const c = creatures[creatureId];
        if (!c) throw new Error(`créature inconnue : ${creatureId}`);
        return {
            ...(c.elements === undefined ? {} : { elements: { ...c.elements } }),
            ...(c.statusImmunities === undefined ? {} : { statusImmunities: [...c.statusImmunities] }),
            ...(c.skills === undefined ? {} : { skills: [...c.skills] }),
            baseChance: c.baseChance, definitionId: c.id, name: c.name, level, element: c.element, recruitable: c.recruitable, affinity: c.baseChance - 35, stats: statsAt(c.baseStats, growthOf(c.baseStats), level) };
    };
    const heroes: Record<string, HeroDef> = Object.fromEntries(Object.entries(scene.heroes).map(([id, h]) => {
        const job = jobs[h.job];
        if (!job) throw new Error(`métier inconnu : ${h.job}`);
        return [id, { name: h.name, job: h.job, level: h.level, element: h.element, baseStats: h.baseStats, growth: job.growth, skills: [...job.skills],
            ...(h.recruitmentMastery === undefined ? {} : { recruitmentMastery: h.recruitmentMastery }) }];
    }));
    const summons: Record<string, Unit> = Object.fromEntries(Object.entries(scene.summons).map(([skill, s]) => {
        const f = foe(s.creatureId, s.level);
        return [skill, { id: 'rejeton', definitionId: f.definitionId, team: 'enemy', level: f.level, stats: f.stats, hp: f.stats.hp, mp: f.stats.mp, element: f.element, recruitable: false, boss: false, affinity: 0 } satisfies Unit];
    }));
    const phase = (id: 'A' | 'B' | 'C'): string[] => boss.phases.find(p => p.id === id)?.skills ?? [];
    const encounterBalance = (id: string): { balance?: EncounterBalance } => {
        const configured = scene.balance?.[id];
        return configured === undefined ? {} : { balance: structuredClone(configured) };
    };
    const def: BossDef = { phases: { A: phase('A'), B: phase('B'), C: phase('C') } };
    const namesById: Readonly<Record<string, string>> = localisation[locale];
    const names: Record<string, string> = { ...Object.fromEntries(Object.values(creatures).map(c => [c.id, namesById[c.id] ?? c.name])),
        [scene.quest]: mvpQuestSource.title, [mvpQuestSource.id]: mvpQuestSource.title,
        ...Object.fromEntries(sideQuestSources.map(q => [q.id, q.title])),
        ...Object.fromEntries(Object.values(jobs).map(j => [j.id, namesById[j.id] ?? j.name])),
        ...Object.fromEntries(Object.values(items).map(i => [i.id, i.name])), ...Object.fromEntries(Object.values(skills).map(k => [k.id, k.name])),
        ...Object.fromEntries(Object.entries(scene.heroes).map(([id, h]) => [id, h.name])), [boss.id]: namesById[boss.id] ?? 'Roncier', rejeton: 'Rejeton' };
    const visit = mvpQuestSource.objectives.find(objective => objective.kind === 'visit' && objective.targetId === 'foret_murmures_overworld');
    const defeat = mvpQuestSource.objectives.find(objective => objective.kind === 'defeat' && resolveBossId(objective.targetId) === boss.id);
    if (!visit || !defeat) throw new Error('Objectifs de la quête du MVP introuvables');
    const mvpQuest: NonNullable<GameData['mvpQuest']> = {
        id: mvpQuestSource.id,
        steps: mvpQuestSource.objectives.map(objective => objective.id),
        entry: { node: 'forest.entry', step: visit.id },
        boss: { id: resolveBossId(defeat.targetId), step: defeat.id },
        rewards: { xp: mvpQuestSource.rewards.xp, gold: mvpQuestSource.rewards.gold, items: [], itemStacks: mvpQuestSource.rewards.items }
    };
    const localizedLines = (id: string): string[] => {
        const entry = dictionary[id];
        if (!entry || entry.fr.length !== entry.en.length) throw new Error(`Dialogue inconnu ou incomplet : ${id}`);
        return [...entry[locale]];
    };
    function localizedEvent(event: NodeEvent, dialogueIds: readonly string[]): NodeEvent {
        const localized = dialogueIds.length === 0 ? event : { ...event, lines: dialogueIds.flatMap(localizedLines) };
        // Répliques conditionnées : dialogue seul de son événement (contrôlé par validate.ts), indices inchangés.
        const conditions = dictionary[dialogueIds[0] ?? '']?.conditions;
        if (localized.kind === 'talk' && conditions) localized.conditions = conditions;
        if (localized.kind === 'join' && localized.jobDialogues) {
            return { ...localized, jobLines: Object.fromEntries(Object.entries(localized.jobDialogues).map(
                ([job, id]) => [job, localizedLines(id)])) };
        }
        if (localized.kind !== 'talk' || !localized.choices) return localized;
        return { ...localized, choices: localized.choices.map(choice => {
            if (choice.dialogueId === undefined) return choice;
            const lines = localizedLines(choice.dialogueId);
            return locale === 'fr' ? { ...choice, lines } : { ...choice, label: lines[0] ?? choice.id, lines };
        }) };
    }
    /** Une page à choix sans réplique reprend, comme question, la dernière réplique entendue avant elle dans le même lieu
     *  (même quête), ou celle de l'événement du lieu : le joueur sait à quoi il répond (25/11). */
    function avecQuestions(entries: QuestSceneEvent[], avant: readonly string[]): QuestSceneEvent[] {
        return entries.map((entry, index) => {
            const { event } = entry;
            if (event.kind !== 'talk' || !event.choices?.length || event.lines.length) return entry;
            const precedent = entries.slice(0, index).reverse().find(e => e.questId === entry.questId && e.event.lines?.length);
            const question = (precedent?.event.lines ?? avant).at(-1);
            return question === undefined ? entry : { ...entry, event: { ...event, question } };
        });
    }
    const nodes = Object.fromEntries(Object.entries(scene.nodes).map(([id, node]) => [id, {
        name: node.name,
        ...(node.event === undefined ? {} : { event: localizedEvent(node.event, node.dialogueIds ?? (node.dialogueId === undefined ? [] : [node.dialogueId])) }),
        ...(node.questEvents === undefined ? {} : { questEvents: avecQuestions(node.questEvents.map(entry =>
            ({ ...entry, event: localizedEvent(entry.event, entry.dialogueId === undefined ? [] : [entry.dialogueId]) })),
            node.event === undefined ? [] : localizedEvent(node.event, node.dialogueIds ?? (node.dialogueId === undefined ? [] : [node.dialogueId])).lines ?? []) })
    }]));
    const dialogueTones: Partial<Record<string, DialogueTone>> = {};
    for (const entry of Object.values(dictionary)) {
        for (const [index, tone] of Object.entries(entry.tons ?? {})) {
            const line = entry[locale][Number(index)];
            if (line !== undefined) dialogueTones[line] = tone as DialogueTone;
        }
    }
    const phaseLines = dictionary.roncier_phases?.[locale] ?? [];
    const mage = jobs['mage'], healer = jobs['healer'];
    const startingJobs = mage && healer ? { lila: { mage, healer } } : {};
    const { presentation, onboarding } = scene;
    const { intro, tutorial } = onboarding;
    const data: GameData = {
        langue: locale,
        dialogueTones,
        presentation: { ...presentation, bossWarning: presentation.bossWarning[locale] },
        onboarding: {
            intro: { title: intro.title[locale], lines: intro.lines[locale], skip: intro.skip[locale] },
            tutorial: { move: tutorial.move[locale], talk: tutorial.talk[locale], map: tutorial.map[locale],
                inventory: tutorial.inventory[locale], quest: tutorial.quest[locale] }
        },
        equipment: Object.fromEntries(Object.values(items).flatMap(item =>
            item.slot && item.bonus ? [[item.id, { slot: item.slot, bonus: item.bonus }]] : [])),
        world: toWorld(world), mvpQuest, sideQuests, maps, mapLocations, startingJobs,
        flameReturn: [...dialogues.retour_eglantine[locale]],
        bossPhaseLines: { B: phaseLines.slice(0, 2), C: phaseLines.slice(2) },
        flameEpilogue: locale === 'fr' ? 'La première flamme est revenue. Il en reste six à rallumer.'
            : 'The first flame has returned. Six more remain to be lit.',
        quest: { id: quest.id, steps: quest.steps, rewards: quest.rewards },
        rules: {
            attackPower: { 'v1.0': mvpAttack.power },
            skills: Object.fromEntries(Object.values(skills).map(k => [k.id, { id: k.id, mpCost: k.mpCost, power: k.power, kind: k.kind, element: k.element, target: k.target,
                ...(k.damageType === undefined ? {} : { damageType: k.damageType }),
                ...(k.status === undefined ? {} : { status: { ...k.status } })
            }])),
            items: Object.fromEntries(Object.values(items).filter(i => i.heal !== undefined || i.recruitBonus !== undefined).map(i => [i.id, {
                id: i.id, heal: i.heal ?? 0,
                ...(i.recruitBonus === undefined ? {} : { recruitBonus: i.recruitBonus })
            } satisfies ItemDef])),
            summons
        },
        species: Object.fromEntries(Object.values(creatures).map(c => [c.id, { ...c, growth: growthOf(c.baseStats) }])),
        heroes, startParty: scene.startParty, partyFlag: scene.partyFlag, nodes,
        encounters: Object.fromEntries(Object.values(encounters).map(e => [e.id, {
            foes: e.enemies.map(x => foe(x.creatureId, x.level)), ...encounterBalance(e.id),
            ...e.rewards,
            ...(e.lesson === undefined ? {} : { lesson: { ...e.lesson, line: e.lesson.line[locale] } })
        } satisfies EncounterDef])),
        mvpEncounters: Object.fromEntries(Object.entries(scene.mvpEncounters ?? {}).map(([id, entry]) => [id, {
            balance: entry.balance, ...(entry.tacticalBalance === undefined ? {} : { tacticalBalance: entry.tacticalBalance }),
            reinforcements: entry.reinforcements.map(enemy => foe(enemy.creatureId, enemy.level))
        } satisfies MvpEncounter])),
        boss: { unit: { id: boss.id, definitionId: boss.id, team: 'enemy', level: 8, stats: scene.bossStats, hp: scene.bossStats.hp, mp: scene.bossStats.mp, element: 'earth', skills: [...new Set(Object.values(def.phases).flat())], recruitable: false, boss: true, affinity: 0 }, def, name: names[boss.id]!, ...encounterBalance(boss.id) },
        speakerIds: Object.fromEntries<string>([
            ...Object.entries(scene.heroes).map(([id, h]) => [h.name, id] as const),
            ['Églantine', 'eglantine'],
            ...Object.entries(personnages).map(([id, p]) => [p.nom, id] as const)
        ]),
        speakerTitles: {
            ...Object.fromEntries(Object.values(personnages).map(p => [p.nom, `${p.nom}, ${p.fonction[locale]}`])),
            Églantine: localisation[locale].eglantine
        },
        names, shopItems: Object.fromEntries(Object.values(items).map(i => [i.id, { id: i.id, price: i.price, stackMax: i.stackMax, kind: i.kind }]))
    };
    return freezeData(structuredClone(data));
}
