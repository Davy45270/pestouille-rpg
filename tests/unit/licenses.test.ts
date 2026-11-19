import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accepted, licenseReport, PERMISSIVE } from '../../scripts/check-licenses';

describe('licences des dépendances', () => {
    it('[E1039] expressions SPDX : OR accepte une branche, AND les exige toutes', () => {
        expect(accepted('MIT', PERMISSIVE)).toBe(true);
        expect(accepted('(MIT OR GPL-3.0-only)', PERMISSIVE)).toBe(true);
        expect(accepted('MIT AND GPL-3.0-only', PERMISSIVE)).toBe(false);
        expect(accepted('GPL-3.0-only', PERMISSIVE)).toBe(false);
        expect(accepted('UNLICENSED', PERMISSIVE)).toBe(false);
    });
    it('[E1039][E981] licence absente, réciprocité forte ou MPL embarquée : refusées ; MPL en outil de développement : acceptée', () => {
        const report = licenseReport({
            '': { license: 'MIT' },
            'node_modules/sans': { version: '1.0.0' },
            'node_modules/gpl': { version: '1.0.0', license: 'GPL-3.0-only', dev: true },
            'node_modules/mpl-run': { version: '1.0.0', license: 'MPL-2.0' },
            'node_modules/mpl-dev': { version: '1.0.0', license: 'MPL-2.0', dev: true },
            'node_modules/lien': { link: true },
            'node_modules/ok': { version: '1.0.0', license: 'ISC' }
        });
        expect(report.errors).toEqual([
            'licence non identifiée : sans@1.0.0',
            'licence refusée pour un paquet de développement : gpl@1.0.0 (GPL-3.0-only)',
            'licence refusée pour un paquet d’exécution : mpl-run@1.0.0 (MPL-2.0)'
        ]);
        expect(report.counts).toEqual({ 'GPL-3.0-only': 1, 'MPL-2.0': 2, ISC: 1 });
    });
    it('[E927][E1039][E014][E544] chaque paquet du package-lock a une licence identifiée et compatible', () => {
        const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Parameters<typeof licenseReport>[0] };
        const { errors, counts } = licenseReport(lock.packages);
        expect(errors).toEqual([]);
        expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBeGreaterThan(100);
        expect((JSON.parse(readFileSync('package.json', 'utf8')) as { license: string }).license).toBe('MIT');
        expect(readFileSync('LICENSE', 'utf8')).toContain('Permission is hereby granted, free of charge');
    });
});
