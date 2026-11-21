import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSbom, sbomErrors, serialize, SBOM_PATH, type Lock } from '../../scripts/sbom';

const fixture: Lock = { name: 'jeu', version: '1.0.0', packages: {
    '': { name: 'jeu', version: '1.0.0', license: 'MIT', dependencies: { lib: '1.0.0', '@jeu/moteur': '0.1.0' } },
    'packages/moteur': { name: '@jeu/moteur', version: '0.1.0', license: 'MIT', dependencies: { petit: '^2.0.0' } },
    'node_modules/@jeu/moteur': { resolved: 'packages/moteur', link: true },
    'node_modules/lib': { version: '1.0.0', license: 'ISC', integrity: 'sha512-AAAA', dependencies: { petit: '^1.0.0' } },
    'node_modules/lib/node_modules/petit': { version: '1.5.0', license: 'MIT' },
    'node_modules/petit': { version: '2.1.0', license: '(MIT OR Apache-2.0)' },
    'node_modules/outil': { version: '9.9.9', license: 'MIT', dev: true }
} };

describe('SBOM CycloneDX', () => {
    it('[E1008] dépendances d’exécution directes ET transitives, versions et purl ; jamais les outils de développement', () => {
        const bom = buildSbom(fixture);
        expect(bom.components.map(c => c['bom-ref'])).toEqual(['@jeu/moteur@0.1.0', 'lib@1.0.0', 'petit@1.5.0', 'petit@2.1.0']);
        expect(bom.components.find(c => c.name === 'lib')?.purl).toBe('pkg:npm/lib@1.0.0');
        expect(bom.components.find(c => c.name === '@jeu/moteur')?.purl).toBe('pkg:npm/%40jeu/moteur@0.1.0');
        expect(bom.components.find(c => c['bom-ref'] === 'petit@2.1.0')?.licenses).toEqual([{ expression: '(MIT OR Apache-2.0)' }]);
        expect(bom.components.find(c => c.name === 'lib')?.hashes?.[0]?.alg).toBe('SHA-512');
        expect(bom.dependencies.find(d => d.ref === 'lib@1.0.0')?.dependsOn).toEqual(['petit@1.5.0']);
        expect(bom.dependencies.find(d => d.ref === '@jeu/moteur@0.1.0')?.dependsOn).toEqual(['petit@2.1.0']);
        expect(sbomErrors(bom)).toEqual([]);
    });
    it('[E1008] un paquet sans licence ou une dépendance introuvable arrête la génération', () => {
        const noLicense = structuredClone(fixture);
        delete noLicense.packages['node_modules/petit']!.license;
        expect(() => buildSbom(noLicense)).toThrow('licence non identifiée');
        const missing = structuredClone(fixture);
        delete missing.packages['node_modules/lib/node_modules/petit'];
        delete missing.packages['node_modules/petit'];
        expect(() => buildSbom(missing)).toThrow('introuvable');
    });
    it('[E1041] le contrôle de forme refuse un SBOM invalide', () => {
        const good = buildSbom(fixture);
        expect(sbomErrors(null)).not.toEqual([]);
        expect(sbomErrors({ ...good, bomFormat: 'SPDX' })).not.toEqual([]);
        expect(sbomErrors({ ...good, specVersion: '2.0' })).not.toEqual([]);
        expect(sbomErrors({ ...good, components: [] })).not.toEqual([]);
        expect(sbomErrors({ ...good, components: [{ ...good.components[0]!, purl: 'pkg:npm/autre@0' }] })).not.toEqual([]);
        expect(sbomErrors({ ...good, components: [{ ...good.components[0]!, licenses: [] }] })).not.toEqual([]);
        expect(sbomErrors({ ...good, components: [good.components[0]!, good.components[0]!] })).not.toEqual([]);
        expect(sbomErrors({ ...good, dependencies: [{ ref: 'jeu@1.0.0', dependsOn: ['fantome@1'] }] })).not.toEqual([]);
    });
    it('[E1003][E927][E1009][E1041][E1052] sbom/ porte le SBOM valide du package-lock courant (régénéré à l’identique en CI)', () => {
        const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as Lock;
        const committed = readFileSync(SBOM_PATH, 'utf8');
        expect(committed).toBe(serialize(buildSbom(lock)));
        const bom = JSON.parse(committed) as ReturnType<typeof buildSbom>;
        expect(sbomErrors(bom)).toEqual([]);
        const names = bom.components.map(c => c.name);
        expect(names).toEqual(expect.arrayContaining(['phaser', 'ajv', 'eventemitter3', 'fast-uri', '@pestouille/engine', '@pestouille/content']));
        expect(names).not.toContain('vitest');
    });
});
