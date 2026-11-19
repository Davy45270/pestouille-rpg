// Contrôles du build (dist/ produit par `npm run build`) : CSP stricte (G6 sécurité) et budgets de taille (G6).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIST = 'dist';
const html = (): string => readFileSync(join(DIST, 'index.html'), 'utf8');
const decode = (s: string): string => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export function cspProblems(index: string): string[] {
    const problems: string[] = [];
    const meta = /<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i.exec(index);
    if (!meta) return ['aucune balise meta Content-Security-Policy'];
    const policy = new Map(decode(meta[1] ?? '').split(';').map(d => d.trim()).filter(Boolean).map(d => {
        const [name, ...values] = d.split(/\s+/);
        return [name ?? '', values] as const;
    }));
    const expect = (name: string, values: string[]): void => {
        if (JSON.stringify(policy.get(name)) !== JSON.stringify(values)) problems.push(`${name} doit valoir ${values.join(' ')}`);
    };
    expect('default-src', ["'self'"]);
    expect('script-src', ["'self'"]);
    expect('object-src', ["'none'"]);
    expect('base-uri', ["'none'"]);
    for (const [name, values] of policy) {
        if (values.some(v => /unsafe-|^\*$|^https?:$|^http:\/\//.test(v))) problems.push(`${name} autorise une source non stricte : ${values.join(' ')}`);
    }
    const head = index.slice(0, index.search(/<\/head>/i));
    const firstScript = head.search(/<script\b/i);
    if (firstScript >= 0 && firstScript < meta.index) problems.push('un script précède la CSP');
    for (const [, attributes, body] of index.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (!/\bsrc="(?:\.\/|\/)[^"]+"/.test(attributes ?? '')) problems.push(`script sans source locale : ${attributes?.trim()}`);
        if ((body ?? '').trim() !== '') problems.push('script en ligne');
    }
    if (/\son[a-z]+\s*=/i.test(index)) problems.push('gestionnaire d’événement en ligne');
    if (/<style\b|\sstyle\s*=/i.test(index)) problems.push('style en ligne');
    return problems;
}

// Budgets du build (docs/adr/0003-budgets-du-build.md).
export const BUDGET = { totalBytes: 3 * 1024 * 1024, scriptBytes: 2 * 1024 * 1024, imageBytes: 1024 * 1024 };
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]);

describe('build', () => {
    it('[E139] dist/index.html porte une CSP stricte, sans script ni style en ligne', () => {
        expect(cspProblems(html())).toEqual([]);
    });
    it('[E139] le contrôle de CSP refuse les politiques laxistes', () => {
        const page = (policy: string, extra = ''): string =>
            `<html><head><meta http-equiv="Content-Security-Policy" content="${policy}">${extra}</head></html>`;
        const strict = "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'";
        expect(cspProblems(page(strict, '<script type="module" src="./assets/a.js"></script>'))).toEqual([]);
        expect(cspProblems('<html><head></head></html>')).not.toEqual([]);
        expect(cspProblems(page(strict.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'")))).not.toEqual([]);
        expect(cspProblems(page(strict.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")))).not.toEqual([]);
        expect(cspProblems(page(`${strict}; img-src *`))).not.toEqual([]);
        expect(cspProblems(page(strict.replace("object-src 'none'", '')))).not.toEqual([]);
        expect(cspProblems(page(strict, '<script>alert(1)</script>'))).not.toEqual([]);
        expect(cspProblems(page(strict, '<script src="https://cdn.example/a.js"></script>'))).not.toEqual([]);
        expect(cspProblems(page(strict, '<div onclick="x()"></div>'))).not.toEqual([]);
    });
    it('[E907] budgets de taille : total, scripts et images', () => {
        const all = files(DIST).map(f => ({ f, size: statSync(f).size }));
        const sum = (pattern: RegExp): number => all.filter(({ f }) => pattern.test(f)).reduce((a, { size }) => a + size, 0);
        const total = sum(/./), scripts = sum(/\.js$/), images = sum(/\.(png|webp|jpe?g|svg)$/);
        console.log(`dist : ${total} octets, scripts ${scripts}, images ${images}`);
        expect(total).toBeLessThanOrEqual(BUDGET.totalBytes);
        expect(scripts).toBeLessThanOrEqual(BUDGET.scriptBytes);
        expect(images).toBeLessThanOrEqual(BUDGET.imageBytes);
    });
});
