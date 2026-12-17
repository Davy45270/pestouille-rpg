import { newGame, type DifficultyId, type GameState, type GameData } from '@pestouille/engine';

export const campaignRuleset = 'v1.0';
export const newCampaign = (data: GameData, seed: string, difficulty: DifficultyId = 'story') => newGame(data, seed, campaignRuleset, difficulty);

export function premiereFlamme(s: GameState): boolean {
    return s.flags.includes('flame_1');
}
