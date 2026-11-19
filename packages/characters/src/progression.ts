// Progression : seuils d'XP cumulés 10 * n * (n - 1), statistiques base + croissance * (niveau - 1), bornées.
import type { Failure, Result } from '@pestouille/core';
import { failure } from '@pestouille/core';
import type { Stats } from '@pestouille/core';

export const MAX_LEVEL = 50;
export const xpForLevel = (level: number): number => 10 * level * (level - 1);

export function statsAt(base: Stats, growth: Stats, level: number): Stats {
    const at = (k: keyof Stats): number => Math.min(9999, Math.max(k === 'hp' ? 1 : 0, base[k] + growth[k] * (level - 1)));
    return { hp: at('hp'), mp: at('mp'), attack: at('attack'), defense: at('defense'), magic: at('magic'),
        resistance: at('resistance'), speed: at('speed'), luck: at('luck') };
}

export function gainXp(u: { level: number; xp: number }, xp: number, maxLevel = MAX_LEVEL, threshold = xpForLevel): { level: number; xp: number; levelsGained: number } {
    const total = u.xp + Math.max(0, xp);
    let level = u.level;
    while (level < Math.min(maxLevel, MAX_LEVEL) && total >= threshold(level + 1)) level += 1;
    return { level, xp: total, levelsGained: level - u.level };
}

export function computeStats(base: Stats, growth: Stats, level: number): Result<Stats> | Failure {
    if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) return failure('invalid_level', 'Niveau hors limites');
    return { ok: true, value: statsAt(base, growth, level), events: [] };
}

export type DifficultyId = 'discovery' | 'story' | 'tactical';
export const difficultyProfiles = {
    discovery: { version: 1, offensePercent: 80 },
    story: { version: 1, offensePercent: 100 },
    tactical: { version: 1, offensePercent: 120 }
} as const satisfies Record<DifficultyId, { version: number; offensePercent: number }>;

export function enemyStatsForDifficulty(stats: Stats, difficulty: DifficultyId): Stats {
    const percent = difficultyProfiles[difficulty].offensePercent;
    const scale = (value: number): number => Math.min(9999, Math.floor(value * percent / 100));
    return { ...stats, attack: scale(stats.attack), magic: scale(stats.magic) };
}
