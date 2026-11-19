import { defineConfig } from 'vitest/config';

// Couverture de branches des règles critiques (cœur, combat, quêtes) : cible de la stratégie de tests, ≥ 95 %.
// La CI fusionne les rapports des suites schémas, unitaires, propriétés et golden, puis applique ce seuil.
export const COVERAGE_TARGETS = [
    'packages/engine/src/rng.ts', 'packages/engine/src/hash.ts', 'packages/engine/src/result.ts',
    'packages/engine/src/combat.ts', 'packages/engine/src/combat-api.ts', 'packages/engine/src/boss.ts', 'packages/engine/src/ai.ts',
    'packages/engine/src/quests.ts'
];

export default defineConfig({
    test: {
        include: ['tests/unit/*.test.ts'],
        pool: 'threads',
        maxWorkers: 2,
        coverage: {
            provider: 'v8',
            include: COVERAGE_TARGETS,
            reporter: ['text-summary', 'json-summary'],
            reportsDirectory: 'coverage',
            thresholds: { branches: 95 }
        }
    }
});
