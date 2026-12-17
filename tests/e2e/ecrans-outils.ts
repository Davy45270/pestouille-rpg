// Outils partagés des specs d'écrans (écrans, bandeau, accessibilité, manette, personnages et jauges).
//
// CONTRAT DOM COMMUN (ce que le jeu doit exposer pour ces specs)
// - Écran titre : `#jouer` (et `#continuer`), sur `/`.
// - `?rejeu=<étape>` ouvre l'écran voulu en rejouant le journal du bot par le vrai moteur ; l'écran porte :
//     village | foret | temple  → un conteneur `[data-lieu="<étape>"]` visible ;
//     combat | boss             → `[data-ecran="combat"]` ;
//     recrutement | dialogue | inventaire | carte | victoire → `[data-ecran="<étape>"]`.
//   Le paramètre ne modifie ni IndexedDB ni localStorage (la sauvegarde du joueur).
// - `body[data-node]` reste le lieu courant du moteur. Depuis le lot 1 de la v2 (au doigt), il n'y a plus ni croix
//   `[data-dir]` ni liste de lieux `[data-go]` : on touche la case, le lieu, la sortie ou l'ennemi sur la scène
//   (`allerA`, `pas` de outils.ts). Restent des boutons d'action contextuels : `[data-interagir]`, `[data-exit]` (sur
//   une sortie), `[data-collect]`, `[data-lanterne]`, et en combat `[data-cmd]`, `[data-skill]`, `[data-target]`.
// - Après un toucher de case : `body[data-cible="ok"]` (repère posé, la marche part) ou `"bloquee"` (case inaccessible,
//   aucun pas).
// - Crochet de test en lecture seule, présent dans le build servi :
//     window.__PESTOUILLE_RPG_TEST__ = {
//       largeurLogique: number,                    // largeur logique de la scène Phaser (960)
//       sprites(): { cle: string; miroir: boolean }[], // cadre et miroir des sprites visibles de la scène Phaser
//                                                  //   (préfixe « sprite- » toléré) ou clé de texture d'une image seule
//       textes(): { texte: string; taille: number }[] // textes VISIBLES de la scène Phaser : taille de police
//                                                  //   × échelle monde, en pixels logiques
//     }
// - Toute image d'atlas affichée en HTML (`<img>` ou fond CSS `url(...)`) porte `data-sprite="<id>"`, l'id de
//   l'élément sans le préfixe « sprite- » (ex. `eglantine-portrait`, `mini-lila`, `pnj-sage`).
import { expect, type Dialog, type Page } from '@playwright/test';

export async function ouvrirIntroduction(page: Page, jouer: () => Promise<void>): Promise<void> {
    const sauvegarde = await page.locator('#continuer').isEnabled();
    let confirme = false;
    const accepter = (dialogue: Dialog): void => {
        confirme = dialogue.type() === 'confirm' && dialogue.message() === 'Remplacer la sauvegarde par une nouvelle partie ?';
        if (confirme) void dialogue.accept();
        else void dialogue.dismiss();
    };
    page.on('dialog', accepter);
    try {
        await jouer();
        await expect(page.locator('dialog[data-cinematique]')).toBeVisible();
        if (sauvegarde) expect(confirme, 'remplacement confirmé avant l’introduction').toBe(true);
    } finally {
        page.off('dialog', accepter);
    }
}

export interface Ecran { id: string; chemin: string; attendre: string }

/** Les écrans du manifeste de contrôle, avec la même attente. */
export const ECRANS: readonly Ecran[] = [
    { id: 'titre', chemin: '/', attendre: '#jouer' },
    { id: 'village', chemin: '/?rejeu=village', attendre: '[data-lieu="village"]' },
    { id: 'foret', chemin: '/?rejeu=foret', attendre: '[data-lieu="foret"]' },
    { id: 'temple', chemin: '/?rejeu=temple', attendre: '[data-lieu="temple"]' },
    { id: 'combat', chemin: '/?rejeu=combat', attendre: '[data-ecran="combat"]' },
    { id: 'boss', chemin: '/?rejeu=boss', attendre: '[data-ecran="combat"]' },
    { id: 'recrutement', chemin: '/?rejeu=recrutement', attendre: '[data-ecran="recrutement"]' },
    { id: 'dialogue', chemin: '/?rejeu=dialogue', attendre: '[data-ecran="dialogue"]' },
    { id: 'inventaire', chemin: '/?rejeu=inventaire', attendre: '[data-ecran="inventaire"]' },
    { id: 'carte', chemin: '/?rejeu=carte', attendre: '[data-ecran="carte"]' },
    { id: 'victoire', chemin: '/?rejeu=victoire', attendre: '[data-ecran="victoire"]' }
];

export const ecran = (id: string): Ecran => {
    const e = ECRANS.find(x => x.id === id);
    if (!e) throw new Error(`écran inconnu : ${id}`);
    return e;
};

/** Le rejeu passe par le vrai moteur : on lui laisse le temps des agents de CI (2 à 4 CPU). */
export const DELAI_REJEU = 60_000;

/** Ouvre un écran, attend son marqueur et les polices ; toute exception de page fait échouer le test. */
export async function ouvrir(page: Page, e: Ecran): Promise<void> {
    const erreurs: string[] = [];
    page.on('pageerror', err => { erreurs.push(err.message); });
    await page.goto(e.chemin);
    await expect(page.locator(e.attendre).first(), `écran ${e.id} : ${e.attendre} visible`).toBeVisible({ timeout: DELAI_REJEU });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(erreurs, `écran ${e.id} : exceptions de page`).toEqual([]);
}

/**
 * Ajoute une feuille de style temporaire de mesure sans relâcher la CSP : un `<style>` ajouté par le test serait refusé
 * par `style-src 'self'`, une feuille construite (CSSOM, `adoptedStyleSheets`) ne l'est pas. Rend la fonction qui la retire.
 */
export async function feuilleE2e(page: Page, css: string): Promise<() => Promise<void>> {
    const id = await page.evaluate(texte => {
        const f = new CSSStyleSheet();
        f.replaceSync(texte);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, f];
        const w = window as unknown as { __feuillesE2e?: CSSStyleSheet[] };
        w.__feuillesE2e = [...(w.__feuillesE2e ?? []), f];
        return w.__feuillesE2e.length - 1;
    }, css);
    return async () => {
        await page.evaluate(i => {
            const f = (window as unknown as { __feuillesE2e?: CSSStyleSheet[] }).__feuillesE2e?.[i];
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== f);
        }, id);
    };
}

export interface BoiteSprite { x: number; y: number; width: number; height: number }

interface VueLocuteur {
    locuteur: string;
    dansLaVue: boolean;
    ancrage: { x: number; y: number };
    vue: BoiteSprite;
    boite: BoiteSprite;
}

export interface CrochetTest {
    souffle(): { cadre: string; depart: { x: number; y: number }; arrivee: { x: number; y: number }; cible: string }[];
    largeurLogique: number;
    sprites(): { cle: string; miroir: boolean }[];
    textes(): { texte: string; taille: number }[];
    camera(): { x: number; y: number; zoom: number } | null;
    boites(): {
        width: number;
        height: number;
        // L’emplacement réservé et, si distinct, le cadre d’atlas transformé.
        units: (BoiteSprite & { id: string; team: 'hero' | 'enemy'; cadre: string; atlas: string; miroir: boolean; affiche?: BoiteSprite })[];
        landmarks: BoiteSprite[];
        // Tous les repères dessinés sur la carte (25/11), avec leur nom et le lieu qu'ils marquent.
        reperes?: (BoiteSprite & { nom: string; lieu: string })[];
        // Hors du village (24/11) : case de chaque membre du groupe, et si elle est murée.
        groupe?: { id: string; at: { x: number; y: number }; muree: boolean }[];
        // Case vers laquelle Pestouille marche (25/11).
        devant?: BoiteSprite;
        decor: BoiteSprite[];
        // Le build témoin précède ce relevé et sa sonde ne trouve aucune traînée.
        projectiles?: { cible: string; boule: BoiteSprite; trainee: BoiteSprite | null; angle: number | null }[];
    } | null;
    pixelsVillage(): { id: string; genre: string; gid?: number; x: number; y: number; width: number; height: number; textureWidth: number; textureHeight: number }[];
    locuteursVillage(): string[];
    locuteurDansLaVue(locuteur: string): VueLocuteur | null;
    vueAvantDialogue(): VueLocuteur | null;
    textureExiste(cle: string): boolean;
    // Carte éditée (« Jouer » de l'éditeur) : relief appliqué par le moteur, carte où se tient le groupe.
    carte(): { nom: string; base: string; terrain: string[]; carteCourante: string | null; pret: boolean } | null;
    carteRefusee(): string | null;
    // Pilotage au doigt (lot 1 de la v2). Lecture seule : ces fonctions ne jouent aucun coup, elles disent OÙ toucher.
    // Coordonnées « client » : px CSS de la fenêtre, celles que reçoit `page.touchscreen.tap(x, y)`.
    /** Centre d'une case de la carte courante à l'écran ; null hors exploration ou si la case n'est pas visible dans #scene. */
    caseEcran(x: number, y: number): { x: number; y: number } | null;
    etatCamera(): { scrollY: number; zoom: number; hauteur: number; bornes: [number, number]; marges: { haut: number; bas: number }; suivi: [number, number] | null; decalage: number };
    /** Centre de Pestouille à l'écran (exploration et combat) ; null avant le premier rendu. */
    meneurEcran(): { x: number; y: number } | null;
    /** Case d'un repère (lieu) du monde ; null s'il n'est pas sur une grille. */
    repere(lieu: string): { mapId: string; x: number; y: number } | null;
    /** Relief de la carte courante (« # » = mur) ; null hors exploration. */
    terrain(): string[] | null;
    /**
     * Trajet que le moteur ferait vers un lieu (même calcul que le toucher du lieu) : cases à parcourir, et la case de
     * sortie à toucher quand il faut changer de carte. null si le lieu est inaccessible d'ici.
     */
    trajet(lieu: string): { type: 'walk' | 'use_exit'; x: number; y: number }[] | null;
    /** Boîtes à l'écran des ennemis vivants du combat (px CSS client) ; [] hors combat. */
    ennemisEcran(): { id: string; x: number; y: number; width: number; height: number }[];
    bloqueurs(): string[];
    // Village v2 (lot 2) : décor tiré des planches. Coordonnées client (px CSS), même hors de l'écran.
    /** Rectangle de la grille de la carte courante : case (x, y) = [gauche + x·largeurCase, haut + y·hauteurCase[. */
    grilleEcran(): { gauche: number; haut: number; largeurCase: number; hauteurCase: number } | null;
    /**
     * Bas (px CSS client) de ce que le village dessine : la carte et, sous elle, la forêt qui la prolonge vers le sud.
     * Absent avant la forêt du 28/11 : le bas du décor est alors le bas de la grille.
     */
    basDecorSud?(): number | null;
    /**
     * Décors pleins de la carte courante (bâtiments, puits, fontaine, étal, caisses, arbres…) : boîte du cadre d'atlas
     * affiché et cases franchissables qu'il recouvre volontairement (portes et entrées qui ont une fonction).
     */
    /** Échelle d'affichage de chaque image de la carte courante tirée d'un atlas v2 : px CSS affichés par px de l'atlas. */
    echelles(): { cle: string; atlas: string; echelle: number; fractionnaire: boolean; largeur: number }[];
}
declare global { interface Window { __PESTOUILLE_RPG_TEST__?: CrochetTest } }

/** Clés des images visibles de la scène Phaser, normalisées (sans « sprite- »). */
export async function spritesScene(page: Page): Promise<string[]> {
    const cles = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.sprites().map(s => s.cle) ?? null);
    expect(cles, 'crochet window.__PESTOUILLE_RPG_TEST__.sprites() présent').not.toBeNull();
    return (cles ?? []).map(normaliser);
}
export const normaliser = (cle: string): string => cle.replace(/^sprite-/, '');

/** Ids `data-sprite` des éléments HTML visibles sous `racine` (document entier par défaut). */
export async function spritesDom(page: Page, racine = 'body'): Promise<string[]> {
    return page.locator(`${racine} [data-sprite]`).evaluateAll(els => els
        .filter(e => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .map(e => (e as HTMLElement).dataset.sprite ?? ''));
}
