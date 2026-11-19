import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
    globalIgnores(['packages/content/src/generated/validators.mjs', '**/dist/**', '**/test-results/**', '**/playwright-report/**', '**/.codex-logs/**', '**/.npm-cache/**']),
    {
        files: ['**/*.ts'],
        languageOptions: { parser: tseslint.parser },
        plugins: { '@typescript-eslint': tseslint.plugin },
        rules: {
            '@typescript-eslint/no-empty-function': ['error', { allow: ['arrowFunctions'] }],
            '@typescript-eslint/no-unsafe-declaration-merging': 'error',
            'no-eval': 'error', 'no-new-func': 'error'
        }
    },
    { files: ['**/*.{js,mjs}'], rules: { 'no-unreachable': 'error', 'no-eval': 'error', 'no-new-func': 'error' } }
);
