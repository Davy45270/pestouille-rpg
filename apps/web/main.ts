import { currentDialogue, gridPosition, gridRoute, newGame, serialize, step, type BattleEvent, type Dir, type GameAction, type GameData, type GameState, type TutorialGesture, type TilePoint, solved } from '@pestouille/engine';
import { verifierAnimations, type AnimationChecks } from '@pestouille/renderer-phaser/animation-check';
import { cadresVisibles, visibleDansLaFenetre } from './cadres-visibles';
import { newCampaign } from './campaign';
import { commandeDirection } from './commandes';
import { carteJouee, carteRefusee, data, playableTiledMaps } from './content';
import { regionOf, STEP_MS, WIDTH } from '@pestouille/renderer-phaser/layout';
import { brancherManette } from './manette';
import { annonceBlocs, narrate } from './narrate';
import { calerJournal, policesPretes } from './police';
import { defaults, directionPour, lireOptions, sauverOptions, type Options } from './options';
import { graineSlice, repliqueExpressive } from './rejeu';
import { lireRejeuVisuel, preparerRejeuVisuel } from './rejeu-visuel';
import { ciblesSouffle } from '@pestouille/renderer-phaser/souffle';
import { heroArt, portraitImage, spriteImage } from '@pestouille/renderer-phaser/sprites';
import { Diagnostic } from './diagnostic';
import { autoriserPartie, reprendre, saveAfter } from './sauvegarde';
import { CLE_CAMPAGNE, CLE_ESSAI_CARTE, lireEmplacement, writeSave } from './store';
import { directionDominante } from './gestes';
import { cibleCase, routeVers } from './pilotage';
import { brancherGestes } from './scene-gestes';
import { Panel, portraitsDialogue } from './ui';
import { suivreLesMisesAJour } from './mise-a-jour';
import { GameView, startRenderer } from '@pestouille/renderer-phaser';
import './style.css';

// Une carte jouée depuis l'éditeur a sa propre entrée de sauvegarde : la campagne n'est jamais touchée (E348).
const cleSauvegarde = carteJouee ? CLE_ESSAI_CARTE : CLE_CAMPAGNE;

const diagnostic = new Diagnostic();
const bootStart = performance.now();
window.addEventListener('error', () => { diagnostic.capture(); });
window.addEventListener('unhandledrejection', () => { diagnostic.capture(); });

const params = new URLSearchParams(location.search);
const variante = lireRejeuVisuel(params.get('rejeu'));
const etape = variante?.etape;
function startGame(auDepart = false, difficulty: GameState['difficulty'] = 'story'): GameState {
    const partie = params.get('graine') === 'slice'
        ? newGame(data, graineSlice, 'slice-1.1', difficulty)
        : newCampaign(data, `partie-${Date.now().toString(36)}`, difficulty);
    const position = auDepart && gridPosition(partie, data);
    const map = position && data.maps?.[position.mapId];
    if (map) partie.grid = { mapId: map.id, at: { ...map.spawn } };
    return partie;
}
let state: GameState | undefined;
let ready = false;
let numeroSouffle = 0;
let animationChecks: AnimationChecks | undefined;
let options = { ...defaults, mouvementReduit: matchMedia('(prefers-reduced-motion: reduce)').matches };
if (!etape) {
    try { options = lireOptions(localStorage, options.mouvementReduit); } catch { /* Stockage bloqué par le navigateur. */ }
}
let pending = Promise.resolve();
let saveVersion = 0;
let contenuAutorise: string | null | undefined;
let walking = false;
let travel = 0;
let joystick: Dir | undefined;
let directionBloquee: Dir | undefined;
let souffleFige: { action: GameAction; events: readonly BattleEvent[] } | undefined;
let montrerRejeu: (() => void) | undefined;
let dialogueRejeu: (() => void) | undefined;
let vueAvantDialogue: ReturnType<GameView['locuteurDansLaVue']> = null;
let travelStart: number | undefined;
const panneau = document.querySelector<HTMLElement>('#panneau')!;
const scene = document.querySelector<HTMLElement>('#scene')!;
const actions = panneau.querySelector<HTMLElement>('#actions')!;
const intro = document.querySelector<HTMLDialogElement>('[data-cinematique]')!;
const difficulte = intro.querySelector('select')!;
let derniereSauvegarde: GameState | undefined;
let verifierMiseAJour: (() => void) | undefined;
void suivreLesMisesAJour(undefined, undefined, () =>
    !intro.open && !state?.battle && state === derniereSauvegarde
).then(verifier => {
    verifierMiseAJour = verifier;
    verifier();
}).catch(() => { /* Service worker indisponible. */ });

const annonce = document.querySelector<HTMLElement>('#annonce-blocs')!;

const view = new GameView(data, playableTiledMaps, () => {
    ready = true;
    view.game.canvas.setAttribute('aria-hidden', 'true');
    if (souffleFige) {
        view.render(state, souffleFige.action, souffleFige.events, { fige: true, impact: () => {} });
        panneau.dataset.souffle = '';
        actions.inert = true;
    } else if (montrerRejeu) montrerRejeu();
    else view.render(state);
    dialogueRejeu?.();
    placerRejeu();
    // Les gardes mesurées avant le démarrage de la scène n'ont pas encore atteint la caméra : tout de suite, avant
    // « prêt », pour que la scène ne saute pas d'une rangée sous le premier toucher.
    poserGardes();
    if (params.get('animations') === '1') animationChecks = verifierAnimations(view);
    diagnostic.measure(bootStart);
    document.body.dataset.pret = 'oui';
}, () => {
    const cadre = scene.getBoundingClientRect();
    const ennemi = document.querySelector('#combattants')!.getBoundingClientRect();
    const groupe = document.querySelector('#hud')!.getBoundingClientRect();
    const journal = document.querySelector('#journal')!.getBoundingClientRect();
    const actions = document.querySelector('#actions')!.getBoundingClientRect();
    const portrait = cadre.height > cadre.width;
    return {
        top: Math.max(Math.max(ennemi.bottom, groupe.bottom) - cadre.top + 5, cadre.height * .16),
        bottom: portrait ? Math.max(cadre.height * .32, cadre.bottom - actions.top + 4)
            : Math.max(12, journal.height ? cadre.bottom - journal.top + 4 : 0),
        right: portrait ? 0 : cadre.width * .46,
        ...(portrait || !actions.height ? {} : { actionsTop: actions.top - cadre.top }),
        minEnemySize: Math.ceil(cadre.height * .22) + 1
    };
});
view.afficherCollisions = params.get('collisions') === '1';
// Règle C0 (P18) : nombre de cases praticables posées sur un mur dessiné ; absent si la carte n'a pas de masque de sol.
view.apresRendu = vue => {
    if (vue.casesHorsSol === undefined) delete document.body.dataset.casesHorsSol;
    else document.body.dataset.casesHorsSol = String(vue.casesHorsSol);
};
// Bandeaux du HUD : en exploration, l'en-tête, les cartes du groupe (jusqu'à l'en-tête) et le bas de l'écran sont des
// gardes pleines, chaque bouton y ajoute une marge de 32 px ; la vue en tire de combien dépasser la carte.
const MARGE_BOUTON = 32;
const gardes = document.querySelector<HTMLElement>('#gardes')!;
function poserGardes(): void {
    const boites = (sel: string, visibles = true) => Array.from(document.querySelectorAll(sel))
        .filter(e => e.checkVisibility({ visibilityProperty: visibles }))
        .map(e => e.getBoundingClientRect())
        .filter(r => r.width > 0 && r.height > 0);
    const union = (r: DOMRect[]) => r.length ? {
        left: Math.min(...r.map(b => b.left)), right: Math.max(...r.map(b => b.right)),
        top: Math.min(...r.map(b => b.top)), bottom: Math.max(...r.map(b => b.bottom))
    } : undefined;
    // Le journal réserve sa hauteur maximale : ses lignes arrivent une à une, et la caméra ne doit pas bouger à chacune.
    // Le journal replié (visibility) garde aussi sa réserve.
    const journalReserve = (): DOMRect[] => boites('#journal', false).map(r => {
        const max = Number.parseFloat(getComputedStyle(document.querySelector('#journal')!).maxHeight);
        const haut = Number.isFinite(max) ? Math.max(r.height, max) : r.height;
        return new DOMRect(r.left, r.bottom - haut, r.width, haut);
    });
    const zone = gardes.getBoundingClientRect();
    // `journal` : le volet du journal, replié de lui-même après 4 s ; garde tactile tant qu'il est ouvert, mais jamais
    // compté dans les marges de la caméra, qui sinon sauterait à chaque pliage (camera-stable, 28 px en 390×844).
    const rects: { left: number; right: number; top: number; bottom: number; journal?: boolean }[] = [];
    const margeCamera: { top: number; bottom: number }[] = [];
    let sommetCarte = 0;
    // Partout où l'on touche des cases : exploration, énigme (pousser un bloc), et la carte après la victoire.
    if (['exploration', 'enigme', 'fin'].includes(document.body.dataset.mode ?? '') && zone.height > 0) {
        const entete = union(boites('#entete')), hud = union(boites('#hud, #hud .bourse, #hud .membre > div'));
        const basSansJournal = union(boites('#actions:not(:empty), [data-tutoriel]'));
        const bas = union([...boites('#actions:not(:empty), [data-tutoriel]'), ...journalReserve()]);
        // Repliable seulement en exploration et en énigme, avec son bouton ; sinon il est permanent et la caméra l'évite.
        const repliable = document.body.dataset.mode !== 'fin' && boites('#ouvrir-journal').length > 0;
        sommetCarte = Math.max(zone.top, entete?.bottom ?? zone.top, hud?.bottom ?? zone.top,
            ...boites('#hud .bourse').map(b => b.bottom)) - zone.top;
        if (entete) rects.push({ ...entete, top: zone.top });
        if (hud) rects.push({ ...hud, top: Math.min(hud.top, entete?.bottom ?? hud.top) });
        // La garde du bas reste une bande pleine (journal compris) ; la caméra, elle, ne voit que la bande sans journal.
        if (bas) rects.push({ ...bas, bottom: zone.bottom, journal: repliable });
        if (repliable && basSansJournal) margeCamera.push({ ...basSansJournal, bottom: zone.bottom });
        // Le résumé du volet « Premiers pas » est un bouton : Chromium y attire un toucher voisin, comme vers les autres.
        // Le journal aussi (mesuré le 24/11 en 412×488, polices de la CI : un toucher 4 px au-dessus de son bord partait
        // au journal, et la case visée ne répondait pas).
        for (const b of boites('#entete button, #hud button, #actions button, [data-tutoriel] summary')) {
            rects.push({ left: b.left - MARGE_BOUTON, right: b.right + MARGE_BOUTON, top: b.top - MARGE_BOUTON, bottom: b.bottom + MARGE_BOUTON });
        }
        for (const b of boites('#journal')) {
            rects.push({ left: b.left - MARGE_BOUTON, right: b.right + MARGE_BOUTON, top: b.top - MARGE_BOUTON, bottom: b.bottom + MARGE_BOUTON, journal: repliable });
        }
    }
    const milieu = zone.top + zone.height / 2;
    const enHaut = rects.filter(r => r.top + r.bottom < 2 * milieu), enBas = rects.filter(r => r.top + r.bottom >= 2 * milieu);
    const haut = Math.max(0, ...enHaut.map(r => r.bottom - zone.top));
    const bas = Math.max(0, ...[...enBas.filter(r => !r.journal), ...margeCamera].map(r => zone.bottom - r.top));
    // Bornées à la zone de jeu : une garde qui déborderait agrandirait la page (défilement, bande vide).
    for (const r of rects) {
        r.left = Math.max(r.left, zone.left); r.right = Math.min(r.right, zone.right);
        r.top = Math.max(r.top, zone.top); r.bottom = Math.min(r.bottom, zone.bottom);
    }
    gardes.replaceChildren(...rects.filter(r => r.right > r.left && r.bottom > r.top).map(r => {
        const garde = document.createElement('div');
        Object.assign(garde.style, {
            left: `${r.left - zone.left}px`, top: `${r.top - zone.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px`
        });
        return garde;
    }));
    // Avant le démarrage de la scène, pas de caméra : les gardes seules, la vue les recevra au rendu suivant.
    if (!ready) return;
    const canevas = view.game.canvas.getBoundingClientRect();
    const k = canevas.height > 0 ? view.scale.gameSize.height / canevas.height : 1;
    // Quelques pixels de plus : la case du bord sort franchement de la garde.
    const dialogue = boites('#fiche[data-ecran="dialogue"]:not([hidden])')[0];
    const basDialogue = dialogue ? Math.max(0, zone.bottom - dialogue.top + 8) * k : 0;
    view.poserMarges(haut ? (haut + 8) * k : 0, bas ? (bas + 8) * k : 0, sommetCarte * k, basDialogue);
}
let gardesPrevues = false;
function prevoirGardes(): void {
    if (gardesPrevues) return;
    gardesPrevues = true;
    requestAnimationFrame(() => { gardesPrevues = false; poserGardes(); });
}
const observateurGardes = new ResizeObserver(prevoirGardes);
for (const sel of ['#gardes', '#entete', '#hud', '#bas-interface', '#actions', '#journal', '#fiche']) {
    const e = document.querySelector(sel);
    if (e) observateurGardes.observe(e);
}
new MutationObserver(prevoirGardes).observe(document.body, { attributeFilter: ['data-mode'] });
new MutationObserver(r => { if (r.some(m => !gardes.contains(m.target))) prevoirGardes(); }).observe(document.querySelector('#panneau')!, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open'] });

// Repère de la case touchée : un rond posé sur la scène (vert = on y va, rouge barré = refusé).
const viseur = document.createElement('div');
viseur.className = 'viseur';
viseur.hidden = true;
viseur.setAttribute('aria-hidden', 'true');
scene.append(viseur);
view.surViseur = v => {
    viseur.hidden = !v;
    if (!v) return;
    const rect = view.game.canvas.getBoundingClientRect(), cadre = scene.getBoundingClientRect();
    const { width, height } = view.scale.gameSize;
    const sx = rect.width / width, sy = rect.height / height;
    const r = Math.max(10, v.rayon * Math.min(sx, sy));
    viseur.dataset.ok = String(v.ok);
    Object.assign(viseur.style, {
        left: `${rect.left - cadre.left + v.x * sx - r}px`, top: `${rect.top - cadre.top + v.y * sy - r}px`,
        width: `${2 * r}px`, height: `${2 * r}px`
    });
};
function estDansVillage(s: GameState, d: GameData): boolean {
    const position = gridPosition(s, d);
    return !s.battle && position !== undefined && position.mapId === d.mapLocations?.['village.place']?.mapId;
}
const panel = new Panel(panneau, apply, moveDirection, lancerIntroduction, options, configure, diagnostic,
    etape ? undefined : terminerGeste, () => ready ? view.habitantsVillage() : [], locuteur => { view.cadrerLocuteurVillage(locuteur); });

function configure(next: Options): void {
    options = next;
    document.documentElement.style.setProperty('--taille-texte', `${next.taille}px`);
    if (document.documentElement.dataset.policePrete) calerJournal();
    document.documentElement.dataset.contraste = String(next.contraste);
    document.documentElement.dataset.mouvementReduit = String(next.mouvementReduit);
    if (view.reduced !== next.mouvementReduit) {
        view.reduced = next.mouvementReduit;
        if (ready && !souffleFige) {
            delete panneau.dataset.souffle;
            view.render(state);
        }
    }
    if (!etape && state) {
        try { sauverOptions(localStorage, next); } catch { /* Réglage valable pour cette session. */ }
    }
}

function draw(): void {
    if (!state) return;
    delete panneau.dataset.souffle;
    if (ready) view.render(state);
    panel.render(state, data);
}

function apply(action: GameAction): void {
    if (!state || walking || souffleFige) return;
    if (action.type === 'move') {
        const route = gridRoute(state, data, action.to);
        if (route?.length) { void follow(index => route[index]); }
        else if (!route) panel.log(sansRefusRepete(['Passage fermé.']));
        return;
    }
    dispatch(action);
}

function arreterTrajet(): void {
    travel++;
    walking = false;
    view.etapeTrajet = 0;
    delete document.body.dataset.marche;
    travelStart = undefined;
}

async function follow(next: (index: number) => GameAction | undefined, continu = false, unPas = false): Promise<void> {
    const trajet = ++travel;
    walking = true;
    document.body.dataset.marche = 'oui';
    travelStart = performance.now();
    try {
        for (let index = 0; travel === trajet && peutToucher(); index++) {
            const action = next(index);
            if (!action) break;
            const debutPas = performance.now();
            // Un seul pas se marche ; la pose de trajet est réservée aux déplacements plus longs.
            view.etapeTrajet = unPas ? 0 : index + 1;
            const avance = dispatch(action);
            // Un pas bloqué arrête aussi le glisser : un seul « Passage fermé. » par geste et par direction.
            if (!avance && continu) directionBloquee = joystick;
            if (state?.battle || !avance) break;
            if (continu || !options.mouvementReduit) {
                const reste = Math.max(0, STEP_MS - (performance.now() - debutPas));
                await new Promise<void>(resolve => { window.setTimeout(resolve, reste); });
            }
        }
    } finally {
        if (trajet === travel) {
            arreterTrajet();
            view.laisserCible();
        }
    }
}

const choixCase = document.querySelector<HTMLDialogElement>('#choix-case')!;

function peutToucher(): boolean {
    return Boolean(state && ready && !intro.open && !choixCase.open && !panel.ficheOuverte && !panel.menuOuvert && !souffleFige);
}

function glisser(direction?: Dir): void {
    // Sans direction, le geste est fini ou revenu au point de départ : la direction bloquée est oubliée.
    if (direction !== directionBloquee) directionBloquee = undefined;
    joystick = direction;
    if (!direction || direction === directionBloquee || walking || !peutToucher() || state?.battle) return;
    view.marquerCase();
    delete document.body.dataset.cible;
    void follow(() => state && joystick && commandeDirection(state, data, joystick), true);
}

function versCanevas(point: TilePoint): TilePoint {
    const rect = view.game.canvas.getBoundingClientRect();
    const { width, height } = view.scale.gameSize;
    return {
        x: (point.x - rect.left) * width / rect.width,
        y: (point.y - rect.top) * height / rect.height
    };
}

function repere(lieu: string) {
    const l = data.mapLocations?.[lieu];
    return l ? { mapId: l.mapId, ...l.at } : null;
}

function caseEcran(x: number, y: number): TilePoint | null {
    if (!ready || !state || state.battle) return null;
    const position = gridPosition(state, data);
    const map = position && data.maps?.[position.mapId];
    if (!map || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
    const point = view.ecranDeCase({ x, y });
    if (!point) return null;
    const client = versClient({ ...point, width: 0, height: 0 });
    return document.elementFromPoint(client.x, client.y)?.closest('#scene') ? { x: client.x, y: client.y } : null;
}

function versClient(box: { x: number; y: number; width: number; height: number }) {
    const rect = view.game.canvas.getBoundingClientRect();
    const sx = rect.width / view.scale.gameSize.width, sy = rect.height / view.scale.gameSize.height;
    return { x: rect.left + box.x * sx, y: rect.top + box.y * sy, width: box.width * sx, height: box.height * sy };
}

function basDecorSud(): number | null {
    const bas = ready ? view.basDecorSudCanevas() : null;
    return bas === null ? null : versClient({ x: 0, y: bas, width: 0, height: 0 }).y;
}

function grilleEcran() {
    const grille = ready ? view.grilleCanevas() : null;
    if (!grille) return null;
    const { x: gauche, y: haut, width: largeurCase, height: hauteurCase } = versClient(grille);
    return { gauche, haut, largeurCase, hauteurCase };
}

function echelles() {
    if (!ready) return [];
    const rect = view.game.canvas.getBoundingClientRect(), camera = view.cameras.main;
    return view.echellesCanevas().map(({ cle, atlas, largeur, x, y }) => ({
        largeur: largeur * rect.width / camera.width,
        cle, atlas, echelle: Math.max(x * rect.width / camera.width, y * rect.height / camera.height),
        fractionnaire: view.zoomFractionnaire
    }));
}

function meneurEcran(): TilePoint | null {
    if (!ready) return null;
    const leader = view.spriteBoxes().units.find(unit => unit.id === data.presentation?.leader);
    if (!leader) return null;
    const box = versClient(leader);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function terrain(): string[] | null {
    if (!state || state.battle) return null;
    const position = gridPosition(state, data);
    const map = position && data.maps?.[position.mapId];
    return map ? [...map.terrain] : null;
}

function trajet(lieu: string) {
    if (!state || state.battle) return null;
    const route = routeVers(state, data, lieu);
    const position = gridPosition(state, data);
    if (!route || !position) return null;
    let mapId = position.mapId;
    const etapes: { type: 'walk' | 'use_exit'; x: number; y: number }[] = [];
    for (const action of route) {
        if (action.type === 'walk') etapes.push({ type: 'walk', ...action.to });
        else {
            const exit = data.maps?.[mapId]?.exits.find(exit => exit.id === action.id);
            if (!exit) return null;
            etapes.push({ type: 'use_exit', ...exit.at });
            mapId = exit.targetMapId;
        }
    }
    return etapes;
}

function ennemisEcran() {
    if (!ready || !state?.battle) return [];
    const vivants = new Set(state.battle.units.filter(unit => unit.team === 'enemy' && unit.hp > 0).map(unit => unit.id));
    return view.spriteBoxes().units.filter(unit => unit.team === 'enemy' && vivants.has(unit.id))
        .map(unit => ({ id: unit.id, ...versClient(unit.affiche) }));
}

function toucher(point: TilePoint, precis: boolean): void {
    if (!state) return;
    const plan = versCanevas(point);
    if (state.battle) {
        const ennemi = view.ennemiSous(plan.x, plan.y);
        if (ennemi) panel.viserEnnemi(ennemi, state, data);
        return;
    }
    const at = view.caseSous(plan.x, plan.y);
    const leader = view.spriteBoxes().units.find(unit => unit.id === data.presentation?.leader);
    const surMeneur = leader && plan.x >= leader.x && plan.x <= leader.x + leader.width
        && plan.y >= leader.y && plan.y < leader.y + leader.height - 4;
    if (state.puzzle?.kind === 'blocks' && !solved(state.puzzle)) {
        if (!walking && leader) {
            const dir = directionDominante(plan.x - leader.x - leader.width / 2, plan.y - leader.y - leader.height / 2);
            if (dir) moveDirection(dir);
        }
        return;
    }
    const position = gridPosition(state, data);
    const ancre = at && view.ecranDeCase(at);
    const viseCase = ancre && Math.hypot(ancre.x - plan.x, ancre.y - plan.y) <= 4;
    const map = position && data.maps?.[position.mapId];
    if (precis && at && map) {
        arreterTrajet();
        const grille = choixCase.querySelector('div')!;
        grille.replaceChildren();
        const fleches = ['↖', '↑', '↗', '←', '◎', '→', '↙', '↓', '↘'];
        for (const [i, fleche] of fleches.entries()) {
            const x = at.x + i % 3 - 1, y = at.y + Math.floor(i / 3) - 1;
            const bouton = document.createElement('button');
            bouton.textContent = fleche;
            bouton.setAttribute('aria-label', `Case ${x}, ${y}`);
            bouton.disabled = map.terrain[y]?.[x] !== '.';
            bouton.onclick = () => {
                choixCase.close();
                if (peutToucher()) viserCase({ x, y });
            };
            grille.append(bouton);
        }
        view.marquerCase(at, Boolean(cibleCase(state, data, at)), false);
        choixCase.showModal();
        return;
    }
    const murVillage = at && map?.id === repere('village.place')?.mapId && map?.terrain[at.y]?.[at.x] === '#';
    const repereTouche = !viseCase && !surMeneur && !murVillage ? view.repereSous(plan.x, plan.y) : undefined;
    const cible = surMeneur && !viseCase && !murVillage ? position?.at : repereTouche?.at ?? at;
    viserCase(cible, repereTouche?.sortie);
}

function viserCase(cible: TilePoint | null | undefined, sortie?: string): void {
    if (!state) return;
    const ordre = cible && cibleCase(state, data, cible, sortie);
    arreterTrajet();
    view.marquerCase(cible ?? undefined, Boolean(ordre), ordre?.type === 'trajet');
    document.body.dataset.cible = ordre ? 'ok' : 'bloquee';
    if (ordre?.type === 'trajet') void follow(index => ordre.actions[index], false, ordre.actions.length === 1);
    if (ordre?.type === 'contexte') {
        actions.querySelector<HTMLButtonElement>('[data-interagir], [data-rest]')?.click();
    }
}

/** Un nouveau geste contre le même obstacle ne répète pas « Passage fermé. » déjà en dernière ligne (captures du 28/11, parvis). */
function sansRefusRepete(lignes: readonly string[]): readonly string[] {
    return panel.derniere() === 'Passage fermé.' ? lignes.filter(ligne => ligne !== 'Passage fermé.') : lignes;
}

function dispatch(action: GameAction): boolean {
    if (!state) return false;
    const previous = state;
    const start = travelStart ?? performance.now();
    const wasFinished = state.finished;
    const r = step(state, data, action);
    state = r.state;
    const journal = [...narrate(r.events, data), ...r.lines];
    if (state.puzzle?.kind === 'blocks' && (previous.puzzle?.kind !== 'blocks' || action.type === 'push' || action.type === 'reset_puzzle')) {
        annonce.textContent = annonceBlocs(state.puzzle, previous.puzzle?.kind === 'blocks' ? previous.puzzle : undefined,
            action.type === 'push' ? action.dir : undefined);
    } else if (state.puzzle?.kind !== 'blocks') annonce.textContent = '';
    const narrationVillage = estDansVillage(state, data);
    const visible = narrationVillage ? (line: string): boolean => {
        const separateur = line.indexOf(':');
        if (separateur < 0) return true;
        const locuteur = line.slice(0, separateur).trim();
        if (data.speakerIds?.[locuteur] === undefined) return true;
        // Les répliques sont espacées dans le journal. Vérifier le cadre lorsque chacune paraît.
        return Boolean(state && estDansVillage(state, data)
            && (state.party.some(member => member.name === locuteur) || ready && view.locuteursVillage().includes(locuteur)));
    } : undefined;
    if (state === previous) { panel.log(sansRefusRepete(journal), visible); return false; }
    if ((action.type === 'walk' || action.type === 'use_exit') && regionOf(previous.node) === regionOf(data.world.start)) {
        if (noterGeste('move')) {
            const tutoriel = document.querySelector<HTMLDetailsElement>('[data-tutoriel]');
            if (tutoriel) tutoriel.open = false;
        }
    }
    const suivant = state;
    const p = data.presentation;
    const souffle = ready && previous.battle && p && ciblesSouffle(action, r.events, p.leader, p.breath).length > 0;
    if (souffle) {
        // Le vol part de la scène précédente. Le prochain rendu peut le remplacer sans bloquer une commande.
        const numero = String(++numeroSouffle);
        panneau.dataset.souffle = numero;
        const survivants = state.battle?.units.filter(u => u.team === 'enemy' && u.hp > 0).map(u => u.id) ?? [];
        view.render(previous, action, r.events, { fige: false, survivants, impact: () => {
            if (panneau.dataset.souffle !== numero) return;
            delete panneau.dataset.souffle;
            view.render(state, undefined, r.events);
        } });
    } else delete panneau.dataset.souffle;
    const humeur = action.type === 'rest' ? 'sommeil' : r.events.some(event => event.type === 'defeat') ? 'bouderie' : undefined;
    if (ready && !souffle) view.render(suivant, action, r.events);
    panel.log(journal, visible);
    panel.render(suivant, data, humeur);
    if (!wasFinished && suivant.finished) panel.ouvrir('victoire', suivant, data);
    if (ready && !state.battle && gridPosition(previous, data)?.mapId !== gridPosition(state, data)?.mapId) diagnostic.measure(start);
    // Une carte éditée se joue sans toucher à la sauvegarde de la vraie partie.
    if (!etape && !carteJouee) void saveAfter(previous, state, action, queueSave);
    return true;
}

function noterGeste(gesture: TutorialGesture): boolean {
    if (!state || state.tutorial?.includes(gesture)) return false;
    state = { ...state, tutorial: [...state.tutorial ?? [], gesture] };
    return true;
}

function terminerGeste(gesture: TutorialGesture): void {
    if (!state || regionOf(state.node) !== regionOf(data.world.start) || !noterGeste(gesture)) return;
    const check = document.querySelector<HTMLInputElement>(`[data-tutoriel] [data-geste="${gesture}"] input`);
    if (check) check.checked = true;
    void queueSave(serialize(state));
}

function queueSave(snapshot: string, nouvellePartie = false): Promise<boolean> {
    const version = ++saveVersion;
    const partie = state;
    derniereSauvegarde = undefined;
    document.body.dataset.sauvegarde = 'en-cours';
    const write = pending.then(async () => {
        if (carteJouee) return writeSave(snapshot, cleSauvegarde);
        if (contenuAutorise === undefined) return false;
        let ok = await writeSave(snapshot, cleSauvegarde, contenuAutorise);
        if (!ok && nouvellePartie) {
            const actuel = await lireEmplacement(cleSauvegarde);
            if (actuel !== undefined && actuel !== contenuAutorise &&
                (actuel === null || confirm('La sauvegarde a changé. La remplacer par la nouvelle partie ?'))) {
                ok = await writeSave(snapshot, cleSauvegarde, actuel);
            }
        }
        if (ok) contenuAutorise = snapshot;
        return ok;
    });
    pending = write.then(ok => {
        if (version !== saveVersion) return;
        document.body.dataset.sauvegarde = ok ? 'ok' : 'indisponible';
        panel.saveStatus(ok);
        if (ok) {
            derniereSauvegarde = partie;
            verifierMiseAJour?.();
        }
    });
    return write;
}

function lancerIntroduction(): void {
    if (walking) return;
    if (etape || !data.onboarding) { restart(); return; }
    const { title, lines, skip } = data.onboarding.intro;
    intro.querySelector('h2')!.textContent = title;
    const texte = intro.querySelector('[data-intro-texte]')!;
    texte.replaceChildren(...lines.map(line => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
    }));
    const passer = intro.querySelector('button')!;
    passer.textContent = skip;
    difficulte.value = 'story';
    intro.showModal();
    passer.focus();
}

intro.querySelector('button')!.addEventListener('click', () => { intro.close(); });
intro.addEventListener('close', () => {
    restart();
    document.querySelector<HTMLElement>('#actions button')?.focus();
});

function restart(): void {
    if (walking) return;
    panel.resetDraft();
    delete document.body.dataset.cible;
    if (ready) view.marquerCase();
    const choix = difficulte.value;
    state = startGame(true, choix === 'discovery' || choix === 'tactical' ? choix : 'story');
    annonce.textContent = '';
    if (!etape) void queueSave(serialize(state), true);
    panel.log(['Nouvelle partie.', data.nodes[state.node]?.name ?? state.node]);
    draw();
}

function placerRejeu(): void {
    if (!variante) return;
    const fiche = document.querySelector('#fiche');
    const details = variante.deplier && fiche?.querySelector('details');
    if (details) details.open = true;
    const cadre = params.get('voir');
    if (cadre) {
        const support = fiche?.hasAttribute('hidden') ? actions : fiche;
        const image = Array.from(support?.querySelectorAll<HTMLElement>('[data-sprite]') ?? [])
            .find(element => element.dataset.sprite === cadre);
        image?.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
}

async function boot(): Promise<void> {
    // Rien n'est rendu ni mesuré avant la police embarquée (métriques identiques partout, 25/11).
    await policesPretes();
    configure(options);
    const title = document.querySelector<HTMLElement>('#titre')!;
    const start = document.querySelector<HTMLButtonElement>('#jouer')!;
    const resume = document.querySelector<HTMLButtonElement>('#continuer')!;

    if (variante && etape) {
        const { pose } = variante;
        const replay = preparerRejeuVisuel(variante, data);
        state = replay.state;
        const horsChamp = etape === 'dialogue' && params.get('hors-champ') === '1';
        const position = horsChamp ? gridPosition(state, data) : undefined;
        // Rejeu de cadrage : placer le meneur au sud-est, loin de l'appel d'Églantine.
        if (position) state = { ...state, grid: { ...position, at: { x: 29, y: 22 } } };
        const animation = replay.animation;
        if (animation) {
            montrerRejeu = () => {
                view.rejouer(animation.direction, () => {
                    if (animation.depart) view.render(animation.depart);
                    view.etapeTrajet = animation.etapeTrajet;
                    try { view.render(replay.state, animation.action, animation.events); }
                    finally { view.etapeTrajet = 0; }
                });
                document.querySelector('#jeu')?.setAttribute('data-rejeu-anime', animation.pose);
            };
        }
        if (etape === 'foret') panel.log(replay.lines.slice(-40));
        draw();
        if (pose === 'sommeil') panel.render(state, data, 'sommeil');
        if (variante.emotion === 'bouderie') panel.render(state, data, 'bouderie');
        if (variante.emotion === 'colere') {
            actions.querySelector<HTMLButtonElement>('[data-cmd="skills"]')?.click();
            const skill = Array.from(actions.querySelectorAll<HTMLButtonElement>('[data-skill]'))
                .find(button => button.dataset.skill === data.presentation?.breath);
            skill?.click();
        }
        if (variante.fiche) panel.ouvrir(variante.fiche, state, data);
        if (params.get('rejeu') === 'menu') document.querySelector<HTMLButtonElement>('#ouvrir-menus')?.click();
        if (ready && montrerRejeu) montrerRejeu();
        switch (etape) {
            case 'inventaire': case 'carte':
                panel.ouvrir(etape, state, data);
                break;
            case 'dialogue': {
                const instant = state;
                dialogueRejeu = () => {
                    if (horsChamp) {
                        const { event } = currentDialogue(instant, data);
                        if (event?.kind === 'talk' && event.speaker) vueAvantDialogue = view.locuteurDansLaVue(event.speaker);
                    }
                    panel.ouvrir('dialogue', instant, data);
                };
                break;
            }
            case 'victoire':
                if (!pose && !variante.fiche) panel.ouvrir(etape, state, data);
                break;
            case 'aubepin': {
                // Rejeu de mesure (25/11) : toute page à choix tirée des données s'ouvre par son identifiant.
                const pages = Object.entries(data.nodes).flatMap(([lieu, n]) => (n.questEvents ?? [])
                    .filter(e => e.event.kind === 'talk' && e.event.choices?.length).map(e => [e.id, lieu] as const));
                document.querySelector('#jeu')?.setAttribute('data-pages-choix', pages.map(([id]) => id).join(' '));
                const page = pages.find(([id]) => id === params.get('evenement'));
                if (page) {
                    state = { ...state, node: page[1], activeQuestEvent: page[0] };
                    delete state.grid;
                }
                const instant = state;
                dialogueRejeu = () => {
                    panel.ouvrir('dialogue', instant, data);
                    const portraits = portraitsDialogue(data), force = params.get('portrait');
                    document.querySelector('#jeu')?.setAttribute('data-portraits-dialogue', portraits.join(' '));
                    if (force && portraits.includes(force)) {
                        document.querySelector('.dialogue > .portrait-dialogue')?.replaceChildren(portraitImage(force, force));
                    }
                };
                break;
            }
            case 'dialogue-pestouille': {
                const expressive = repliqueExpressive(state, data);
                const { event } = currentDialogue(state, data);
                const joie = variante.emotion === 'joie' && event?.kind === 'talk'
                    ? event.lines.findIndex((line, index) => index > expressive && /^Pestouille\s*:/u.test(line)
                        && (data.dialogueTones?.[line] ?? 'joie') === 'joie') : -1;
                const instant = state;
                dialogueRejeu = () => { panel.ouvrir('dialogue', instant, data, undefined, undefined, joie < 0 ? expressive : joie); };
                break;
            }
            case 'souffle':
                if (replay.action) {
                    view.reduced = true;
                    souffleFige = { action: replay.action, events: step(state, data, replay.action).events };
                }
                break;
            case 'recrutement': {
                const action = replay.action;
                panel.ouvrir(etape, state, data, replay.cible, action ? () => { apply(action); } : undefined);
                break;
            }
            default: break;
        }
        if (ready) placerRejeu();
    } else if (carteJouee) {
        // « Jouer » de l'éditeur : la partie démarre tout de suite sur la carte éditée, sans écran titre.
        state = startGame();
        panel.log([`Carte « ${carteJouee.nom} » chargée.`]);
        draw();
        document.querySelector<HTMLElement>('#actions button')?.focus();
    } else {
        if (carteRefusee) panel.log([`Carte refusée : ${carteRefusee}.`]);
        // Écran titre de la planche (Elements 03, 25/11) : forêt en fond, logo, les quatre héros avec ruban et emblème.
        const fond = spriteImage('fond-foret');
        fond.classList.add('fond-titre');
        // Le cadre a la taille de l'écran titre et rogne le fond agrandi : l'écran titre ne défile jamais.
        const cadreFond = document.createElement('div');
        cadreFond.className = 'cadre-fond-titre';
        cadreFond.append(fond);
        title.prepend(cadreFond);
        // A2 : le fond couvre l'écran titre à un facteur entier (px CSS par px de l'atlas), arrondi au-dessus.
        const [largeurFond, hauteurFond] = fond.style.aspectRatio.split('/').map(Number);
        const caler = (): void => {
            const r = title.getBoundingClientRect();
            if (!largeurFond || !hauteurFond || !r.width) return;
            fond.style.width = `${Math.ceil(Math.max(r.width / largeurFond, r.height / hauteurFond) - 1e-3) * largeurFond}px`;
        };
        new ResizeObserver(caler).observe(title);
        caler();
        document.querySelector('#embleme')?.append(spriteImage('logo', document.title));
        const frame = spriteImage('case-inventaire');
        frame.classList.add('cadre');
        title.querySelector('.rangee')?.prepend(frame);
        document.querySelector('#portraits')?.append(...Object.entries(data.heroes).flatMap(([id, hero]) => {
            if (!heroArt(id)) return [];
            const carte = document.createElement('figure');
            carte.className = 'carte-heros';
            carte.append(spriteImage(`${id}-carte`, hero.name));
            // La flamme de Pestouille, sur son disque sombre, ne survit pas au détourage de la carte : découpée à part,
            // elle reprend sa place sous le ruban (même échelle que la planche).
            if (id === data.presentation?.leader) carte.append(spriteImage(`${id}-embleme`));
            return [carte];
        }));
        const message = title.querySelector<HTMLElement>('[role="alert"]')!;
        const saved = await lireEmplacement(cleSauvegarde);
        resume.disabled = saved === null;
        if (saved === undefined) message.textContent = reprendre(saved, data).message;
        title.hidden = false;
        start.addEventListener('click', () => {
            resume.disabled = start.disabled = true;
            void autoriserPartie(cleSauvegarde, confirm).then(contenu => {
                resume.disabled = start.disabled = false;
                if (contenu === undefined) {
                    message.textContent = 'Partie non démarrée. Vérifie la sauvegarde avant de recommencer.';
                    start.focus();
                    return;
                }
                contenuAutorise = contenu;
                title.hidden = true;
                lancerIntroduction();
            });
        });
        resume.addEventListener('click', () => {
            resume.disabled = start.disabled = true;
            void lireEmplacement(cleSauvegarde).then(snapshot => {
                const result = reprendre(snapshot, data);
                if (!result.state) {
                    message.textContent = result.message;
                    resume.disabled = start.disabled = false;
                    resume.focus();
                    return;
                }
                contenuAutorise = snapshot;
                state = result.state;
                if (state.puzzle?.kind === 'blocks') annonce.textContent = annonceBlocs(state.puzzle);
                panel.log([result.message]);
                title.hidden = true;
                draw();
                document.querySelector<HTMLElement>('#actions button')?.focus();
            });
        });
    }
    startRenderer(view);
}

window.__cadresVisibles = instantane =>
    cadresVisibles(document, ready && visibleDansLaFenetre(view.game.canvas) ? view.visibleFrames(instantane) : []);

Object.defineProperty(window, '__PESTOUILLE_RPG_TEST__', { value: Object.freeze({
    souffle: () => ready ? view.etatSouffle() : [],
    largeurLogique: WIDTH, sprites: () => ready ? view.visibleSprites() : [], textes: () => [],
    tuilesTemple: () => ready ? view.tuilesTemple() : [],
    boites: () => ready ? view.spriteBoxes() : null,
    animations: () => structuredClone(animationChecks), camera: () => ready ? view.cameraPosition() : null,
    carte: () => carteJouee && state ? { ...carteJouee, terrain: data.maps?.[carteJouee.base]?.terrain ?? [],
        carteCourante: gridPosition(state, data)?.mapId ?? null, pret: ready } : null,
    carteRefusee: () => carteRefusee ?? null,
    pixelsVillage: () => ready ? view.pixelsVillage().map(m => ({ ...m, ...versClient(m) })) : [],
    locuteursVillage: () => ready ? view.locuteursVillage().map(nom => nom.toLowerCase().replace('églantine', 'eglantine')) : [],
    locuteurDansLaVue: (locuteur: string) => ready ? view.locuteurDansLaVue(locuteur) : null,
    vueAvantDialogue: () => vueAvantDialogue,
    textureExiste: (cle: string) => ready && view.textureExiste(cle),
    grilleEcran, basDecorSud, echelles,
    caseEcran, meneurEcran, etatCamera: () => view.etatCamera(), repere, terrain, trajet, ennemisEcran,
    /** Ce qui empêche un toucher d'agir (lecture seule, pour les diagnostics des tests). */
    bloqueurs: () => Object.entries({ partie: !state, pret: !ready, cinematique: intro.open, fiche: panel.ficheOuverte, menu: panel.menuOuvert, souffle: Boolean(souffleFige) }).filter(([, v]) => v).map(([k]) => k)
}) });

function moveDirection(dir: Dir): boolean {
    if (!state || !peutToucher() || walking) return false;
    const action = commandeDirection(state, data, dir);
    if (!action) return false;
    apply(action);
    return true;
}

document.addEventListener('keydown', event => {
    if (choixCase.open) return;
    if (event.key === 'Escape' && (panel.fermerFiche() || panel.fermerMenu())) { event.preventDefault(); return; }
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    const dir = directionPour(options, event.key);
    if (dir && moveDirection(dir)) event.preventDefault();
});
function proposerPleinEcran(event: PointerEvent): void {
    if (event.pointerType !== 'touch' || !state || intro.open) return;
    document.removeEventListener('pointerup', proposerPleinEcran, true);
    if (document.fullscreenElement) return;
    const racine: { requestFullscreen?: () => Promise<void> } = document.documentElement;
    void racine.requestFullscreen?.().catch(() => {});
}

document.addEventListener('pointerup', proposerPleinEcran, { capture: true });
brancherManette(moveDirection);
brancherGestes(scene, peutToucher, toucher, glisser);
void boot();
