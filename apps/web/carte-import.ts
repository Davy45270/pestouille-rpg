import { MAX_CONTENT_FILE_BYTES } from '@pestouille/content/content-limits';
import { appliquerCarte, carteEditable } from '@pestouille/content/game-data';
import type { GameData } from '@pestouille/engine';

export async function lireCarteImportee(
    fichier: { size: number; text(): Promise<string> }, base: string, data: GameData
): Promise<string[]> {
    if (fichier.size > MAX_CONTENT_FILE_BYTES) {
        throw new Error(`fichier de carte trop volumineux (limite ${MAX_CONTENT_FILE_BYTES / 1024} Kio)`);
    }
    const { lignes } = carteEditable(base, JSON.parse(await fichier.text()));
    appliquerCarte(data, { nom: 'Carte importée', base, lignes });
    return lignes;
}
