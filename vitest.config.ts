import { defineConfig } from 'vitest/config';

// Couverture de branches des règles critiques (cœur, combat, quêtes) : cible de la stratégie de tests, ≥ 95 %.
// La CI fusionne les rapports des suites schémas, unitaires, propriétés et golden, puis applique ce seuil.
export const COVERAGE_TARGETS = [
    'packages/core/src/rng.ts', 'packages/core/src/hash.ts', 'packages/core/src/result.ts',
    'packages/combat/src/combat.ts', 'packages/combat/src/combat-api.ts', 'packages/combat/src/boss.ts', 'packages/combat/src/ai.ts',
    'packages/quests/src/quests.ts'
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
            thresholds: {
                branches: 95,
                // Les rapports intermédiaires ne contiennent qu’une suite. La porte exige le seuil
                // global et le seuil de chaque domaine après fusion.
                ...(process.argv.includes('--merge-reports') ? {
                    'packages/core/src/**': { branches: 95 },
                    'packages/combat/src/**': { branches: 95 },
                    'packages/quests/src/**': { branches: 95 }
                } : {})
            }
        }
    }
});
