import { defineConfig } from 'vitest/config';

// Contrôles qui demandent un artefact de la CI : dist/ construit, binaire gitleaks. Hors de `npm test`.
export default defineConfig({
    test: {
        include: ['tests/ci/*.test.ts'],
        pool: 'threads',
        maxWorkers: 2
    }
});
