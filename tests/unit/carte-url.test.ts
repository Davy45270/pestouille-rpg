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

it('décode une carte valide de taille exactement égale à la limite', () => {
    const carte = { nom: '', base: 'village_lucioles_overworld', lignes: ['.'] };
    const versionnee = { ...carte, versionRelief: 2 as const };
    for (const fixture of [carte, versionnee]) {
        const taille = () => new TextEncoder().encode(JSON.stringify(fixture)).length;
        fixture.nom = 'a'.repeat(MAX_CONTENT_FILE_BYTES - taille());
        expect(taille()).toBe(MAX_CONTENT_FILE_BYTES);
        expect(decoderCarte(encoderCarte(fixture))).toEqual(fixture);
    }
});
