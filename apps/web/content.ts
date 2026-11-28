// Contenu du jeu, embarqué au build (import.meta.glob) : rien n'est demandé au réseau en jeu (T22).
import { appliquerCarte, buildGameData, playableTiledMaps as tiledOrigine, recalerReliefVillage, type Scene } from '@pestouille/content/game-data';
import { decoderCarte } from './carte-url';
import type { ContentBundle } from '@pestouille/content';
import type { GameData } from '@pestouille/engine';
import scene from '../../content/scenes/first_flame.json';
import world from '../../content/world/first_flame.json';

const files = import.meta.glob<unknown>(
    '../../content/{creatures,skills,items,jobs,encounters,quests,bosses}/*.json',
    { eager: true, import: 'default' }
);
const kind = (k: string): unknown[] => Object.keys(files).filter(p => p.startsWith(`../../content/${k}/`)).sort().map(p => files[p]);

export const bundle: ContentBundle = {
    creatures: kind('creatures'), skills: kind('skills'), items: kind('items'), jobs: kind('jobs'),
    encounters: kind('encounters'), quests: kind('quests'), bosses: kind('bosses')
};
const origine: GameData = buildGameData(bundle, scene as unknown as Scene, world);

// « Jouer » de l'éditeur de cartes : ?carte=<base64url> remplace le relief de sa carte de base. Le moteur juge la carte
// (appliquerCarte) ; refusée, la partie garde la carte d'origine et le motif est affiché.
function carteDemandee(): { data: GameData; tiled: typeof tiledOrigine; carte?: { nom: string; base: string }; refus?: string } {
    // Hors navigateur (tests unitaires sous Node), pas d'adresse : le contenu d'origine.
    const code = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('carte');
    if (code === null) return { data: origine, tiled: tiledOrigine };
    try {
        const carte = decoderCarte(code);
        if (!carte) throw new Error('adresse de carte illisible');
        const historique = carte.versionRelief === undefined && tiledOrigine[carte.base]?.tilesets[0].name === 'village-sol';
        const r = appliquerCarte(origine, historique ? { ...carte, lignes: recalerReliefVillage(carte.base, carte.lignes) } : carte);
        return { ...r, carte: { nom: carte.nom, base: carte.base } };
    } catch (erreur) {
        return { data: origine, tiled: tiledOrigine, refus: erreur instanceof Error ? erreur.message : String(erreur) };
    }
}
const choix = carteDemandee();
export const data: GameData = choix.data;
export const playableTiledMaps = choix.tiled;
export const carteJouee = choix.carte;
export const carteRefusee = choix.refus;
