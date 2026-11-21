// Preuves des lignes « contenu » de la matrice : validation du contenu livré, contrats et validateurs, jeu solo sans
// compte ni paiement ni appel à un modèle de langage pendant la partie.
// Chaque test lit le dépôt tel qu'il est livré ; une contre-épreuve en mémoire montre que la même vérification rougit.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contentErrors, sceneContentErrors, sourceContentErrors, sourceSchemaErrors, toWorld, validateContent } from '@pestouille/content';
import { validateWorld } from '@pestouille/engine';
import scene from '../../content/scenes/first_flame.json' with { type: 'json' };
import dialogues from '../../content/dialogues/first_flame.json' with { type: 'json' };
import references from '../../content/v1.0/references.json' with { type: 'json' };
import world from '../../content/world/first_flame.json' with { type: 'json' };
import { loadContent, loadSourceContent } from '../../scripts/load-content.ts';
import { CSP } from '../../csp.ts';
import { defaults, lireOptions, remapper } from '../../apps/web/options.ts';

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');
const json = (chemin: string): unknown => JSON.parse(lire(chemin)) as unknown;
function fichiers(racine: string, extensions: RegExp): string[] {
    return readdirSync(racine).flatMap(nom => {
        const chemin = join(racine, nom);
        if (statSync(chemin).isDirectory()) return nom === 'node_modules' || nom === 'generated' ? [] : fichiers(chemin, extensions);
        return extensions.test(nom) ? [chemin] : [];
    });
}
/** Le code qui part dans le jeu : interface web (apps et web), paquets de l'espace de travail, page d'entrée. */
const codeDuJeu = (): string[] => [
    ...fichiers('web', /\.(ts|js|mjs|css|json)$/),
    ...fichiers('apps', /\.(ts|js|mjs|css|json)$/),
    ...readdirSync('packages').flatMap(p => fichiers(join('packages', p), /\.(ts|js|mjs)$/)),
    'index.html'
];

const slice = loadContent('content');
const source = loadSourceContent('content/v1.0');
const cartes = readdirSync('content/maps').flatMap(region => readdirSync(join('content/maps', region))
    .filter(f => f.endsWith('.json')).map(f => join('content/maps', region, f)));

/** Toutes les vérifications de schéma et de références du contenu livré (celles de npm run validate:content). */
function erreursDuContenu(s = slice): string[] {
    return [
        ...contentErrors(s), ...sourceContentErrors(source, references), ...sceneContentErrors(scene, dialogues, s),
        ...validateWorld(toWorld(world)),
        ...cartes.flatMap(f => sourceSchemaErrors('map', json(f)).map(e => `${f} ${e}`))
    ];
}

describe('contenu livré', () => {
    it('[E037] aucune erreur de schéma ni de référence dans le contenu du jeu', () => {
        expect(slice.creatures.length).toBeGreaterThan(0);
        expect(cartes.length).toBeGreaterThan(0);
        expect(erreursDuContenu()).toEqual([]);
        // Contre-épreuve en mémoire : une créature hors contrat est signalée par la même vérification.
        const casse = structuredClone(slice);
        (casse.creatures[0] as Record<string, unknown>).baseChance = 999;
        expect(erreursDuContenu(casse).some(e => e.includes('baseChance'))).toBe(true);
    });

    it('[E520] la validation du contenu refuse schéma cassé, référence orpheline et monde inaccessible, et la CI la joue', () => {
        expect(validateContent(slice).ok).toBe(true);
        const orpheline = structuredClone(slice);
        (orpheline.encounters[0] as { enemies: { creatureId: string }[] }).enemies[0]!.creatureId = 'creature_absente';
        const refus = validateContent(orpheline);
        expect(refus.ok).toBe(false);
        expect(refus.ok ? '' : refus.error.message).toContain('creature_absente');
        const sourceCassee = structuredClone(source);
        (sourceCassee.quests[0] as { prerequisites: string[] }).prerequisites = ['quete_absente'];
        expect(sourceContentErrors(sourceCassee, references).join('\n')).toContain('quete_absente');
        const monde = toWorld(world);
        const isole = { ...monde, transitions: monde.transitions.filter(t => !t.includes('temple.boss')) };
        expect(validateWorld(isole)).not.toEqual([]);
        // La porte de la CI : le script est celui du dépôt et l'étape G1 l'appelle.
        const scripts = (json('package.json') as { scripts: Record<string, string> }).scripts;
        expect(scripts['validate:content']).toContain('scripts/validate-content.ts');
        expect(lire('.woodpecker/checks.yml')).toMatch(/- npm run validate:content/);
    });

    it('[E463] les contrats JSON et leurs validateurs précompilés sont livrés, à jour et branchés', () => {
        const contrats = readdirSync('packages/content/src/schemas/v1.0').sort();
        expect(contrats).toEqual(['creature', 'encounter', 'item', 'job', 'localisation', 'map', 'point', 'quest', 'references', 'skill', 'stats'].map(k => `${k}.schema.json`));
        // Le module généré correspond octet pour octet aux schémas (le générateur rend 1 sinon).
        const verif = spawnSync(process.execPath, ['scripts/generate-validators.mjs', '--check'], { encoding: 'utf8' });
        expect(verif.status, verif.stderr).toBe(0);
        const genere = lire('packages/content/src/generated/validators.mjs');
        for (const nom of ['sourceCreature', 'sourceEncounter', 'sourceItem', 'sourceJob', 'sourceLocalisation', 'sourceMap', 'sourcePoint', 'sourceQuest', 'sourceReferences', 'sourceSkill', 'sourceStats']) {
            expect(genere).toContain(`export const ${nom}`);
        }
        // Branchés : un contenu valide passe, un contenu invalide est refusé par le validateur du jeu.
        expect(sourceSchemaErrors('point', { x: 1, y: 2 })).toEqual([]);
        expect(sourceSchemaErrors('point', { x: -1, y: 2 })).not.toEqual([]);
    });
});

describe('jeu solo, sans compte ni paiement', () => {
    it('[E044] aucun mode réseau dans le code du jeu, et les réglages d’accessibilité existent et se conservent', () => {
        const reseau = /\bnew\s+WebSocket\b|\bRTCPeerConnection\b|\bEventSource\b|\bsendBeacon\b|\bnew\s+WebTransport\b|\bfetch\s*\(\s*['"`]https?:/;
        const fautifs = codeDuJeu().filter(f => reseau.test(lire(f)));
        expect(fautifs).toEqual([]);
        // La CSP de production n'autorise que l'origine du jeu : aucune connexion vers un serveur tiers.
        const connect = CSP.split(';').map(s => s.trim()).find(s => s.startsWith('connect-src'));
        expect(connect).toBe("connect-src 'self' data: blob:");
        // Réglages d'accessibilité : taille du texte, contraste, animations réduites, vitesse, touches remappables.
        expect(Object.keys(defaults).sort()).toEqual(['contraste', 'messages', 'mouvementReduit', 'taille', 'touches']);
        const stockage = { getItem: () => JSON.stringify({ taille: 22, contraste: true, mouvementReduit: true, messages: 750 }) };
        expect(lireOptions(stockage)).toMatchObject({ taille: 22, contraste: true, mouvementReduit: true, messages: 750 });
        expect(remapper(defaults, 'up', 'z').touches.up).toBe('z');
    });

    it('[E051] ni paiement, ni boutique réelle, ni compte : aucune API de paiement ni champ d’identification', () => {
        const paiement = /PaymentRequest|\bstripe\b|paypal|in-?app-?purchase|\bcheckout\b|google-?pay|apple-?pay|\bmicrotransaction/i;
        const compte = /type=["']password["']|\.type\s*=\s*['"]password['"]|\bconnexion obligatoire\b|\bcreate-?account\b|\bsign-?in\b|\blog-?in\b|\bOAuth\b|\bauthenticat/i;
        const fautifs = codeDuJeu().filter(f => paiement.test(lire(f)) || compte.test(lire(f)));
        expect(fautifs).toEqual([]);
        const deps = json('package.json') as { dependencies?: Record<string, string> };
        expect(Object.keys(deps.dependencies ?? {}).filter(d => paiement.test(d) || /auth|firebase|supabase/i.test(d))).toEqual([]);
        // L'écran titre n'offre que Jouer et Continuer : la partie démarre sans s'identifier.
        const page = lire('index.html');
        expect(page).not.toMatch(/<form|<input/i);
        expect(page).toContain('id="jouer"');
    });

    it('[E142] aucune génération par modèle de langage pendant la partie', () => {
        const llm = /openai|anthropic|\bclaude\b|generativelanguage|@google\/gen|\bollama\b|\/v1\/(chat\/)?completions|\/v1\/messages|huggingface|\bllama\b|\bmistral\b|cohere/i;
        const fautifs = codeDuJeu().filter(f => llm.test(lire(f)));
        expect(fautifs).toEqual([]);
        const deps = json('package.json') as { dependencies?: Record<string, string> };
        expect(Object.keys(deps.dependencies ?? {}).filter(d => llm.test(d))).toEqual([]);
        // Et même si un appel était ajouté, la CSP de production le bloquerait : aucune origine tierce.
        expect(CSP).not.toMatch(/https?:/);
        expect(CSP).toContain("default-src 'self'");
    });
});
