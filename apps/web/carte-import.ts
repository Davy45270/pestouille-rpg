import { carteEditable } from '@pestouille/content/game-data';

import type { GameData } from '@pestouille/engine';

export async function lireCarteImportee(
    fichier: { size: number; text(): Promise<string> }, base: string, _data: GameData
): Promise<string[]> {
    const { lignes } = carteEditable(base, JSON.parse(await fichier.text()));
    const { fixe } = carteEditable(base);
    if (lignes.some((l, y) => Array.from(l).some((c, x) => fixe[y]![x] !== ',' && fixe[y]![x] !== c))) {
        throw new Error('cases fixes différentes de la carte de base');
    }
    return lignes;
}
