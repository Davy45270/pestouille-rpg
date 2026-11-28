// Adresse d'une carte éditée : JSON encodé en base64url depuis l'utf-8. `btoa` seul refuse tout caractère hors
// latin-1 (le « é » de « retouchée ») : le bouton « Jouer » ne ferait alors rien.
import { MAX_CONTENT_FILE_BYTES } from '@pestouille/content/content-limits';
import type { CarteEditee } from '@pestouille/content';

export function encoderCarte(carte: CarteEditee): string {
    let binaire = '';
    for (const octet of new TextEncoder().encode(JSON.stringify(carte))) binaire += String.fromCharCode(octet);
    return btoa(binaire).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '');
}

export function decoderCarte(code: string): CarteEditee | undefined {
    const longueur = code.length - (code.endsWith('==') ? 2 : code.endsWith('=') ? 1 : 0);
    if (Math.floor(longueur * 3 / 4) > MAX_CONTENT_FILE_BYTES) {
        throw new Error(`adresse de carte trop volumineuse (limite ${MAX_CONTENT_FILE_BYTES / 1024} Kio)`);
    }
    try {
        const binaire = atob(code.replace(/-/gu, '+').replace(/_/gu, '/'));
        const valeur: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true })
            .decode(Uint8Array.from(binaire, c => c.charCodeAt(0))));
        if (typeof valeur !== 'object' || valeur === null) return undefined;
        const { nom, base, graine, lignes, versionRelief } = valeur as Record<string, unknown>;
        if (typeof nom !== 'string' || typeof base !== 'string' || !Array.isArray(lignes)
            || !lignes.every(l => typeof l === 'string') || (graine !== undefined && !Number.isInteger(graine))
            || (versionRelief !== undefined && versionRelief !== 2)) return undefined;
        return { nom, base, ...(versionRelief === 2 ? { versionRelief } : {}), ...(graine === undefined ? {} : { graine: graine as number }), lignes };
    } catch {
        return undefined;
    }
}
