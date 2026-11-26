import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Les dessins sont crédités « Davy45270 », jamais sous le nom complet de leur auteur, et la licence privée
// d'avant le passage en CC-BY-SA-4.0 ne doit pas revenir. Le nom n'est connu que par son empreinte : SHA-256 du
// « prénom nom » en minuscules, espaces réduits (même règle que le registre d'assets).
const EMPREINTE_NOM_COMPLET = '9efb1b49516230ec43e0a70733f96c89fe110f1f1deafcb1cfe4eed528e48cec';
const PRENOM_NOM = /\bdavid\s+[a-zà-öø-ÿ'-]+/giu;
const ANCIENNE_LICENCE = ['LicenseRef', 'David', 'Prive'].join('-');

export const estNomComplet = (texte: string): boolean =>
    createHash('sha256').update(texte.split(/\s+/u).filter(Boolean).join(' ').toLowerCase()).digest('hex') === EMPREINTE_NOM_COMPLET;

// Les fichiers suivis par git ; hors dépôt git (copie au commit de la barrière qualité, `git archive`), tout
// l'arbre sauf les dossiers produits ou installés.
const PRODUITS = /^(?:node_modules|\.git|dist|test-results|playwright-report|coverage|\.qualite|blob-report)(?:\/|$)|\/node_modules\//u;
const suivis = (): string[] | undefined => {
    try {
        return execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
    } catch {
        return undefined;
    }
};
const fichiers = suivis() ?? readdirSync('.', { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => `${e.parentPath}/${e.name}`.replace(/^\.\//u, ''))
    .filter(f => !PRODUITS.test(f));
const textes = fichiers.flatMap(f => {
    const octets = readFileSync(f);
    return octets.includes(0) ? [] : [[f, octets.toString('utf8')] as const];
});

it('lit bien le dépôt (pas de liste vide)', () => {
    expect(textes.length).toBeGreaterThan(500);
});

it('aucun fichier ne porte le nom complet de l’auteur des dessins', () => {
    const trouves = textes.flatMap(([f, t]) => [...t.matchAll(PRENOM_NOM)].filter(m => estNomComplet(m[0])).map(() => f));
    expect(trouves).toEqual([]);
});

it('aucun fichier ne porte l’ancienne licence privée', () => {
    expect(textes.filter(([, t]) => t.includes(ANCIENNE_LICENCE)).map(([f]) => f)).toEqual([]);
});

it('l’empreinte reconnaît le nom, casse et espaces ignorés, et rien d’autre', () => {
    expect(estNomComplet('david  dupont')).toBe(false);
    expect(estNomComplet('Davy45270')).toBe(false);
});
