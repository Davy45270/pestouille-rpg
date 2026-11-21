// Contre-épreuve du scanner de secrets : un secret FACTICE doit être détecté, en CI comme au pre-commit.
// Binaire : GITLEAKS_BIN (en CI, copié depuis l'image gitleaks de Harbor), sinon le PATH, sinon .tools/gitleaks.
// En local, sans binaire, la suite est sautée avec un message ; en CI (variable CI), l'absence est un échec.
// Le secret factice est assemblé à l'exécution, pour que le scan du dépôt lui-même ne le voie pas.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const onPath = (process.env.PATH ?? '').split(delimiter).map(dir => join(dir, 'gitleaks')).find(f => existsSync(f));
const BIN = process.env.GITLEAKS_BIN ? resolve(process.env.GITLEAKS_BIN) : onPath ?? resolve('.tools/gitleaks');
const AVAILABLE = existsSync(BIN);
const IN_CI = Boolean(process.env.CI);
if (!AVAILABLE && !IN_CI) console.warn(`gitleaks introuvable (${BIN}) : contre-épreuve sautée en local ; la CI la joue avec l'image gitleaks.`);
const HOOK = resolve('.githooks/pre-commit');
// Jeton au format d'un jeton GitHub personnel, visiblement faux.
const FAKE = ['ghp', 'FactIceNePasUtiliser0123456789abcdef'].join('_');

const run = (command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = {}) =>
    spawnSync(command, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
function repo(files: Record<string, string>): string {
    const dir = mkdtempSync(join(tmpdir(), 'gitleaks-'));
    run('git', ['init', '-q'], dir);
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
    run('git', ['add', '.'], dir);
    return dir;
}

describe.skipIf(!AVAILABLE && !IN_CI)('scanner de secrets', () => {
    it('le binaire gitleaks épinglé est présent', () => {
        expect(AVAILABLE, `${BIN} absent : la CI doit le copier depuis l'image gitleaks`).toBe(true);
        expect(run(BIN, ['version'], '.').stdout.trim().replace(/^v/, '')).toBe('8.30.1');
    });
    it('[E1043][E881] un secret factice est détecté par le scan de la CI, un fichier propre passe', () => {
        const dirty = repo({ 'config.ts': `export const jeton = '${FAKE}';\n` });
        const found = run(BIN, ['dir', dirty, '--no-banner', '--redact', '--exit-code', '1', '--report-format', 'json', '--report-path', '-'], dirty);
        expect(found.status).toBe(1);
        expect(found.stdout).toContain('github-pat');
        expect(found.stdout).not.toContain(FAKE);
        const clean = repo({ 'config.ts': "export const jeton = 'à fournir par l’environnement';\n" });
        expect(run(BIN, ['dir', clean, '--no-banner', '--exit-code', '1'], clean).status).toBe(0);
    });
    it('[E1012][E1043] le crochet pre-commit refuse un secret indexé et laisse passer un commit propre', () => {
        const dirty = repo({ 'config.ts': `export const jeton = '${FAKE}';\n` });
        expect(run('sh', [HOOK], dirty, { GITLEAKS_BIN: BIN }).status).toBe(1);
        const clean = repo({ 'config.ts': "export const jeton = 'à fournir par l’environnement';\n" });
        expect(run('sh', [HOOK], clean, { GITLEAKS_BIN: BIN }).status).toBe(0);
    });
});
