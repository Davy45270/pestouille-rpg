// Les enveloppes existantes gardent leur empreinte. La migration intervient après vérification.
import { difficultyProfiles, MAX_LEVEL, statsAt } from '@pestouille/characters';
import { createBattle } from '@pestouille/combat';
import { DEFAULT_RESERVE_CAPACITY, failure, isRuleset } from '@pestouille/core';
import type { Actor, Element, Failure, GameSave, Result, Stats } from '@pestouille/core';
import { battleRules, campaignEncounter, currentDialogue, maxStats, SAVE_VERSION, type GameData, type GameState } from './game.ts';
import { canonical, stateHash } from '@pestouille/core';
import { sha256 } from '@pestouille/core';

const checksum = (value: unknown): string => sha256(canonical(value));

export const CONTENT_VERSION = 'mvp.1';

interface SaveMetadata {
    schemaVersion: 1;
    rulesetVersion: GameState['rulesetVersion'];
    contentVersion: string;
}

export interface SaveEnvelope extends SaveMetadata {
    format: 'pestouille-rpg';
    version: number;
    hash: string;
    state: GameState;
}
export class SaveError extends Error {}

export function serialize(state: GameState): string {
    const payload = {
        schemaVersion: 1, rulesetVersion: state.rulesetVersion, contentVersion: CONTENT_VERSION, state
    } as const;
    const env: SaveEnvelope = { format: 'pestouille-rpg', version: SAVE_VERSION, ...payload, hash: checksum(payload) };
    return JSON.stringify(env);
}

export function deserialize(text: string, data?: GameData): GameState {
    let env: Partial<SaveEnvelope> | null;
    try { env = JSON.parse(text) as Partial<SaveEnvelope> | null; } catch { throw new SaveError('sauvegarde illisible : JSON invalide'); }
    if (env?.format !== 'pestouille-rpg') throw new SaveError('ce fichier n\'est pas une sauvegarde de Pestouille RPG');
    if (typeof env.version !== 'number') throw new SaveError('sauvegarde sans version');
    if (env.version > SAVE_VERSION) throw new SaveError(`sauvegarde de version ${env.version}, plus récente que le jeu (version ${SAVE_VERSION}) : mets le jeu à jour`);
    if (env.version !== 1 && env.version !== 2 && env.version !== SAVE_VERSION) throw new SaveError(`sauvegarde de version ${env.version} : aucune migration connue`);
    if (!env.state) throw new SaveError('sauvegarde sans état');
    const { schemaVersion, rulesetVersion, contentVersion, state: saved } = env;
    if (env.version === SAVE_VERSION && (schemaVersion !== 1 || rulesetVersion !== saved.rulesetVersion || contentVersion !== CONTENT_VERSION)) {
        throw new SaveError('sauvegarde de contenu ou de règles incompatible');
    }
    const expected = env.version === SAVE_VERSION ? checksum({ schemaVersion, rulesetVersion, contentVersion, state: saved }) : stateHash(saved);
    if (env.hash !== expected) throw new SaveError('sauvegarde altérée : empreinte différente');
    const state = env.state;
    if (!object(state) || !array(state.reserve, object) || (state.battle !== null && !object(state.battle))) {
        throw new SaveError('structure de sauvegarde invalide');
    }
    if (env.version === 1) {
        state.rulesetVersion = 'slice-1.1';
        state.difficulty = 'story';
        state.bestiary = [...new Set(state.reserve.map(member => member.definitionId))];
        // La sauvegarde d'origine ne stockait pas les identifiants d'encounter, seulement les lieux terminés.
        state.rewardedEncounters = [];
        state.dialogueChoices = {};
        if (state.battle) {
            state.battle.rulesetVersion = state.rulesetVersion;
            state.battle.seed = `${state.seed}#${state.battles}`;
        }
    }
    if (!isRuleset(state.rulesetVersion) || (state.battle && state.battle.rulesetVersion !== state.rulesetVersion)) {
        throw new SaveError('version des règles inconnue ou incohérente');
    }
    const legacy = env.version < SAVE_VERSION;
    if (!validGame(state, data, legacy)) throw new SaveError('état de partie invalide');
    // Les anciennes instances conservaient les maxima de leur recrutement, même en combat.
    if (legacy && data) for (const member of [...state.party, ...state.reserve]) {
        if (!member.creature) continue;
        const stats = maxStats(data, member);
        member.hp = Math.min(member.hp, stats.hp);
        member.mp = Math.min(member.mp, stats.mp);
        const unit = state.battle?.units.find(u => u.team === 'player' && u.id === member.id);
        if (unit) {
            unit.stats = stats;
            unit.hp = Math.min(unit.hp, stats.hp);
            unit.mp = Math.min(unit.mp, stats.mp);
        }
    }
    return state;
}

type RecordValue = Record<string, unknown>;
const object = (value: unknown): value is RecordValue => typeof value === 'object' && value !== null && !Array.isArray(value);
const keys = (value: RecordValue, required: readonly string[], optional: string[] = []): boolean =>
    required.every(key => Object.hasOwn(value, key)) && Object.keys(value).every(key => required.includes(key) || optional.includes(key));
const integer = (value: unknown): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && !Object.is(value, -0);
const count = (value: unknown): value is number => integer(value) && value >= 0;
const string = (value: unknown): value is string => typeof value === 'string';
const array = (value: unknown, entry: (value: unknown) => boolean): boolean => Array.isArray(value) && Array.from(value).every(entry);
const statKeys = ['hp', 'mp', 'attack', 'defense', 'magic', 'resistance', 'speed', 'luck'] as const;
const elements: Record<Element, true> = {
    neutral: true, fire: true, water: true, earth: true, wind: true, ice: true, light: true, shadow: true
};
const validElement = (v: unknown): boolean => string(v) && Object.hasOwn(elements, v);
const jobIds = ['warrior', 'guardian', 'mage', 'healer', 'scout', 'alchemist', 'bard', 'druid'];

const validLevel = (value: unknown): boolean => count(value) && value > 0 && value <= MAX_LEVEL;
const unique = (ids: string[]): boolean => new Set(ids).size === ids.length;

const MAX_ACTIVE = 4;
type Identity = { id: string; definitionId: string };

function validGroup(party: Identity[], reserve: Identity[], capacity = DEFAULT_RESERVE_CAPACITY): boolean {
    const all = [...party, ...reserve];
    return party.length <= MAX_ACTIVE && reserve.length <= capacity
        && party.some(m => m.id === 'pestouille' && m.definitionId === 'pestouille')
        && unique(all.map(m => m.id));
}

const identity = (a: Actor): Identity => ({ id: a.instanceId, definitionId: a.definitionId });
const actors = (value: unknown): value is Actor[] => array(value, actor);

function actor(value: unknown): boolean {
    if (!object(value) || !keys(value, ['instanceId', 'definitionId', 'team', 'level', 'stats', 'currentHp', 'currentMp', 'statuses'], ['jobId'])) return false;
    const { instanceId, definitionId, team, level, jobId, stats, currentHp, currentMp, statuses } = value;
    return id(instanceId) && id(definitionId) && team === 'player'
        && validLevel(level) && (!Object.hasOwn(value, 'jobId') || (string(jobId) && jobIds.includes(jobId)))
        && object(stats) && keys(stats, statKeys) && Object.values(stats).every(count)
        && count(currentHp) && count(stats.hp) && currentHp <= stats.hp && count(currentMp) && count(stats.mp) && currentMp <= stats.mp
        && array(statuses, status => object(status) && keys(status, ['id', 'turns']) && string(status.id) && count(status.turns));
}

function snapshotError(value: unknown): Failure | undefined {
    if (!object(value)) return failure('invalid_save', 'État de sauvegarde manquant');
    if (typeof value.schemaVersion === 'number' && value.schemaVersion > 1) {
        return failure('future_version', `Sauvegarde de version ${value.schemaVersion}, plus récente que le jeu (version 1) : mets le jeu à jour`);
    }
    if (value.schemaVersion !== 1 || !string(value.rulesetVersion) || !isRuleset(value.rulesetVersion)) {
        return failure('invalid_version', 'Version de sauvegarde ou des règles inconnue');
    }
    const { contentVersion, seed, rngState, world, party, reserve, inventory, quests, playtimeTicks } = value;
    const rngWords = string(rngState) ? rngState.split(',') : [];
    const valid = keys(value, ['schemaVersion', 'rulesetVersion', 'contentVersion', 'seed', 'rngState', 'world', 'party', 'reserve', 'inventory', 'quests', 'playtimeTicks'])
        && string(contentVersion) && contentVersion.length > 0 && string(seed)
        && rngWords.length === 4 && rngWords.every(word => /^(0|[1-9][0-9]{0,9})$/.test(word) && Number(word) <= 0xffffffff)
        && rngWords.some(word => word !== '0')
        && object(world) && keys(world, ['mapId', 'x', 'y', 'flags']) && string(world.mapId)
        && integer(world.x) && integer(world.y) && array(world.flags, string)
        && actors(party) && actors(reserve) && validGroup(party.map(identity), reserve.map(identity))
        && array(inventory, item => object(item) && keys(item, ['itemId', 'quantity']) && string(item.itemId) && count(item.quantity))
        && array(quests, quest => object(quest) && keys(quest, ['questId', 'state', 'progress']) && string(quest.questId)
            && string(quest.state) && object(quest.progress) && Object.values(quest.progress).every(count))
        && count(playtimeTicks);
    return valid ? undefined : failure('invalid_save', 'État de sauvegarde incompatible avec le contrat');
}

export function saveSnapshot(state: GameSave): Result<string> | Failure {
    const error = snapshotError(state);
    if (error) return error;
    return { ok: true, value: JSON.stringify({ envelopeVersion: 2, hash: checksum(state), state }), events: [] };
}

export function loadSnapshot(text: string): Result<GameSave> | Failure {
    try {
        const envelope: unknown = JSON.parse(text);
        if (!object(envelope)) return failure('invalid_save', 'Sauvegarde illisible');
        const { envelopeVersion, hash, state } = envelope;
        if (Object.hasOwn(envelope, 'envelopeVersion') && envelopeVersion !== 2) {
            return typeof envelopeVersion === 'number' && envelopeVersion > 2
                ? failure('future_version', `Enveloppe de sauvegarde ${envelopeVersion}, plus récente que le jeu (version 2) : mets le jeu à jour`)
                : failure('invalid_version', 'Version de l’enveloppe de sauvegarde inconnue');
        }
        const fields = envelopeVersion === 2 ? ['envelopeVersion', 'hash', 'state'] : ['hash', 'state'];
        if (!keys(envelope, fields)) return failure('invalid_save', 'Champs de l’enveloppe de sauvegarde invalides');
        const error = snapshotError(state);
        if (error) return error;
        // Les instantanés du lot précédent, sans version d’enveloppe, utilisaient FNV.
        if (hash !== (envelopeVersion === 2 ? checksum(state) : stateHash(state))) {
            return failure('invalid_checksum', 'Empreinte de sauvegarde différente');
        }
        return { ok: true, value: state as GameSave, events: [] };
    } catch {
        return failure('invalid_save', 'Sauvegarde illisible');
    }
}

const size = (v: readonly unknown[], n: number): boolean => v.length === n;
const strings = (v: unknown): boolean => array(v, string);
const counts = (v: unknown): boolean => object(v) && Object.values(v).every(count);
const id = (v: unknown): boolean => string(v) && v.length > 0;
const stats = (v: unknown): boolean => object(v) && statKeys.every(key => count(v[key])) && v.hp !== 0;

function validMember(m: unknown): boolean {
    return object(m) && id(m.id) && id(m.definitionId) && string(m.name)
        && validLevel(m.level) && count(m.xp) && count(m.hp) && count(m.mp)
        && (m.affinity === undefined || count(m.affinity) && m.affinity <= 100)
        && (m.history === undefined || array(m.history, e => object(e) && id(e.from) && id(e.to)
            && validLevel(e.level)))
        && (m.learned === undefined || strings(m.learned))
        && (m.equipment === undefined || object(m.equipment) && Object.values(m.equipment).every(string))
        && (m.creature === undefined || object(m.creature) && validElement(m.creature.element) && stats(m.creature.stats)
            && (m.creature.skills === undefined || strings(m.creature.skills)));
}

function validBattle(s: GameState, capacity: number): boolean {
    const b = s.battle;
    if (b === null) return s.battleNode === null;
    const unit = (u: unknown): boolean => object(u) && id(u.id) && id(u.definitionId) && validLevel(u.level)
        && validElement(u.element) && (u.team === 'player' || u.team === 'enemy') && count(u.hp) && count(u.mp) && stats(u.stats)
        && object(u.stats) && count(u.stats.hp) && u.hp <= u.stats.hp && count(u.stats.mp) && u.mp <= u.stats.mp
        && (u.skills === undefined || strings(u.skills))
        && (u.statuses === undefined || array(u.statuses, status => object(status) && id(status.id) && count(status.turns)));
    return s.battleNode === s.node && b.outcome === 'ongoing' && string(b.seed) && count(b.round)
        && (b.bossPhase === null || ['A', 'B', 'C'].includes(b.bossPhase))
        && count(b.recruitCount) && count(b.summonCount) && typeof b.tutorialRecruitDone === 'boolean'
        && Array.isArray(b.rng) && size(b.rng, 4) && b.rng.every(n => count(n) && n <= 0xffffffff) && b.rng.some(Boolean)
        && counts(b.inventory) && strings(b.defending) && array(b.recruited, unit) && array(b.units, unit)
        && s.party.length + s.reserve.length + b.recruited.length <= capacity + MAX_ACTIVE
        && b.recruited.every(r => r.team === 'player')
        && b.recruited.every(r => r.hp > 0 && Object.is(r.recruitable, true) && Object.is(r.boss, false))
        && unique(b.units.map(u => u.id))
        // Seule la représentation en combat d’un actif reprend son identifiant.
        && b.units.filter(u => u.team === 'player').length === s.party.length
        && b.units.every(u => u.team !== 'player' || s.party.some(m => m.id === u.id && m.definitionId === u.definitionId && m.level === u.level))
        && unique([...s.party, ...s.reserve, ...b.recruited, ...b.units.filter(u => u.team === 'enemy')].map(m => m.id))
        && b.units.some(u => u.team === 'enemy' && u.hp > 0)
        && b.units.some(u => u.team === 'player' && u.hp > 0)
        && (b.telegraph === null || object(b.telegraph) && id(b.telegraph.actorId) && id(b.telegraph.skillId));
}

function validPuzzle(p: GameState['puzzle']): boolean {
    if (p === null) return true;
    if (!object(p)) return false;
    const bool = (v: unknown) => typeof v === 'boolean';
    if (p.kind === 'switches') return count(p.presses) && array(p.on, bool) && p.on.length > 0
        && (p.target === undefined || array(p.target, bool) && p.target.length === p.on.length);
    return Object.is(p.kind, 'blocks') && count(p.moves) && strings(p.map)
        && [p.player, p.block, p.plate].every(at => Array.isArray(at) && size(at, 2)
            && at.every(count) && p.map[at[1]]?.[at[0]] === '.');
}

function validCatalog(s: GameState, data: GameData, legacy: boolean): boolean {
    if (!Object.hasOwn(data.nodes, s.node)
        || (s.quest.questId !== data.quest.id && s.quest.questId !== data.mvpQuest?.id)) return false;
    for (const m of [...s.party, ...s.reserve]) {
        if (Object.hasOwn(data.heroes, m.id)) {
            if (m.definitionId !== m.id || m.creature !== undefined) return false;
        } else if (!m.creature || !Object.hasOwn(data.species ?? {}, m.definitionId)
            || m.creature.element !== data.species?.[m.definitionId]?.element) return false;
        const stats = maxStats(data, m);
        const previous = legacy ? m.creature?.stats : undefined;
        const hp = Math.max(stats.hp, previous?.hp ?? 0);
        const mp = Math.max(stats.mp, previous?.mp ?? 0);
        if (m.hp > hp || m.mp > mp) return false;
        const unit = s.battle?.units.find(u => u.id === m.id);
        if (unit && (unit.hp > hp || unit.mp > mp || unit.element !== (m.creature ?? data.heroes[m.id])?.element)) return false;
    }

    const b = s.battle;
    if (!b?.recruited.length) return true;
    const { event } = currentDialogue(s, data);
    if (event?.kind !== 'battle' && event?.kind !== 'boss') return false;
    const { requiredRecruit, recruitment } = battleRules(s, data, b);
    if (recruitment && (!recruitment.allowed || !s.party.some(m =>
        (data.heroes[m.id]?.recruitmentMastery ?? 0) >= recruitment.minMastery))) return false;
    const encounter = event.kind === 'battle' ? event.encounter : data.boss.unit.definitionId;
    // La capture conserve les bonus de combat. À la victoire, le groupe reçoit les
    // statistiques de base de la rencontre, sans variation ni bonus de difficulté.
    const { enemies, balance } = campaignEncounter(data, encounter, s.rulesetVersion, s.party.length === MAX_ACTIVE, s.difficulty);
    const targets = createBattle({ seed: b.seed, units: enemies, difficulty: s.difficulty, ...(balance && { balance }) })
        .units.map((unit, i) => ({ unit, original: enemies[i]!.stats }));
    const sameStats = (a: Stats, b: Stats) => statKeys.every(key => a[key] === b[key]);
    return b.recruited.every(r => {
        if (requiredRecruit?.exclusive && r.definitionId !== requiredRecruit.species) return false;
        if (Object.hasOwn(data.heroes, r.id) || !Object.hasOwn(data.species ?? {}, r.definitionId)) return false;
        const species = data.species?.[r.definitionId];
        if (!species?.recruitable || species.element !== r.element) return false;
        const index = targets.findIndex(({ unit: u }) => u.recruitable && !u.boss && u.definitionId === r.definitionId
            && u.level === r.level && u.element === r.element && sameStats(u.stats, r.stats));
        if (index < 0) return false;
        const [target] = targets.splice(index, 1);
        return sameStats(target!.original, statsAt(species.baseStats, species.growth, r.level));
    });
}

function validGame(s: GameState, data: GameData | undefined, legacy: boolean): boolean {
    const capacity = data?.rules.reserveCapacity ?? DEFAULT_RESERVE_CAPACITY;
    if (!Object.is(s.version, 1) || !string(s.seed) || !id(s.node) || !string(s.difficulty) || !Object.hasOwn(difficultyProfiles, s.difficulty)
        || !array(s.party, validMember) || !array(s.reserve, validMember)
        || !validGroup(s.party, s.reserve, capacity)) return false;
    const q = s.quest;
    return [s.flags, s.visited, s.cleared, s.bestiary, s.achieved, s.rewardedEncounters].every(strings)
        && [s.encountered, s.tutorial, s.questEventsPlayed].every(v => v === undefined || strings(v))
        && counts(s.inventory) && count(s.gold) && count(s.battles) && typeof s.finished === 'boolean'
        && object(s.dialogueChoices) && Object.values(s.dialogueChoices).every(string)
        && object(q) && id(q.questId) && strings(q.done) && strings(q.seenEvents) && typeof q.rewarded === 'boolean'
        && ['active', 'completed'].includes(q.status)
        && (s.sideQuests === undefined || object(s.sideQuests) && Object.entries(s.sideQuests).every(([key, quest]) =>
            object(quest) && quest.questId === key && counts(quest.progress) && strings(quest.seenEvents)
            && ['LOCKED', 'AVAILABLE', 'ACTIVE', 'READY', 'COMPLETED', 'FAILED'].includes(quest.phase)))
        && (s.grid === undefined || object(s.grid) && id(s.grid.mapId) && object(s.grid.at) && count(s.grid.at.x) && count(s.grid.at.y))
        && validBattle(s, capacity) && validPuzzle(s.puzzle) && (!data || validCatalog(s, data, legacy));
}
