import { newGame, type GameData } from '@pestouille/engine';

export const campaignRuleset = 'v1.0';
export const newCampaign = (data: GameData, seed: string) => newGame(data, seed, campaignRuleset);
