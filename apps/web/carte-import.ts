import { MAX_CONTENT_FILE_BYTES } from '@pestouille/content/content-limits';
import { appliquerCarte, carteEditable, playableTiledMaps, type CarteEditee } from '@pestouille/content/game-data';
import type { GameData } from '@pestouille/engine';

export const FICHIER_TUILES = 'tuiles.png';

export async function lireCarteImportee(
    fichier: Pick<File, 'name' | 'size' | 'text'>, base: string, data: GameData
): Promise<Omit<CarteEditee, 'base' | 'lignes'> & { lignes: string[] }> {
    if (fichier.size > MAX_CONTENT_FILE_BYTES) {
        throw new Error(`fichier de carte trop volumineux (limite ${MAX_CONTENT_FILE_BYTES / 1024} Kio)`);
    }
    const carte = JSON.parse(await fichier.text()) as { tilesets?: [{ image?: unknown }]; properties?: unknown } | null;
    const tuiles = carte?.tilesets?.[0];
    const image = playableTiledMaps[base]?.tilesets[0].image;
    if (tuiles?.image === FICHIER_TUILES && image) tuiles.image = image;
    const { lignes } = carteEditable(base, carte);
    const proprietes = Array.isArray(carte?.properties) ? carte.properties as ({ name?: string; value?: unknown } | null)[] : [];
    const nom = proprietes.find(p => p?.name === 'nom')?.value;
    const graine = proprietes.find(p => p?.name === 'graine')?.value;
    const importee = {
        nom: typeof nom === 'string' ? nom : fichier.name.replace(/\.[^.]+$/u, ''),
        ...(Number.isInteger(graine) ? { graine: graine as number } : {}), lignes
    };
    appliquerCarte(data, { ...importee, base });
    return importee;
}
