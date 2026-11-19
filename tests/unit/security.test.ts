// Aucun code évalué : ni eval, ni new Function.
import { ESLint } from 'eslint';
import { publicLines } from '../../scripts/public-files';
import { describe, expect, it } from 'vitest';

const lint = async (code: string, filePath: string): Promise<string[]> => {
    const [result] = await new ESLint().lintText(code, { filePath });
    return (result?.messages ?? []).map(m => m.ruleId ?? m.message);
};

describe('aucun eval', () => {
    it('[E137] le lint refuse eval et new Function, en TypeScript comme en JavaScript', async () => {
        expect(await lint("eval('1');\n", 'apps/web/essai.ts')).toContain('no-eval');
        expect(await lint("export const f = new Function('return 1');\n", 'packages/core/src/essai.ts')).toContain('no-new-func');
        expect(await lint("eval('1');\n", 'scripts/essai.mjs')).toContain('no-eval');
        expect(await lint('export const x = 1;\n', 'apps/web/essai.ts')).toEqual([]);
    });
    it('[E137] aucune source suivie n’appelle eval ou new Function', () => {
        const code = publicLines(process.cwd()).filter(({ file }) => /\.(?:[cm]?[jt]s)$/.test(file) && !file.startsWith('tests/'));
        expect(code.length).toBeGreaterThan(100);
        expect(code.filter(({ line }) => /(?<![\w.])eval\s*\(|\bnew\s+Function\s*\(/.test(line)).map(({ file, number }) => `${file}:${number}`)).toEqual([]);
    });
});
