import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { nextU32, rollPercent, seedRng, stateHash, type RngState } from '@pestouille/engine';

const draws = (s: RngState, n: number): number[] => {
    const out: number[] = [];
    let st = s;
    for (let i = 0; i < n; i++) { const [v, next] = nextU32(st); out.push(v); st = next; }
    return out;
};

describe('graine et tirages', () => {
    it('T01 même graine, mêmes 1 000 tirages', () => {
        expect(draws(seedRng('lucioles'), 1000)).toEqual(draws(seedRng('lucioles'), 1000));
    });
    it('graines différentes, suites différentes', () => {
        expect(draws(seedRng('lucioles'), 8)).not.toEqual(draws(seedRng('murmures'), 8));
    });
    it('un état n\'est jamais tout à zéro et reste un uint32 x4', () => {
        fc.assert(fc.property(fc.string(), seed => {
            const s = seedRng(seed);
            return [...s].length === 4 && s.some(v => v !== 0) && s.every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff);
        }));
    });
    it('une dérivation dégénérée reçoit un état de repli reproductible', () => {
        const multiply = vi.spyOn(Math, 'imul').mockReturnValue(0);
        let derived: RngState;
        try { derived = seedRng('graine dégénérée'); }
        finally { multiply.mockRestore(); }
        expect(derived).toEqual([0x9e3779b9, 0x243f6a88, 0xb7e15162, 0x3c6ef372]);
        expect(nextU32(derived)[1]).not.toEqual(derived);
    });
    it('rollPercent rend 0..99 et avance l\'état', () => {
        fc.assert(fc.property(fc.string(), seed => {
            const s = seedRng(seed);
            const [p, next] = rollPercent(s);
            return Number.isInteger(p) && p >= 0 && p <= 99 && next !== s;
        }));
    });
    it('nextU32 ne modifie pas son argument', () => {
        const s = seedRng('x');
        const copy = [...s];
        nextU32(s);
        expect([...s]).toEqual(copy);
    });
});

describe('empreinte', () => {
    it('[E468] ne dépend pas de l\'ordre des clés', () => {
        expect(stateHash({ a: 1, b: [2, { c: 3, d: 4 }] })).toBe(stateHash({ b: [2, { d: 4, c: 3 }], a: 1 }));
    });
    it('16 caractères hexadécimaux, sensible au contenu', () => {
        expect(stateHash({ a: 1 })).toMatch(/^[0-9a-f]{16}$/);
        expect(stateHash({ a: 1 })).not.toBe(stateHash({ a: 2 }));
    });
});

it('[E124][E467] vecteur de référence xoshiro128**', () => {
    const [word, state] = nextU32([1, 2, 3, 4]);
    expect(word).toBe(11520);
    expect(state).toEqual([7, 0, 1026, 12288]);
    expect(nextU32(state)).toEqual([0, [12295, 1029, 1029, 25165824]]);
});
