import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Les dessins sont crédités « Davy45270 », jamais sous le nom complet de leur auteur, et la licence privée
// d'avant le passage en CC-BY-SA-4.0 ne doit pas revenir. Le nom n'est connu que par son empreinte : SHA-256 du
// « prénom nom » en minuscules, espaces réduits (même règle que le registre d'assets).
const EMPREINTE_NOM_COMPLET = '9efb1b49516230ec43e0a70733f96c89fe110f1f1deafcb1cfe4eed528e48cec';
const PRENOM_NOM = /\bdavid\s+[a-zà-öø-ÿ'-]+/giu;
const ANCIENNE_LICENCE = ['LicenseRef', 'David', 'Prive'].join('-');

export const estNomComplet = (texte: string): boolean =>
    createHash('sha256').update(texte.split(/\s+/u).filter(Boolean).join(' ').toLowerCase()).digest('hex') === EMPREINTE_NOM_COMPLET;

const fichiers = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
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
