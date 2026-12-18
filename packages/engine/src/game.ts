// La partie : exploration du graphe, événements de lieux, combats, énigmes, quête. Pur et déterministe :
// step(état, données, action) rend un nouvel état et les lignes à afficher. L'interface ne fait qu'appeler step.
import { enemyCommands, type BossDef } from '@pestouille/combat';
import { createBattle, resolveRound, type EncounterBalance } from '@pestouille/combat';
import { evolveCreature, type EvolutionSpecies, type EvolutionState } from '@pestouille/creatures';
import { buy, sell, awardEncounter, changeInventory, equip, type EquipmentSlot, type EncounterReward, type ShopItem } from '@pestouille/inventory';
import { gainXp, statsAt, xpForLevel, type DifficultyId } from '@pestouille/characters';
import { blockTile, newPuzzle, press, pushMove, solved, type Dir, type PuzzleState } from '@pestouille/world';
import { advanceQuest, applyQuestEvent, startQuest, type QuestDef, type QuestPlan, type QuestProgress, type QuestRewards, type QuestState } from '@pestouille/quests';
import { DEFAULT_RESERVE_CAPACITY } from '@pestouille/core';
import type { Battle, BattleEvent, Command, Element, Rules, RulesetVersion, Stats, Unit } from '@pestouille/core';
import { gridExits, gridNode, gridPosition, type GridPosition } from './exploration.ts';
import { canUseMapExit, samePoint, moveOnMap, solveMap, type MapLocation, type TileMap, type TilePoint, type TilePosition } from '@pestouille/world';
import { observeLocation, questItemCollections } from './world-quests.ts';
import { canEnter, transitionWorld, respawnAfterDefeat, type WorldGraph } from '@pestouille/world';

type CreatureTraits = Pick<Unit, 'element' | 'stats' | 'skills' | 'elements' | 'statusImmunities'>;
export interface HeroDef { recruitmentMastery?: number; job?: string; name: string; level: number; element: Element; baseStats: Stats; growth: Stats; skills: string[] }
export interface FoeDef extends CreatureTraits { baseChance?: number; definitionId: string; name: string; level: number; recruitable: boolean; affinity: number }
export interface EncounterDef extends EncounterReward {
    foes: FoeDef[]; balance?: EncounterBalance;
    lesson?: { hero: string; skill: string; line: string };
}
export interface EquipmentDef {
    slot: EquipmentSlot;
    bonus: Partial<Omit<Stats, 'hp' | 'mp'>>;
}
export interface MvpEncounter {
    reinforcements: FoeDef[];
    balance: EncounterBalance;
    tacticalBalance?: EncounterBalance;
}
export type DialogueTone = 'joie' | 'mefiance' | 'surprise' | 'colere' | 'bouderie' | 'sommeil';
export interface DialogueChoice { id: string; dialogueId?: string; label?: string; requires?: readonly string[]; flag: string; step?: string; lines?: readonly string[] }
/** Drapeau requis pour jouer la réplique ; préfixé de « ! », drapeau qui doit être absent. */
export type DialogueCondition = string;
export type NodeEvent =
    | { kind: 'talk'; speaker?: string; lines: string[]; conditions?: Readonly<Partial<Record<number, DialogueCondition>>>; choices?: readonly DialogueChoice[]; question?: string }
    | { kind: 'join'; hero: string; step: string; lines: string[]; jobDialogues?: Record<string, string>; jobLines?: Record<string, string[]> }
    | { kind: 'rest'; lines: string[] }
    | { kind: 'battle'; encounter: string; tutorialRecruit?: boolean; recruitment?: { flag: string; minMastery: number }; lines?: string[] }
    | { kind: 'puzzle'; puzzle: 'blocks' | 'switches'; layout?: 'fresque'; step: string; flag: string; lines: string[] }
    | { kind: 'chest'; item: string; flag: string; step: string; lines: string[] }
    | { kind: 'boss'; step: string; then: string; lines: string[] };
export interface QuestSceneEvent {
    id: string; questId: string; dialogueId?: string; requires?: readonly string[];
    targetId?: string; after?: readonly string[]; afterObjectives?: readonly string[];
    requiresInteraction?: boolean; event: NodeEvent;
}
interface StartingJob { growth: Stats; skills: string[] }

export interface GameData {
    species?: Record<string, EvolutionSpecies & Omit<CreatureTraits, 'stats'> & { recruitable: boolean }>;
    equipment?: Record<string, EquipmentDef>;
    presentation?: {
        camp?: string; leader: string; basicAttack: string; breath: string; claw?: string; trophy: string; bossWarning: string; clinic: string;
        regions: Readonly<Record<string, string>>; regionAttributes: Readonly<Record<string, string>>; currency: string;
    };
    onboarding?: { intro: { title: string; lines: readonly string[]; skip: string }; tutorial: Record<TutorialGesture, string> };
    langue?: 'fr' | 'en';
    dialogueTones?: Readonly<Partial<Record<string, DialogueTone>>>;
    speakerIds?: Readonly<Record<string, string>>;
    maps?: Record<string, TileMap>; mapLocations?: Record<string, MapLocation>;
    sideQuests?: readonly QuestPlan[];
    startingJobs?: Record<string, Record<string, StartingJob>>;
    bossPhaseLines?: Record<string, readonly string[]>;
    flameEpilogue?: string; flameReturn?: readonly string[];
    world: WorldGraph; quest: QuestDef; rules: Rules;
    mvpQuest?: QuestDef & { entry: { node: string; step: string }; boss: { id: string; step: string } };
    heroes: Record<string, HeroDef>; startParty: string[]; partyFlag: { flag: string; members: string[] };
    nodes: Record<string, { name: string; event?: NodeEvent; questEvents?: readonly QuestSceneEvent[] }>;
    encounters: Record<string, EncounterDef>;
    mvpEncounters?: Record<string, MvpEncounter>;
    boss: { unit: Unit; def: BossDef; name: string; balance?: EncounterBalance };
    speakerTitles?: Readonly<Record<string, string>>;
    names: Record<string, string>; shopItems?: Record<string, ShopItem & { kind?: string }>;
}
export interface Member {
    affinity?: number;
    history?: EvolutionState['history'];
    learned?: string[];
    equipment?: Partial<Record<EquipmentDef['slot'], string>>;
    id: string; definitionId: string; name: string; level: number; xp: number; hp: number; mp: number; job?: string; creature?: CreatureTraits }
export interface GameState {
    version: 1; rulesetVersion: RulesetVersion; difficulty: DifficultyId; seed: string; node: string; flags: string[]; visited: string[]; cleared: string[];
    party: Member[]; reserve: Member[]; bestiary: string[]; inventory: Record<string, number>; gold: number;
    /** Créatures vues en combat. Le bestiaire historique reste la trace des recrutements. */
    encountered?: string[];
    grid?: GridPosition;
    tutorial?: TutorialGesture[];
    sideQuests?: Record<string, QuestProgress>;
    quest: QuestState; achieved: string[]; rewardedEncounters: string[]; dialogueChoices: Record<string, string>;
    questEventsPlayed?: string[]; activeQuestEvent?: string;
    battle: Battle | null; battleNode: string | null; battles: number;
    puzzle: PuzzleState | null; finished: boolean;
}
export type TutorialGesture = 'move' | 'talk' | 'map' | 'inventory' | 'quest';
export type GridAction = { type: 'walk'; to: TilePoint } | { type: 'use_exit'; id: string };
export type GameAction = GridAction
    | { type: 'move'; to: string }
    | { type: 'interact' }
    | { type: 'equip'; memberId: string; itemId: string }
    | { type: 'unequip'; memberId: string; slot: EquipmentDef['slot'] }
    | { type: 'buy'; itemId: string }
    | { type: 'sell'; itemId: string }
    | { type: 'evolve'; memberId: string; targetId: string }
    | { type: 'rest' }
    | { type: 'collect_quest_item'; itemId?: string }
    | { type: 'claim_quest'; questId: string }
    | { type: 'choose_starting_job'; heroId: string; job: string }
    | { type: 'choose_dialogue'; choiceId: string }
    | { type: 'release'; reserveId: string }
    | { type: 'swap'; activeId: string; reserveId: string }
    | { type: 'battle'; commands: Command[] }
    | { type: 'push'; dir: Dir }
    | { type: 'press'; index: number }
    | { type: 'reset_puzzle' };
export interface StepResult { state: GameState; lines: string[]; events: BattleEvent[] }

export const SAVE_VERSION = 3;

function creatureDefinition(data: GameData, member: Member): CreatureTraits | undefined {
    return member.creature ?? Object.values(data.encounters).flatMap(encounter => encounter.foes)
        .find(foe => foe.definitionId === member.definitionId);
}
const selectedJob = (data: GameData, member: Member): StartingJob | undefined =>
    member.job === undefined ? undefined : data.startingJobs?.[member.id]?.[member.job];

export const memberSkills = (data: GameData, member: Member): readonly string[] =>
    [...new Set([...(selectedJob(data, member)?.skills ?? data.heroes[member.id]?.skills ?? creatureDefinition(data, member)?.skills ?? []), ...member.learned ?? []])];

function heroUnit(data: GameData, member: Member): Unit {
    const hero = data.heroes[member.id];
    const creature = hero ? undefined : creatureDefinition(data, member);
    const element = hero?.element ?? creature?.element;
    if (!element) throw new Error(`membre inconnu : ${member.id}`);
    return { id: member.id, definitionId: member.definitionId, team: 'player', level: member.level, stats: maxStats(data, member),
        ...traits(creature), skills: memberSkills(data, member),
        ...(hero?.recruitmentMastery === undefined ? {} : { recruitmentMastery: hero.recruitmentMastery }),
        hp: member.hp, mp: member.mp, element, recruitable: false, boss: false, affinity: member.affinity ?? 0 };
}
export const maxStats = (data: GameData, member: Member): Stats => {
    const hero = data.heroes[member.id];
    const species = data.species?.[member.definitionId];
    const stats = hero ? statsAt(hero.baseStats, selectedJob(data, member)?.growth ?? hero.growth, member.level)
        : species ? statsAt(species.baseStats, species.growth, member.level)
        : { ...(creatureDefinition(data, member)?.stats
            ?? { hp: member.hp, mp: member.mp, attack: 1, defense: 1, magic: 1, resistance: 1, speed: 1, luck: 1 }) };
    for (const itemId of Object.values(member.equipment ?? {})) {
        const bonus = data.equipment?.[itemId]?.bonus;
        if (!bonus) continue;
        for (const key of Object.keys(bonus) as (keyof EquipmentDef['bonus'])[]) stats[key] += bonus[key] ?? 0;
    }
    return stats;
};
function newMember(data: GameData, id: string): Member {
    const h = data.heroes[id];
    if (!h) throw new Error(`héros inconnu : ${id}`);
    const s = statsAt(h.baseStats, h.growth, h.level);
    return { id, definitionId: id, name: h.name, level: h.level, xp: xpForLevel(h.level), hp: s.hp, mp: s.mp };
}
const traits = (definition: Pick<CreatureTraits, 'elements' | 'statusImmunities'> | undefined): Pick<Unit, 'statusImmunities' | 'elements'> => ({
    ...(definition?.statusImmunities === undefined ? {} : { statusImmunities: [...definition.statusImmunities] }),
    ...(definition?.elements === undefined ? {} : { elements: { ...definition.elements } })
});
const foeUnit = (f: FoeDef, i: number): Unit => ({ id: `${f.definitionId}-${i + 1}`, definitionId: f.definitionId, team: 'enemy', level: f.level,
    ...traits(f), ...(f.skills === undefined ? {} : { skills: [...f.skills] }), ...(f.baseChance === undefined ? {} : { baseChance: f.baseChance }), stats: f.stats, hp: f.stats.hp, mp: f.stats.mp, element: f.element, recruitable: f.recruitable, boss: false, affinity: f.affinity });

export function campaignEncounter(
    data: GameData, id: string, rulesetVersion: RulesetVersion, fullParty: boolean, difficulty: DifficultyId = 'story'
): { enemies: Unit[]; balance?: EncounterBalance; boss?: BossDef } {
    const boss = data.boss.unit.definitionId === id ? data.boss : undefined;
    const encounter = data.encounters[id];
    const mvp = rulesetVersion === 'v1.0' && fullParty ? data.mvpEncounters?.[id] : undefined;
    const foes = [...(encounter?.foes ?? []), ...(mvp?.reinforcements ?? [])];
    const enemies = foes.map((foe, index) => foeUnit(
        rulesetVersion === 'v1.0' && foe.baseChance !== undefined ? { ...foe, affinity: 0 } : foe,
        index + (boss === undefined ? 0 : 1)
    ));
    if (boss) enemies.unshift(structuredClone(boss.unit));
    const balance = (difficulty === 'tactical' ? mvp?.tacticalBalance : undefined)
        ?? mvp?.balance ?? (fullParty ? boss?.balance ?? encounter?.balance : undefined);
    return { enemies, ...(balance === undefined ? {} : { balance }), ...(boss === undefined ? {} : { boss: boss.def }) };
}

export function newGame(
    data: GameData, seed: string, rulesetVersion: RulesetVersion = 'slice-1.1', difficulty: DifficultyId = 'story'
): GameState {
    if (data.startParty.length > 4 || !data.startParty.includes('pestouille') || new Set(data.startParty).size !== data.startParty.length) {
        throw new RangeError('Groupe initial invalide');
    }
    const s: GameState = {
        version: 1, rulesetVersion, difficulty, seed, node: data.world.start, flags: [], visited: [data.world.start], cleared: [],
        party: data.startParty.map(id => newMember(data, id)), reserve: [], bestiary: [], inventory: { healing_herb: 3 }, gold: 0,
        quest: startQuest(rulesetVersion === 'v1.0' ? data.mvpQuest ?? data.quest : data.quest), achieved: [], rewardedEncounters: [], dialogueChoices: {}, battle: null, battleNode: null, battles: 0, puzzle: null, finished: false
    };
    const state = enter(s, data, data.world.start, []).state;
    updateLocationObjectives(state, data);
    return state;
}

function questLoot({ items, itemStacks }: QuestRewards): Record<string, number> {
    const stacks = new Map<string, number>();
    for (const itemId of items) stacks.set(itemId, (stacks.get(itemId) ?? 0) + 1);
    for (const { itemId, quantity } of itemStacks ?? []) stacks.set(itemId, (stacks.get(itemId) ?? 0) + quantity);
    return Object.fromEntries(stacks);
}

function progressQuest(s: GameState, data: GameData, lines: string[]): void {
    const quest = data.mvpQuest?.id === s.quest.questId ? data.mvpQuest : data.quest;
    for (;;) {
        const next = quest.steps[s.quest.done.length];
        if (next === undefined || !s.achieved.includes(next)) return;
        const result = applyQuestEvent(s.quest, quest, { eventId: `step:${next}`, stepId: next });
        if (result.quest === s.quest) return;
        if (result.rewards) {
            const { xp, gold } = result.rewards;
            const loot = questLoot(result.rewards);
            const reward = awardEncounter({ gold: s.gold, items: s.inventory }, [], quest.id, { xp, gold: gold ?? 0, loot }, data.shopItems ?? {});
            if (!reward.ok) {
                lines.push(reward.error.message);
                return;
            }
            s.gold = reward.value.inventory.gold;
            s.inventory = reward.value.inventory.items;
            lines.push(`Quête « ${quest.id} » accomplie : ${xp} XP.`);
            for (const itemId of Object.keys(loot)) lines.push(`Objet obtenu : ${data.names[itemId] ?? itemId}.`);
            grantXp(s, xp, lines);
            if (data.flameEpilogue) {
                setFlag(s, 'flame_1');
                lines.push(data.flameEpilogue);
            }
            s.finished = true;
        }
        s.quest = result.quest;
    }
}

function achieve(s: GameState, data: GameData, step: string, lines: string[]): void {
    if (!s.achieved.includes(step)) s.achieved.push(step);
    progressQuest(s, data, lines);
}
function grantXp(s: GameState, xp: number, lines: string[]): void {
    for (const m of s.party) {
        const g = gainXp(m, xp);
        m.level = g.level; m.xp = g.xp;
        if (g.levelsGained > 0) lines.push(`${m.name} passe au niveau ${m.level} !`);
    }
}
const setFlag = (s: GameState, f: string): void => { if (!s.flags.includes(f)) s.flags.push(f); };
function restore(s: GameState, data: GameData): void {
    for (const m of s.party) { const st = maxStats(data, m); m.hp = st.hp; m.mp = st.mp; }
}

function enter(input: GameState, data: GameData, node: string, events: BattleEvent[]): StepResult {
    const s = structuredClone(input);
    const lines: string[] = [];
    const origin = data.nodes[s.node]?.event;
    if (s.node !== node && origin?.kind === 'join' && data.startingJobs?.[origin.hero]) {
        const member = [...s.party, ...s.reserve].find(m => m.id === origin.hero);
        const defaultJob = data.heroes[origin.hero]?.job;
        if (member && member.job === undefined && defaultJob !== undefined) {
            member.job = defaultJob;
            if (origin.jobLines) lines.push(...(origin.jobLines[defaultJob] ?? []));
        }
    }
    s.node = node; s.puzzle = null;
    delete s.activeQuestEvent;
    if (data.world.checkpoints.includes(node)) s.visited = s.visited.filter(previous => previous !== node);
    if (!s.visited.includes(node)) s.visited.push(node);
    lines.push(data.nodes[node]?.name ?? node);
    const mvpQuest = data.mvpQuest?.id === s.quest.questId ? data.mvpQuest : undefined;
    if (mvpQuest?.entry.node === node) achieve(s, data, mvpQuest.entry.step, lines);
    else progressQuest(s, data, lines);
    const ev = data.nodes[node]?.event;
    if (!ev) return { state: s, lines, events };
    // Une réplique conditionnée par un drapeau se rejoue : le groupe a pu changer depuis la dernière visite.
    const repeatable = ev.kind === 'rest' || (ev.kind === 'talk' && ev.conditions !== undefined);
    if (s.cleared.includes(node) && !repeatable) return { state: s, lines, events };
    playNodeEvent(s, data, ev, node, lines);
    return { state: s, lines, events };
}

function completeSceneEvent(s: GameState, key: string): void {
    if (s.activeQuestEvent === key) {
        (s.questEventsPlayed ??= []).push(key);
        delete s.activeQuestEvent;
    } else if (!s.cleared.includes(key)) s.cleared.push(key);
}

function currentQuestEvent(s: GameState, data: GameData): QuestSceneEvent | undefined {
    return data.nodes[s.node]?.questEvents?.find(entry => entry.id === s.activeQuestEvent);
}

export function currentDialogue(s: GameState, data: GameData): { key: string; event: NodeEvent | undefined } {
    const entry = currentQuestEvent(s, data);
    const event = entry?.event ?? data.nodes[s.node]?.event;
    return { key: entry?.id ?? s.node, event: event?.kind === 'talk' && event.conditions
        ? { ...event, lines: talkLines(s, data, event) } : event };
}

function talkLines(s: GameState, data: GameData, event: Extract<NodeEvent, { kind: 'talk' }>): string[] {
    return event.lines.flatMap((line, index) => {
        const condition = event.conditions?.[index];
        if (condition && s.flags.includes(condition.replace('!', '')) === condition.startsWith('!')) return [];
        // {absents} : les membres du groupe complet (partyFlag) qui manquent encore, en liste de la langue du jeu.
        const absents = data.partyFlag.members.filter(id => ![...s.party, ...s.reserve].some(m => m.id === id))
            .map(id => data.heroes[id]?.name ?? id);
        return [line.replace('{absents}', new Intl.ListFormat(data.langue, { type: 'conjunction' }).format(absents))];
    });
}

/** Règles du round et des aperçus de commande sur l’état courant. */
export function battleRules(s: GameState, data: GameData, battle: Battle): Rules {
    const { event } = currentDialogue(s, data);
    const queteMoussin = s.sideQuests?.quest_moussin?.phase === 'ACTIVE' && !s.bestiary.includes('mossling');
    const recruitment = event?.kind === 'battle' ? event.recruitment : undefined;
    return {
        ...data.rules,
        // Les recrues en attente rejoignent d’abord les emplacements actifs libres.
        reserveCapacity: (data.rules.reserveCapacity ?? DEFAULT_RESERVE_CAPACITY) + 4 - s.party.length,
        reserveIds: s.reserve.map(member => member.id), tutorialRecruit: !battle.tutorialRecruitDone,
        ...(!battle.tutorialRecruitDone || queteMoussin ? {
            requiredRecruit: { species: 'mossling', exclusive: queteMoussin && s.cleared.includes(s.node) && event?.kind === 'battle' && event.tutorialRecruit === true }
        } : {}),
        ...(recruitment === undefined ? {} : {
            recruitment: { minMastery: recruitment.minMastery, allowed: s.flags.includes(recruitment.flag) }
        })
    };
}

export function nextQuestEvent(s: GameState, data: GameData): QuestSceneEvent | undefined {
    if (s.battle || s.activeQuestEvent || s.puzzle && !solved(s.puzzle)) return undefined;
    if (data.nodes[s.node]?.event?.kind === 'join' && !s.cleared.includes(s.node)) return undefined;
    return data.nodes[s.node]?.questEvents?.find(candidate => {
        const progress = s.sideQuests?.[candidate.questId];
        const phase = progress?.phase;
        return (candidate.questId === s.quest.questId || candidate.questId === data.mvpQuest?.id
            || phase === 'ACTIVE' || phase === 'READY' || phase === 'COMPLETED')
            && !s.questEventsPlayed?.includes(candidate.id)
            && (candidate.after ?? []).every(id => s.questEventsPlayed?.includes(id))
            && (candidate.afterObjectives ?? []).every(id => (progress?.progress[id] ?? 0) > 0)
            && (candidate.requires ?? []).every(flag => s.flags.includes(flag));
    });
}

/** La rencontre affichée et le contact lisent les mêmes événements et le même état de progression. */
export function encounterAt(state: GameState, data: GameData, node: string): string | undefined {
    const primary = data.nodes[node]?.event;
    if (!state.cleared.includes(node)) {
        if (primary?.kind === 'battle') return primary.encounter;
        if (primary?.kind === 'boss') return data.boss.unit.definitionId;
    }
    const here = node === state.node ? state : { ...state, node, puzzle: null };
    const pending = nextQuestEvent(here, data)?.event;
    return pending?.kind === 'battle' ? pending.encounter : undefined;
}

function playQuestEvents(s: GameState, data: GameData, lines: string[], interact = false): void {
    for (let entry = nextQuestEvent(s, data); entry; entry = nextQuestEvent(s, data)) {
        if (!interact && entry.requiresInteraction) break;
        if (entry.event.kind === 'battle' && !canInteract(s, data, 0)) break;
        s.activeQuestEvent = entry.id;
        playNodeEvent(s, data, entry.event, entry.id, lines);
        updateLocationObjectives(s, data);
    }
}

function playNodeEvent(s: GameState, data: GameData, ev: NodeEvent, key: string, lines: string[]): void {
    const mvpQuest = data.mvpQuest?.id === s.quest.questId ? data.mvpQuest : undefined;
    const said = ev.kind === 'talk' ? talkLines(s, data, ev) : ev.lines;
    const checkpoint = ev.kind === 'rest' && s.rulesetVersion === 'v1.0' && s.node !== 'village.clinic';
    if (said && ev.kind !== 'join' && !checkpoint) lines.push(...said);
    switch (ev.kind) {
        case 'talk':
            if (ev.conditions && s.activeQuestEvent === undefined && s.cleared.includes(key)) break;
            if (s.activeQuestEvent === undefined || !ev.choices?.length) completeSceneEvent(s, key);
            break;
        case 'rest':
            if (s.activeQuestEvent === key) completeSceneEvent(s, key);
            if (!checkpoint) restore(s, data);
            break;
        case 'join':
            if (![...s.party, ...s.reserve].some(member => member.id === ev.hero)) {
                if (s.party.length >= 4 && s.reserve.length >= (data.rules.reserveCapacity ?? DEFAULT_RESERVE_CAPACITY)) {
                    lines.push(`Réserve pleine : libère une place au camp, puis reviens voir ${data.heroes[ev.hero]!.name}.`);
                    return;
                }
                const member = newMember(data, ev.hero);
                (s.party.length < 4 ? s.party : s.reserve).push(member);
            }
            lines.push(...ev.lines);
            completeSceneEvent(s, key);
            achieve(s, data, ev.step, lines);
            if (data.partyFlag.members.every(id => [...s.party, ...s.reserve].some(m => m.id === id))) { setFlag(s, data.partyFlag.flag); lines.push('Le groupe est au complet.'); }
            break;
        case 'chest':
            s.inventory[ev.item] = (s.inventory[ev.item] ?? 0) + 1;
            setFlag(s, ev.flag); completeSceneEvent(s, key); achieve(s, data, ev.step, lines);
            break;
        case 'puzzle': s.puzzle = newPuzzle(ev.puzzle, ev.layout); break;
        case 'battle': case 'boss': {
            const id = ev.kind === 'boss' ? data.boss.unit.definitionId : ev.encounter;
            const { enemies, balance } = campaignEncounter(data, id, s.rulesetVersion, s.party.length === 4, s.difficulty);
            const tutorial = mvpQuest === undefined && ev.kind === 'battle' && ev.tutorialRecruit === true;
            s.battles += 1;
            s.battle = createBattle({
                rulesetVersion: s.rulesetVersion, seed: `${s.seed}#${s.battles}`,
                units: [...s.party.map(m => heroUnit(data, m)), ...enemies], difficulty: s.difficulty,
                inventory: s.inventory, ...(balance === undefined ? {} : { balance }), tutorialRecruitDone: !tutorial
            });
            s.encountered = [...new Set([...s.encountered ?? [], ...enemies.map(enemy => enemy.definitionId)])];
            s.battleNode = s.node;
            break;
        }
    }
}

function endBattle(s: GameState, data: GameData, lines: string[]): void {
    const b = s.battle;
    const node = s.battleNode;
    if (!b || !node) return;
    const { key, event: ev } = currentDialogue(s, data);
    for (const m of s.party) { const u = b.units.find(x => x.id === m.id); if (u) { m.hp = u.hp; m.mp = u.mp; } }
    s.inventory = { ...b.inventory };
    s.battle = null; s.battleNode = null;
    if (b.outcome === 'defeat') {
        delete s.activeQuestEvent;
        const back = respawnAfterDefeat(data.world, s.visited);
        restore(s, data);
        s.node = back;
        delete s.grid;
        lines.push('Le groupe est vaincu…', `Retour à : ${data.nodes[back]?.name ?? back}.`);
        return;
    }
    if (b.outcome === 'escaped') { delete s.activeQuestEvent; lines.push('Le groupe a fui.'); return; }
    for (const m of s.party) if (m.hp <= 0) m.hp = 1;
    for (const r of b.recruited) {
        const id = ev?.kind === 'battle' ? ev.encounter : data.boss.unit.definitionId;
        const targets = [...(data.encounters[id]?.foes ?? []), ...(data.mvpEncounters?.[id]?.reinforcements ?? [])];
        const original = targets.find(foe => foe.definitionId === r.definitionId && foe.level === r.level);
        const stats = original?.stats ?? r.stats;
        const hasRoom = s.party.length < 4;
        (hasRoom ? s.party : s.reserve).push({ id: r.id, definitionId: r.definitionId, name: data.names[r.definitionId] ?? r.definitionId, level: r.level, xp: xpForLevel(r.level), hp: stats.hp, mp: stats.mp,
            creature: { ...traits(r), ...(original?.skills === undefined ? {} : { skills: [...original.skills] }), element: r.element, stats: { ...stats } } });
        if (!s.bestiary.includes(r.definitionId)) s.bestiary.push(r.definitionId);
        lines.push(`${data.names[r.definitionId] ?? r.definitionId} rejoint ${hasRoom ? 'le groupe' : 'la réserve'} !`);
    }
    lines.push('Victoire !');
    if (ev?.kind === 'boss') {
        completeSceneEvent(s, key);
        const quest = data.mvpQuest?.id === s.quest.questId ? data.mvpQuest : undefined;
        if (quest) {
            if (quest.boss.id === data.boss.unit.definitionId) achieve(s, data, quest.boss.step, lines);
        } else {
            achieve(s, data, ev.step, lines);
            achieve(s, data, ev.then, lines);
        }
        return;
    }
    const enc = ev?.kind === 'battle' ? data.encounters[ev.encounter] : undefined;
    if (enc && ev?.kind === 'battle') {
        const previouslyCleared = s.cleared.some(place => {
            const event = data.nodes[place]?.event;
            return event?.kind === 'battle' && event.encounter === ev.encounter;
        });
        const claimed = previouslyCleared && !s.rewardedEncounters.includes(ev.encounter)
            ? [...s.rewardedEncounters, ev.encounter] : s.rewardedEncounters;
        const reward = awardEncounter({ gold: s.gold, items: s.inventory }, claimed, ev.encounter, enc, data.shopItems ?? {});
        if (reward.ok) {
            s.gold = reward.value.inventory.gold;
            s.inventory = reward.value.inventory.items;
            s.rewardedEncounters = reward.value.claimed;
            if (reward.events.length > 0) {
                for (const m of s.party) {
                    if (m.creature) m.affinity = Math.min(100, (m.affinity ?? 0) + 5);
                }
                lines.push(`${enc.xp} XP, ${enc.gold} pièces.`);
                for (const itemId of Object.keys(enc.loot ?? {})) lines.push(`Objet obtenu : ${data.names[itemId] ?? itemId}.`);
                const lesson = enc.lesson;
                const learner = s.party.find(member => member.id === lesson?.hero);
                if (lesson && learner && !memberSkills(data, learner).includes(lesson.skill)) {
                    learner.learned = [...learner.learned ?? [], lesson.skill];
                    lines.push(lesson.line);
                }
            }
            grantXp(s, reward.value.xp, lines);
        } else {
            lines.push(reward.error.message);
            return;
        }
    }
    const needsRecruit = data.mvpQuest?.id !== s.quest.questId && ev?.kind === 'battle' && ev.tutorialRecruit === true;
    if (needsRecruit && !b.recruited.some(unit => unit.definitionId === 'mossling')) { lines.push('Le Moussin s\'est enfui : reviens l\'apaiser.'); return; }
    if (needsRecruit) achieve(s, data, 'recruit_mossling', lines);
    completeSceneEvent(s, key);
}

function replayTiles(map: TileMap, from: TilePoint, to: TilePoint): boolean {
    const route = solveMap(map, from, to);
    if (route.status !== 'solved') return false;
    const end = route.moves.reduce<TilePosition>((position, at) => moveOnMap(map, position, at), { at: from, opened: [] });
    return end.at.x === to.x && end.at.y === to.y;
}

function canTraverseMaps(state: GameState, data: GameData, destination: string): boolean {
    const from = gridPosition(state, data);
    const to = data.mapLocations?.[destination];
    // Les graphes personnalisés peuvent fonctionner sans grille.
    if (!from || !to) return true;
    const map = data.maps?.[from.mapId];
    const target = data.maps?.[to.mapId];
    if (!map || !target) return false;
    if (map.id === target.id) return replayTiles(map, from.at, to.at);
    return map.exits.some(exit => exit.targetMapId === target.id && exit.targetSpawn === 'main'
        && canUseMapExit(exit, state.flags) && replayTiles(map, from.at, exit.at))
        && replayTiles(target, target.arrival ?? target.spawn, to.at);
}

function gridAction(input: GameState, data: GameData, action: GridAction): StepResult {
    const blocked = { state: input, lines: ['Passage fermé.'], events: [] };
    const position = gridPosition(input, data);
    if (!position || input.battle) return blocked;
    if (action.type === 'use_exit') {
        const passage = gridExits(input, data).find(passage => passage.id === action.id && passage.open);
        const target = passage && data.maps?.[passage.targetMapId];
        if (!passage || !target) return blocked;
        const at = target.arrival ?? target.spawn;
        const state = { ...input, grid: { mapId: target.id, at: { ...at } } };
        const arrival = gridNode(data, target.id, at);
        if (arrival) return enter(state, data, arrival, []);
        // Une arrivée sans repère garde le nom du lieu relié par le passage.
        const regionStart = data.mapLocations?.[data.world.start]?.mapId === target.id ? data.world.start : passage.to;
        return { state: structuredClone({ ...state, node: regionStart, puzzle: null }), lines: [], events: [] };
    }
    const map = data.maps?.[position.mapId];
    if (!map) return blocked;
    const current = { at: position.at, opened: [] };
    const moved = moveOnMap(map, current, action.to);
    if (moved === current) return blocked;
    const node = gridNode(data, map.id, moved.at);
    if (node && !canEnter(data.world, node, input.flags)) return blocked;
    const state = { ...input, grid: { mapId: map.id, at: moved.at } };
    if (node) {
        const contact = encounterAt(input, data, node);
        const result = enter(state, data, node, []);
        const pending = nextQuestEvent(result.state, data);
        if (pending?.event.kind === 'battle' && pending.event.encounter === contact) {
            result.state.activeQuestEvent = pending.id;
            playNodeEvent(result.state, data, pending.event, pending.id, result.lines);
        }
        return result;
    }
    // Le dernier repère sert encore aux anciens menus. Aucun objectif ne se déclenche ici.
    return { state: structuredClone({ ...state, puzzle: null }), lines: [], events: [] };
}

export function canManageCamp(state: GameState, data: GameData): boolean {
    return state.node === data.presentation?.camp && canInteract(state, data);
}

export function canInteract(state: GameState, data: GameData, range = 1): boolean {
    if (state.battle) return false;
    if (!state.grid) return true;
    const anchor = data.mapLocations?.[state.node];
    if (!anchor || state.grid.mapId !== anchor.mapId) return false;
    const at = state.puzzle?.kind === 'blocks' && solved(state.puzzle)
        ? blockTile(anchor.at, ...state.puzzle.player) : anchor.at;
    return Math.abs(at.x - state.grid.at.x) + Math.abs(at.y - state.grid.at.y) <= range;
}

export function canTrade(s: GameState, data: GameData): boolean {
    return s.node === data.presentation?.clinic && canInteract(s, data);
}

function trade(s: GameState, data: GameData, action: Extract<GameAction, { type: 'buy' | 'sell' }>): StepResult {
    const item = data.shopItems?.[action.itemId];
    if (!canTrade(s, data) || item?.kind !== 'consumable') return { state: s, lines: [], events: [] };
    const purse = { gold: s.gold, items: s.inventory };
    const result = action.type === 'buy' ? buy(purse, item, 1) : sell(purse, { ...item, kind: item.kind }, 1);
    if (!result.ok) {
        const refus = result.reason === 'no_gold' ? 'Solde insuffisant.' : result.reason === 'stack_full' ? 'Pile pleine.' : 'Vente impossible.';
        return { state: s, lines: [refus], events: [] };
    }
    const nom = data.names[item.id] ?? item.id;
    return { state: { ...s, gold: result.inv.gold, inventory: result.inv.items },
        lines: [`${nom} · ${action.type === 'buy' ? '−' : '+'}${item.price} ${data.presentation?.currency ?? 'or'}`], events: [] };
}

function evolveAtCamp(s: GameState, data: GameData, memberId: string, targetId: string): StepResult {
    const m = [...s.party, ...s.reserve].find(member => member.id === memberId);
    const target = data.species?.[targetId];
    if (!canManageCamp(s, data) || !m?.creature || !target || !data.species || !Object.hasOwn(data.species, targetId)) {
        return { state: s, lines: [], events: [] };
    }
    const result = evolveCreature({
        actor: { instanceId: m.id, definitionId: m.definitionId, level: m.level, team: 'player',
            stats: maxStats(data, m), currentHp: m.hp, currentMp: m.mp, statuses: [] },
        flags: s.flags, inventory: s.inventory, history: m.history ?? [], affinity: m.affinity ?? 0
    }, targetId, data.species);
    if (!result.ok) return { state: s, lines: [result.error.message], events: [] };
    const { actor, history, inventory } = result.value;
    const state = structuredClone(s);
    const membre = [...state.party, ...state.reserve].find(entry => entry.id === memberId)!;
    membre.definitionId = targetId;
    membre.name = data.names[targetId] ?? targetId;
    membre.hp = actor.currentHp;
    membre.mp = actor.currentMp;
    membre.history = history;
    membre.creature = { ...traits(target), stats: actor.stats, element: target.element,
        ...(target.skills ? { skills: [...target.skills] } : {}) };
    state.inventory = inventory;
    if (!state.bestiary.includes(targetId)) state.bestiary.push(targetId);
    return { state, lines: [`${m.name} évolue en ${membre.name} !`], events: [] };
}

function changeEquipment(input: GameState, data: GameData, action: Extract<GameAction, { type: 'equip' | 'unequip' }>): StepResult {
    const unchanged = { state: input, lines: [], events: [] };
    const index = input.party.findIndex(member => member.id === action.memberId);
    const member = input.party[index];
    if (input.battle || !member) return unchanged;
    const inventory = { gold: input.gold, items: input.inventory };
    let equipment = { ...member.equipment };
    const items = data.shopItems ?? {};
    let nextInventory;
    if (action.type === 'equip') {
        const definition = data.equipment?.[action.itemId];
        if (!definition || equipment[definition.slot] === action.itemId || !Object.hasOwn(items, action.itemId)) return unchanged;
        const result = equip({ inventory, slots: equipment }, definition.slot, action.itemId,
            { ...items, [action.itemId]: { ...items[action.itemId]!, slot: definition.slot } });
        if (!result.ok) return unchanged;
        equipment = result.value.slots;
        nextInventory = result.value.inventory;
    } else {
        const itemId = equipment[action.slot];
        if (itemId === undefined) return unchanged;
        const result = changeInventory(inventory, [{ itemId, quantity: 1 }], items);
        if (!result.ok) return unchanged;
        equipment = Object.fromEntries(Object.entries(equipment).filter(([slot]) => slot !== action.slot));
        nextInventory = result.value;
    }
    const party = input.party.map((entry, position) => position === index ? { ...entry, equipment } : entry);
    return { state: { ...input, inventory: nextInventory.items, party }, lines: [], events: [] };
}

/** Le combat facultatif laisse libre le passage vers le village. */
export function retryMossling(s: GameState, data: GameData): boolean {
    const event = data.nodes[s.node]?.event;
    return event?.kind === 'battle' && event.tutorialRecruit === true && s.cleared.includes(s.node)
        && s.sideQuests?.quest_moussin?.phase === 'ACTIVE' && !s.bestiary.includes('mossling')
        && !nextQuestEvent(s, data) && canInteract(s, data, 0);
}

function playAction(input: GameState, data: GameData, a: Exclude<GameAction, { type: 'equip' | 'unequip' | 'buy' | 'sell' | 'evolve' }>): StepResult {
    if (a.type === 'interact') {
        if (!canInteract(input, data)) return { state: input, lines: [], events: [] };
        const state = structuredClone(input);
        const lines: string[] = [];
        const event = data.nodes[state.node]?.event;
        if (event && retryMossling(state, data)) {
            playNodeEvent(state, data, event, state.node, lines);
            for (const u of state.battle?.units ?? []) if (u.definitionId !== 'mossling') u.recruitable = false;
            return { state, lines, events: [] };
        }
        playQuestEvents(state, data, lines, true);
        return { state: lines.length || state.activeQuestEvent !== input.activeQuestEvent
            || state.questEventsPlayed?.length !== input.questEventsPlayed?.length ? state : input, lines, events: [] };
    }
    if (a.type === 'rest') {
        const event = data.nodes[input.node]?.event;
        if (!canInteract(input, data) || event?.kind !== 'rest') return { state: input, lines: [], events: [] };
        const state = structuredClone(input);
        restore(state, data);
        return { state, lines: [...event.lines], events: [] };
    }
    if (a.type === 'walk' || a.type === 'use_exit') return gridAction(input, data, a);
    if (a.type === 'choose_dialogue') {
        const { key, event: dialogue } = currentDialogue(input, data);
        const choice = dialogue?.kind === 'talk' ? dialogue.choices?.find(entry => entry.id === a.choiceId) : undefined;
        if (!canInteract(input, data) || !choice || Object.hasOwn(input.dialogueChoices, key)
            || (choice.requires ?? []).some(flag => !input.flags.includes(flag))) {
            return { state: input, lines: ['Choix indisponible.'], events: [] };
        }
        const state = structuredClone(input);
        const lines = [...(choice.lines ?? [])];
        state.dialogueChoices[key] = choice.id;
        if (state.activeQuestEvent === key) completeSceneEvent(state, key);
        setFlag(state, choice.flag);
        if (choice.step !== undefined) achieve(state, data, choice.step, lines);
        return { state, lines, events: [{ type: 'dialogue_choice', targetId: choice.id }] };
    }
    if (a.type === 'release') {
        const member = input.reserve.find(m => m.id === a.reserveId);
        if (!canManageCamp(input, data) || !member?.creature || data.heroes[member.id]) {
            return { state: input, lines: [], events: [] };
        }
        const objets = Object.values(member.equipment ?? {});
        const retour = changeInventory({ gold: input.gold, items: input.inventory },
            objets.map(itemId => ({ itemId, quantity: 1 })), data.shopItems ?? {});
        if (!retour.ok) return { state: input, lines: ['Libération annulée : le sac ne peut pas recevoir l’équipement.'], events: [] };
        const state = structuredClone(input);
        state.inventory = retour.value.items;
        state.reserve = state.reserve.filter(m => m.id !== member.id);
        const lines = [`${member.name} retrouve sa liberté.`, ...objets.map(id => `${data.names[id] ?? id} rejoint le sac.`)];
        return { state, lines, events: [] };
    }
    if (a.type === 'swap') {
        const active = input.party.findIndex(member => member.id === a.activeId);
        const reserve = input.reserve.findIndex(member => member.id === a.reserveId);
        if (!canManageCamp(input, data) || a.activeId === (data.presentation?.leader ?? 'pestouille') || active < 0 || reserve < 0) {
            return { state: input, lines: ['Échange indisponible.'], events: [] };
        }
        const state = structuredClone(input);
        [state.party[active], state.reserve[reserve]] = [state.reserve[reserve]!, state.party[active]!];
        return { state, lines: [], events: [{ type: 'party_swap', actorId: a.activeId, targetId: a.reserveId }] };
    }
    if (a.type === 'move') {
        if (input.battle) return { state: input, lines: ['Impossible : un combat est en cours.'], events: [] };
        if (!transitionWorld(input, data.world, a.to).ok) return { state: input, lines: ['Passage fermé.'], events: [] };
        if (!canTraverseMaps(input, data, a.to)) return { state: input, lines: ['Passage fermé.'], events: [] };
        const result = enter(input, data, a.to, []);
        delete result.state.grid;
        return result;
    }
    if (a.type === 'battle') {
        if (!input.battle) return { state: input, lines: [], events: [] };
        const s = structuredClone(input);
        const b = s.battle as Battle;
        const boss = b.units.find(u => u.boss);
        const bossDef = boss ? data.boss.def : undefined;
        // Les parties sauvegardées en plein combat peuvent précéder la liste de compétences du boss.
        if (boss && bossDef && boss.skills === undefined && boss.definitionId === data.boss.unit.definitionId) {
            boss.skills = [...new Set(Object.values(bossDef.phases).flat())];
        }
        const rules = battleRules(s, data, b);
        const players = a.commands.filter(c => c.type !== 'telegraph' && b.units.find(u => u.id === c.actorId)?.team === 'player');
        const r = resolveRound(b, [...players, ...enemyCommands(b, rules, bossDef)], rules);
        s.battle = r.battle;
        const lines = r.events.flatMap(event => event.type === 'boss_phase' ? data.bossPhaseLines?.[event.reason ?? ''] ?? [] : []);
        if (r.battle.outcome !== 'ongoing') endBattle(s, data, lines);
        return { state: s, lines, events: r.events };
    }
    if (a.type === 'choose_starting_job') {
        const event = data.nodes[input.node]?.event;
        const jobs = data.startingJobs?.[a.heroId];
        if (input.battle || event?.kind !== 'join' || event.hero !== a.heroId
            || !jobs || !Object.hasOwn(jobs, a.job)) return { state: input, lines: [], events: [] };
        const state = structuredClone(input);
        const member = [...state.party, ...state.reserve].find(m => m.id === a.heroId);
        if (!member || member.job !== undefined) return { state: input, lines: [], events: [] };
        member.job = a.job;
        const stats = maxStats(data, member);
        member.hp = Math.min(member.hp, stats.hp);
        member.mp = Math.min(member.mp, stats.mp);
        return { state, lines: [...(event.jobLines?.[a.job] ?? [])], events: [] };
    }
    if (a.type === 'collect_quest_item') return collectQuestItem(input, data, a.itemId);
    if (a.type === 'claim_quest') return claimSideQuest(input, data, a.questId);
    if (!input.puzzle) return { state: input, lines: [], events: [] };
    const s = structuredClone(input);
    const p = s.puzzle as PuzzleState;
    const { key, event: ev } = currentDialogue(s, data);
    if (a.type === 'reset_puzzle') s.puzzle = newPuzzle(p.kind, ev?.kind === 'puzzle' ? ev.layout : undefined);
    else if (a.type === 'push' && p.kind === 'blocks') s.puzzle = pushMove(p, a.dir);
    else if (a.type === 'press' && p.kind === 'switches') s.puzzle = press(p, a.index);
    const anchor = data.mapLocations?.[s.node];
    if (s.grid && anchor && s.puzzle?.kind === 'blocks') {
        s.grid.at = blockTile(anchor.at, ...s.puzzle.player);
    }
    const lines: string[] = [];
    if (s.puzzle && solved(s.puzzle) && ev?.kind === 'puzzle' && !s.cleared.includes(key)) {
        if (s.activeQuestEvent === key) s.puzzle = null;
        setFlag(s, ev.flag); completeSceneEvent(s, key); achieve(s, data, ev.step, lines);
        lines.push('Énigme résolue : un passage s\'ouvre.');
    }
    return { state: s, lines, events: [] };
}

function collectQuestItem(input: GameState, data: GameData, itemId?: string): StepResult {
    const collections = questItemCollections(input, data);
    const target = itemId ?? collections.keys().next().value;
    const ledger = target === undefined ? undefined : collections.get(target);
    if (!ledger || target === undefined) return { state: input, lines: [], events: [] };
    const inventory = changeInventory({ gold: input.gold, items: input.inventory },
        [{ itemId: target, quantity: 1 }], data.shopItems ?? {});
    if (!inventory.ok) return { state: input, lines: [inventory.error.message], events: [] };
    const state = structuredClone(input);
    state.sideQuests = structuredClone(ledger);
    state.inventory = inventory.value.items;
    return { state, lines: [`Objet obtenu : ${data.names[target] ?? target}.`], events: [] };
}

function updateLocationObjectives(state: GameState, data: GameData): void {
    const ledger = observeLocation(state, data, 'visit');
    if (ledger !== undefined) state.sideQuests = ledger;
}

function claimSideQuest(input: GameState, data: GameData, id: string): StepResult {
    const plan = data.sideQuests?.find(entry => entry.id === id);
    const progress = input.sideQuests?.[id];
    if (input.battle || !plan || progress?.phase !== 'READY') return { state: input, lines: [], events: [] };
    const claim = advanceQuest(progress, plan, { type: 'claim', eventId: `${id}:claim` });
    if (!claim.ok) return { state: input, lines: [], events: [] };
    const { xp, gold } = plan.rewards;
    const reward = awardEncounter({ gold: input.gold, items: input.inventory }, [], id,
        { xp, gold: gold ?? 0, loot: questLoot(plan.rewards) }, data.shopItems ?? {});
    if (!reward.ok) return { state: input, lines: [reward.error.message], events: [] };
    const state = structuredClone(input);
    state.sideQuests = { ...state.sideQuests, [id]: claim.value };
    state.gold = reward.value.inventory.gold;
    state.inventory = reward.value.inventory.items;
    const lines = [`Quête « ${id} » accomplie : ${xp} XP.`];
    grantXp(state, xp, lines);
    return { state, lines, events: [] };
}

export function step(input: GameState, data: GameData, action: GameAction): StepResult {
    if (action.type === 'buy' || action.type === 'sell') return trade(input, data, action);
    if (action.type === 'evolve') return evolveAtCamp(input, data, action.memberId, action.targetId);
    if (action.type === 'equip' || action.type === 'unequip') return changeEquipment(input, data, action);
    const result = playAction(input, data, action);
    const position = gridPosition(result.state, data);
    const location = data.mapLocations?.[result.state.node];
    const atLocation = !result.state.grid || action.type === 'push' || action.type === 'choose_dialogue'
        || (action.type === 'battle' && input.node === result.state.node && canInteract(result.state, data)) || (position && location?.mapId === position.mapId && samePoint(location.at, position.at));
    if (result.state !== input && atLocation && (action.type === 'move' || action.type === 'walk' || action.type === 'use_exit'
        || !result.state.battle) && action.type !== 'collect_quest_item') {
        updateLocationObjectives(result.state, data);
        if (data.flameReturn && result.state.sideQuests?.['quest_retour']?.phase === 'READY'
            && input.sideQuests?.['quest_retour']?.phase !== 'READY') {
            result.lines.push(...data.flameReturn);
        }
        if (action.type !== 'battle') {
            playQuestEvents(result.state, data, result.lines);
        }
    }
    return result;
}
