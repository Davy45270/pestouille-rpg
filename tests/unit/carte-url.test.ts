import { expect, it, vi } from 'vitest';
import { MAX_CONTENT_FILE_BYTES } from '@pestouille/content/content-limits';
import { decoderCarte, encoderCarte } from '../../apps/web/carte-url';

it('refuse une adresse trop volumineuse avant le décodage', () => {
    const code = 'A'.repeat(Math.ceil((MAX_CONTENT_FILE_BYTES + 1) * 4 / 3));
    const atob = vi.spyOn(globalThis, 'atob');
    try {
        expect(() => decoderCarte(code)).toThrow(/256 Kio/u);
        expect(atob).not.toHaveBeenCalled();
    } finally {
        atob.mockRestore();
    }
});

it('décode une carte valide juste sous la limite', () => {
    const carte = { nom: '', base: 'village_lucioles_overworld', lignes: ['.'] };
    carte.nom = 'a'.repeat(MAX_CONTENT_FILE_BYTES - 1 - JSON.stringify(carte).length);
    expect(decoderCarte(encoderCarte(carte))).toEqual(carte);
    const versionnee = { ...carte, versionRelief: 2 as const };
    expect(decoderCarte(encoderCarte(versionnee))).toEqual(versionnee);
});
