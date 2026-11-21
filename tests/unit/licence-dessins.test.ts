import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { checkDrawingLicenses } from '@pestouille/assets-pipeline';

const licence = 'LicenseRef-David-Prive-Tous-Droits-Reserves';

it('toutes les déclarations des dessins portent la licence privée de David', () => {
    expect(checkDrawingLicenses(process.cwd())).toEqual([]);
});

it.each([
    ['assets/source/m01-fonds.decoupe.json', false],
    ['assets/cartes/decoupe.json', false],
    ['assets/manifests/m01-fonds.json', false],
    ['assets/export/m01-fonds.manifest.json', false],
    ['assets/provenance.json', false],
    ['assets/liste-assets.json', true],
] as const)('refuse une déclaration Creative Commons dans %s', (fichier, licenceAdditionnelle) => {
    const root = mkdtempSync(join(tmpdir(), 'pestouille-licence-'));
    try {
        cpSync('assets', join(root, 'assets'), { recursive: true });
        const path = join(root, fichier);
        const original = readFileSync(path, 'utf8');
        const mutation = original.replace(`"${licence}"`, licenceAdditionnelle ? `"${licence}", "CC-BY-NC-4.0"` : '"CC-BY-4.0"');
        expect(mutation).not.toBe(original);
        writeFileSync(path, mutation);
        const errors = checkDrawingLicenses(root);
        expect(errors).toHaveLength(1);
        expect(errors[0]).toContain(fichier);
        expect(errors[0]).toContain(licence);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
