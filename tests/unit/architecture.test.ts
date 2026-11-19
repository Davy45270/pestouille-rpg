import { createBattle, resolveRound } from '@pestouille/engine';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { rules, unit } from './helpers';

const packageSources = ['packages/engine/src', 'packages/content/src'];
const importSource = /(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

function imports(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return imports(path);
        if (!entry.name.endsWith('.ts')) return [];
        return [...readFileSync(path, 'utf8').matchAll(importSource)].map(match => match[1]!);
    });
}

it('[E121][E335] le métier importe seulement ses modules et la validation de contenu autorisée', () => {
    for (const directory of packageSources) {
        const externalImports = imports(directory).filter(specifier => !specifier.startsWith('.'));
        const allowed = directory.includes('/content/')
            ? ['ajv/dist/2020.js', '@pestouille/engine']
            : [];
        expect(externalImports.filter(specifier => !allowed.includes(specifier))).toEqual([]);
    }
});

it('[E096] le réducteur s’exécute en Node avec son contenu, hors navigateur', () => {
    expect(typeof window).toBe('undefined');
    const battle = createBattle({ seed: 'node', rulesetVersion: 'slice-1.1', units: [
        unit('hero', 'player'), unit('target', 'enemy', { hp: 10 })
    ] });
    expect(resolveRound(battle, [{ type: 'attack', actorId: 'hero', targetId: 'target' }], rules).battle.outcome).toBe('victory');
});
