import { newGame, type GameState, type GameData } from '@pestouille/engine';

export const campaignRuleset = 'v1.0';
export const newCampaign = (data: GameData, seed: string) => newGame(data, seed, campaignRuleset);

export function premiereFlamme(s: GameState): boolean {
    return s.flags.includes('flame_1');
}
