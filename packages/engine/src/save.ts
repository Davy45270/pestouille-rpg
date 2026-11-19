// Les enveloppes existantes gardent leur empreinte. La migration intervient après vérification.
import { failure, hasSchemaVersion, isRuleset } from './result.ts';
import type { Failure, GameSave, Result } from './contracts.ts';
import { SAVE_VERSION, type GameState } from './game.ts';
import { stateHash } from './hash.ts';

export interface SaveEnvelope { format: 'pestouille-rpg'; version: number; hash: string; state: GameState }
export class SaveError extends Error {}

export function serialize(state: GameState): string {
    const env: SaveEnvelope = { format: 'pestouille-rpg', version: SAVE_VERSION, hash: stateHash(state), state };
    return JSON.stringify(env);
}

export function deserialize(text: string): GameState {
    let env: Partial<SaveEnvelope> | null;
    try { env = JSON.parse(text) as Partial<SaveEnvelope> | null; } catch { throw new SaveError('sauvegarde illisible : JSON invalide'); }
    if (env?.format !== 'pestouille-rpg') throw new SaveError('ce fichier n\'est pas une sauvegarde de Pestouille RPG');
    if (typeof env.version !== 'number') throw new SaveError('sauvegarde sans version');
    if (env.version > SAVE_VERSION) throw new SaveError(`sauvegarde de version ${env.version}, plus récente que le jeu (version ${SAVE_VERSION}) : mets le jeu à jour`);
    if (env.version !== 1 && env.version !== SAVE_VERSION) throw new SaveError(`sauvegarde de version ${env.version} : aucune migration connue`);
    if (!env.state || env.hash !== stateHash(env.state)) throw new SaveError('sauvegarde altérée : empreinte différente');
    const state = env.state;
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
    return state;
}

export function saveSnapshot(state: GameSave): Result<string> | Failure {
    if (!hasSchemaVersion(state) || !isRuleset(state.rulesetVersion)) return failure('invalid_version', 'Version de sauvegarde inconnue');
    return { ok: true, value: JSON.stringify({ hash: stateHash(state), state }), events: [] };
}

export function loadSnapshot(text: string): Result<GameSave> | Failure {
    try {
        const { hash, state } = JSON.parse(text) as { hash?: string; state?: GameSave };
        if (!state || !hasSchemaVersion(state) || !isRuleset(state.rulesetVersion)) {
            return failure('invalid_version', 'Version de sauvegarde inconnue');
        }
        if (hash !== stateHash(state)) return failure('invalid_checksum', 'Empreinte de sauvegarde différente');
        return { ok: true, value: state, events: [] };
    } catch {
        return failure('invalid_save', 'Sauvegarde illisible');
    }
}
