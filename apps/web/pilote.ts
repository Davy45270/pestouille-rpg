// Éditeur tactile des cartes d'exploration : cartes générées (Sturgeon, content/cartes-generees/), édition case par
// case, export et import Tiled (.tmj), et « Jouer » qui lance la partie sur la carte éditée (?carte=, encodée en utf-8).
import { appliquerCarte, carteEditable, playableTiledMaps, recalerReliefVillage, type CarteEditable } from '@pestouille/content/game-data';
import { assetUrl } from '@pestouille/renderer-phaser/sprites';
import { FICHIER_TUILES, lireCarteImportee } from './carte-import';
import { encoderCarte } from './carte-url';
import tableVillage from '../../assets/cartes/tuiles-village.json';
import generees from './pilote-cartes.json';
import { data } from './content';
import './pilote.css';
import { suivreLesMisesAJour } from './mise-a-jour';

// L'éditeur reste sous le service worker du jeu (avant : registerSW.js injecté dans pilote.html aussi).
void suivreLesMisesAJour().catch(() => { /* Service worker refusé. */ });

const BASE = 'village_lucioles_overworld';
const CASE = 44;                                   // cible tactile : 44 px au moins
interface Choix { nom: string; graine?: number; lignes: readonly string[] }

// Relief des cartes générées (index léger écrit par tools/cartes/sturgeon.py à côté des .tmj).
const choix: Choix[] = [
    ...(generees as { nom: string; graine: number; lignes: string[] }[]).map(({ nom, graine, lignes }) => ({ nom, graine, lignes: recalerReliefVillage(BASE, lignes) })),
    { nom: 'Village des Lucioles — carte d’origine', lignes: carteEditable(BASE).lignes }
];

const toile = document.querySelector<HTMLCanvasElement>('#toile')!;
const ctx = toile.getContext('2d')!;
const liste = document.querySelector<HTMLSelectElement>('#carte')!;
const message = document.querySelector<HTMLElement>('#message')!;
const grille = document.querySelector<HTMLElement>('#grille')!;
const tuiles = new Image();
tuiles.src = assetUrl('cartes/tuiles-village.png');
const gid: Record<string, number> = { '.': tableVillage.gids.herbe, '-': tableVillage.gids.pave, '#': tableVillage.gids.roche };

let generation = 0, lecture = 0;
let courant: Choix = choix[0]!;
let carte: CarteEditable = carteEditable(BASE);
let lignes: string[] = [];
let pinceau = '.';
const historique: string[][] = [];

function dessiner(): void {
    const h = lignes.length, w = lignes[0]?.length ?? 0;
    toile.width = w * CASE; toile.height = h * CASE;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = lignes[y]![x]!;
        if (tuiles.complete && tuiles.naturalWidth) ctx.drawImage(tuiles, ((gid[c] ?? 1) - 1) * 16, 0, 16, 16, x * CASE, y * CASE, CASE, CASE);
        else { ctx.fillStyle = c === '#' ? '#3d5a3a' : c === '-' ? '#c9a46a' : '#7fb069'; ctx.fillRect(x * CASE, y * CASE, CASE, CASE); }
        if (carte.fixe[y]![x] !== ',') {
            ctx.fillStyle = 'rgba(19, 31, 51, .35)'; ctx.fillRect(x * CASE, y * CASE, CASE, CASE);
            ctx.strokeStyle = 'rgba(244, 236, 216, .35)'; ctx.beginPath();
            ctx.moveTo(x * CASE, y * CASE + CASE); ctx.lineTo(x * CASE + CASE, y * CASE); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0, 0, 0, .25)'; ctx.strokeRect(x * CASE + .5, y * CASE + .5, CASE - 1, CASE - 1);
    }
}

function charger(i: number): void {
    generation++;
    courant = choix[i]!;
    carte = carteEditable(BASE);
    lignes = [...courant.lignes];
    historique.length = 0;
    message.textContent = '';
    dessiner();
    const arrivee = data.maps?.[BASE]?.spawn ?? { x: 0, y: 0 };
    grille.scrollTo({ left: arrivee.x * CASE - grille.clientWidth / 2, top: arrivee.y * CASE - grille.clientHeight / 2 });
}

toile.addEventListener('click', event => {
    const r = toile.getBoundingClientRect();
    const x = Math.floor((event.clientX - r.left) / CASE), y = Math.floor((event.clientY - r.top) / CASE);
    const ligne = lignes[y];
    if (!ligne || x < 0 || x >= ligne.length || carte.fixe[y]![x] !== ',' || ligne[x] === pinceau) return;
    historique.push([...lignes]);
    lignes[y] = ligne.slice(0, x) + pinceau + ligne.slice(x + 1);
    dessiner();
});
for (const bouton of document.querySelectorAll<HTMLButtonElement>('.outils button[data-t]')) {
    bouton.addEventListener('click', () => {
        pinceau = bouton.dataset.t ?? '.';
        for (const autre of document.querySelectorAll('.outils button[data-t]')) autre.setAttribute('aria-pressed', String(autre === bouton));
    });
}
document.querySelector('#annuler')!.addEventListener('click', () => { const avant = historique.pop(); if (avant) { lignes = avant; dessiner(); } });
liste.addEventListener('change', () => { charger(Number(liste.value)); });

const retouchee = (): string => historique.length ? `${courant.nom} (retouchée)` : courant.nom;
/** Le moteur du jeu juge la carte avant de partir : une carte injouable n'est jamais lancée. */
function juger(): ReturnType<typeof appliquerCarte> | undefined {
    try { return appliquerCarte(data, { nom: retouchee(), base: BASE, lignes }); }
    catch (erreur) { message.textContent = `Carte refusée : ${erreur instanceof Error ? erreur.message : String(erreur)}.`; return undefined; }
}

document.querySelector('#jouer-carte')!.addEventListener('click', () => {
    if (!juger()) return;
    const code = encoderCarte({ nom: retouchee(), base: BASE, versionRelief: 2, ...(courant.graine === undefined ? {} : { graine: courant.graine }), lignes });
    location.href = `./?carte=${code}`;
});

document.querySelector('#exporter')!.addEventListener('click', () => {
    const jugee = juger();
    if (!jugee) return;
    const exportee = jugee.tiled[BASE]!;
    // Le format portable de l'éditeur transporte le relief et les repères avec une seule image.
    const [sol, collisions, reperes] = exportee.layers;
    const premier = playableTiledMaps[data.mapLocations!['forest.entry']!.mapId]!.tilesets[0];
    const tmj = { ...exportee, tilesets: [{ ...premier, image: FICHIER_TUILES }],
        layers: [{ ...sol, data: lignes.join('').split('').map(c => c === '#' ? 3 : c === '-' ? 2 : 1) },
            collisions, { ...reperes, objects: reperes.objects.filter(o => o.type !== 'pnj') }],
        properties: [
        { name: 'base', type: 'string', value: BASE }, { name: 'nom', type: 'string', value: retouchee() },
        { name: 'versionRelief', type: 'int', value: 2 },
        ...(courant.graine === undefined ? [] : [{ name: 'graine', type: 'int', value: courant.graine }])] };
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(new Blob([JSON.stringify(tmj, null, 1)], { type: 'application/json' }));
    lien.download = `${retouchee().normalize('NFD').replace(/[^a-z0-9]+/giu, '-').replace(/^-|-$/gu, '').toLowerCase()}.tmj`;
    lien.click();
    URL.revokeObjectURL(lien.href);
    lien.href = assetUrl(`cartes/${FICHIER_TUILES}`);
    lien.download = FICHIER_TUILES;
    lien.click();
});

async function importer(champ: HTMLInputElement): Promise<void> {
    const fichier = champ.files?.[0];
    champ.value = '';
    if (!fichier) return;
    const selection = generation, jeton = ++lecture;
    try {
        const importee = await lireCarteImportee(fichier, BASE, data);
        if (jeton !== lecture || selection !== generation) return;
        historique.length = 0;
        courant = importee;
        lignes = importee.lignes;
        message.textContent = `Carte importée : ${fichier.name}.`;
        dessiner();
    } catch (erreur) {
        if (jeton !== lecture || selection !== generation) return;
        message.textContent = `Import impossible : ${erreur instanceof Error ? erreur.message : String(erreur)}.`;
    } finally {
        if (jeton === lecture && selection !== generation) message.textContent = 'Import abandonné : la carte sélectionnée a changé pendant la lecture.';
    }
}
const champImport = document.querySelector<HTMLInputElement>('#importer')!;
champImport.addEventListener('change', () => { void importer(champImport); });

// Crochet de lecture pour les tests de bout en bout : relief courant et masque des cases fixes.
Object.defineProperty(window, '__EDITEUR__', { value: Object.freeze({ lignes: () => [...lignes], fixe: () => [...carte.fixe] }) });

choix.forEach((c, i) => { liste.add(new Option(c.nom, String(i))); });
tuiles.addEventListener('load', dessiner);
charger(0);
addEventListener('resize', dessiner);
