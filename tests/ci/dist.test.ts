// Contrôles du build (dist/ produit par `npm run build`) : CSP stricte (G6 sécurité) et budgets de taille (G6).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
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

// Budgets du build (docs/adr/0009-budgets-des-planches.md).
// Le réencodage retire 166 812 o d’images et le glob ciblé 909 o de scripts.
// Il reste 3 951 983 o au total et 2 176 486 o de scripts, avec des marges de 0,20 % et 0,16 %.
// Les neuf poses livrées et la fidélité des portraits ajoutent 42_498 octets au WebP.
// Le jeu au doigt (gestes, gardes du HUD, caméra, journal) ajoute 12_103 octets de code : scripts +9_395, CSS +2_506.
// Les atlas du village pèsent 891 994 octets de WebP. Mesure du build et marges dans l’ADR.
// Les cartes de héros de l’écran titre (planche Elements 03) ajoutent 144_528 octets de WebP.
// Les modales de la planche Elements 04 ajoutent 13_011 octets, dont 4_408 d’images, après compression (ADR 0009).
// La police embarquée (Nunito, deux woff2 latins) ajoute 34_178 octets, après compression (ADR 0009).
// Le lot 3 (corrections de la relecture adverse, du code sans image) relève scripts et total de 10_000 octets (ADR 0009).
// Le parvis du temple (une carte, son masque de sol, les journaux de rejeu ; aucun octet d'image) relève scripts et total
// de 10_000 octets (ADR 0009, mesure du 26/11).
// La mise à jour au premier rechargement (service worker en mode « prompt », sans image) relève le total de
// 2_000 octets (mesure CI du 28/11 : 5_198_524).
// Le village en tuiles (carte Tiled, tuiles et décors PNG, personnages réduits ; anciens atlas WebP retirés) retire
// 602_658 octets d'images et ajoute 47_683 octets de scripts : carte Tiled +35_546 dans le contenu, rendu en tuiles
// +10_132. Mesure du build du 28/11 : total 4_697_634, scripts 2_246_476, images 2_232_380 ; marges d'environ 0,16 %.
// Incident du 28/11 (atlas périmés sur le téléphone, écran-titre en mosaïque) : les fichiers publics prennent une
// révision dans le précache au lieu de `revision:null` ; sw.js +642 octets (révisions raccourcies à 8 hex, 3_584 en MD5
// complet) ; `?v=<empreinte>` dans assetUrl +13 octets. Mesure : scripts 2_250_632, total 4_702_088 (total inchangé).
// Captures de David du 28/11 (temple) : « Passage fermé. » non répété d'un geste à l'autre +214 octets (main.ts, ui.ts) ;
// groupe replié sur Pestouille pendant l'énigme de blocs et dalles recalées sur leur case +317 (view.ts). Mesure :
// scripts 2_251_283, total 4_702_739 (total inchangé).
// Bord sud du village (28/11, bande vide vert sombre) : la forêt prolonge la carte au rendu, sans JSON ni image en plus ;
// view.ts (sol et arbres sous la carte, marge sud) et le crochet de test basDecorSud : scripts +1_164 octets.
// Mesure après #54 : scripts 2_252_432, total 4_703_888 (total inchangé).
// HUD allégé #50 + pastilles de contraste (décision de David du 29/11, budget accordé d'avance) : bouton Journal,
// HUD compact et pastilles à 88 % (surtout du CSS, +3,5 Ko). Mesure : scripts 2_253_435, total 4_708_985 ;
// plafonds relevés à la mesure + 1 %, arrondis à la centaine supérieure.
// Village (432 cadres PNJ supplémentaires en quatre directions, Phalène et pavés).
// « téléphones récents : qualité et hors-ligne d'abord, débit non limitant ».
// Scripts de 2_440_028 à 2_247_111 (−192_917, correspondances et cycles déduits, manifestes ciblés).
// Images de 2_647_525 à 2_334_418 (−313_107, rangées compactes et PNG sans perte). JSON d’atlas −87_508.
// Total de 5_439_338 à 4_845_806 (−593_532). Total et images à la mesure + 1 % arrondie à la centaine
// supérieure. Le plafond des scripts reste inchangé.
export const BUDGET = { totalBytes: 4_894_300, scriptBytes: 2_276_000, imageBytes: 2_357_800 };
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
    it('[E139] les scripts livrés n’exécutent pas de code dynamique via eval ou Function', () => {
        const dynamicCode: string[] = [];
        for (const file of files(DIST).filter(path => path.endsWith('.js'))) {
            const script = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
            const walk = (node: ts.Node): void => {
                if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
                    const called = node.expression;
                    if (ts.isIdentifier(called) && (called.text === 'eval' || called.text === 'Function')) {
                        dynamicCode.push(`${file}:${node.getStart(script)} ${called.text}`);
                    }
                }
                ts.forEachChild(node, walk);
            };
            walk(script);
        }
        expect(dynamicCode).toEqual([]);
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
