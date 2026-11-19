import { describe, expect, it } from 'vitest';
import { computeStats, gainXp, statsAt, xpForLevel } from '@pestouille/engine';
import { stats } from './helpers';

describe('niveaux', () => {
    it('seuils cumulés : 0, 20, 60, 120', () => {
        expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 20, 60, 120]);
    });
    it('[E371][E483][E484][E485][E486] T18 montée de niveau : niveaux gagnés et statistiques recalculées', () => {
        expect(gainXp({ level: 1, xp: 0 }, 19)).toEqual({ level: 1, xp: 19, levelsGained: 0 });
        expect(gainXp({ level: 1, xp: 0 }, 20)).toEqual({ level: 2, xp: 20, levelsGained: 1 });
        expect(gainXp({ level: 1, xp: 0 }, 180)).toEqual({ level: 4, xp: 180, levelsGained: 3 });
        const base = stats({ hp: 50 }), growth = stats({ hp: 5, attack: 3 });
        expect(statsAt(base, growth, 1)).toEqual(base);
        expect(statsAt(base, growth, 3)).toMatchObject({ hp: 60, attack: 36 });
    });
    it('[E070][E248] plafond de niveau 50 et de statistique 9999', () => {
        expect(gainXp({ level: 49, xp: xpForLevel(49) }, 10 ** 7).level).toBe(50);
        expect(statsAt(stats({ hp: 9990 }), stats({ hp: 50 }), 50).hp).toBe(9999);
        expect(computeStats(stats(), stats(), 0)).toMatchObject({ ok: false, error: { code: 'invalid_level' } });
        expect(computeStats(stats(), stats(), 1).ok).toBe(true);
        expect(computeStats(stats(), stats(), 50).ok).toBe(true);
        expect(computeStats(stats(), stats(), 51)).toMatchObject({ ok: false, error: { code: 'invalid_level' } });
    });
});

it('[E071][E148] courbe d’XP configurable et statistiques bornées sous le contrat Result', () => {
    expect(gainXp({ level: 1, xp: 0 }, 6, 50, level => level * 2)).toEqual({ level: 3, xp: 6, levelsGained: 2 });
    const base = stats({ hp: 10, magic: 2, attack: 9990 });
    const growth = stats({ hp: -10, magic: -8, attack: 50 });
    expect(computeStats(base, growth, 3)).toMatchObject({ ok: true, value: { hp: 1, magic: 0, attack: 9999 }, events: [] });
    expect(computeStats(base, growth, 51)).toMatchObject({ ok: false, error: { code: 'invalid_level' } });
});
