import { MAX_CONTENT_FILE_BYTES } from '@pestouille/content/content-limits';
import { appliquerCarte, carteEditable, playableTiledMaps } from '@pestouille/content/game-data';
import type { GameData } from '@pestouille/engine';

export const FICHIER_TUILES = 'tuiles.png';

export async function lireCarteImportee(
    fichier: { size: number; text(): Promise<string> }, base: string, data: GameData
): Promise<string[]> {
    if (fichier.size > MAX_CONTENT_FILE_BYTES) {
        throw new Error(`fichier de carte trop volumineux (limite ${MAX_CONTENT_FILE_BYTES / 1024} Kio)`);
    }
    const carte = JSON.parse(await fichier.text()) as { tilesets?: [{ image?: unknown }] } | null;
    const tuiles = carte?.tilesets?.[0];
    const image = playableTiledMaps[base]?.tilesets[0].image;
    if (tuiles?.image === FICHIER_TUILES && image) tuiles.image = image;
    const { lignes } = carteEditable(base, carte);
    appliquerCarte(data, { nom: 'Carte importée', base, lignes });
    return lignes;
}
