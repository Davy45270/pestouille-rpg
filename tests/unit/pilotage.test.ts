import { gridRoute, newGame, type TilePoint } from '@pestouille/engine';
import { expect, it } from 'vitest';
import { cibleCase, routeVers } from '../../apps/web/pilotage';
import { data } from './slice-bot';

const initial = newGame(data, 'pilotage', 'slice-1.1');
const mapId = data.mapLocations![data.world.start]!.mapId;
const map = data.maps![mapId]!;
const state = { ...initial, grid: { mapId, at: map.spawn } };

const cle = (p: TilePoint) => `${p.x},${p.y}`;
const interdits = new Set([
    ...Object.values(data.mapLocations!).filter(l => l.mapId === mapId).map(l => l.at),
    ...map.exits.map(e => e.at)
].map(cle));

function distance(goal: TilePoint): number | undefined {
    let front = [map.spawn];
    const vus = new Set([cle(map.spawn)]);
    for (let longueur = 0; front.length; longueur++) {
        if (front.some(p => cle(p) === cle(goal))) return longueur;
        const suivant: TilePoint[] = [];
        for (const { x, y } of front) {
            for (const p of [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }]) {
                const id = cle(p);
                if (vus.has(id) || interdits.has(id) || map.terrain[p.y]?.[p.x] !== '.') continue;
                vus.add(id);
                suivant.push(p);
            }
        }
        front = suivant;
    }
    return undefined;
}

it('emprunte un plus court chemin libre, sans passer par les repères ni les sorties', () => {
    for (const to of [{ x: 19, y: 13 }, { x: 17, y: 11 }, { x: 14, y: 11 }]) {
        const result = cibleCase(state, data, to);
        expect(result?.type).toBe('trajet');
        if (result?.type !== 'trajet') continue;
        expect(result.actions).toHaveLength(distance(to)!);
        let at = map.spawn;
        for (const action of result.actions) {
            expect(action.type).toBe('walk');
            if (action.type !== 'walk') continue;
            expect(Math.abs(action.to.x - at.x) + Math.abs(action.to.y - at.y)).toBe(1);
            expect(interdits.has(cle(action.to))).toBe(false);
            at = action.to;
        }
        expect(at).toEqual(to);
    }
});

it('reprend le trajet du moteur pour un lieu et refuse les cases hors carte', () => {
    // Toucher le lieu où le groupe se trouve au sens du monde (la place, à une case) : on y pose le pied.
    const place = data.mapLocations!['village.place']!.at;
    expect(cibleCase(state, data, place)).toEqual({ type: 'trajet', actions: [{ type: 'walk', to: place }] });
    const lieu = 'village.inn';
    expect(cibleCase(state, data, data.mapLocations![lieu]!.at)).toEqual({ type: 'trajet', actions: gridRoute(state, data, lieu) });
    expect(cibleCase(state, data, { x: -1, y: 0 })).toBeUndefined();
    expect(cibleCase(state, data, map.spawn)).toEqual({ type: 'contexte' });
});

it('distingue la visite d’une porte et le franchissement de son téléporteur', () => {
    const porte = data.mapLocations!['village.forest_gate']!.at;
    const sortie = map.exits.find(e => cle(e.at) === cle(porte))!;
    const visite = cibleCase(state, data, porte);
    expect(visite?.type).toBe('trajet');
    if (visite?.type !== 'trajet') return;
    const passer = { type: 'use_exit', id: sortie.id };
    expect(cibleCase(state, data, porte, sortie.id)).toEqual({ type: 'trajet', actions: [...visite.actions, passer] });
    expect(cibleCase({ ...state, grid: { mapId, at: porte } }, data, porte)).toEqual({ type: 'trajet', actions: [passer] });
});

it('toucher la case du lieu où l’on se tient déjà, quand un combat y attend au contact : on y marche', () => {
    const foret = data.maps!['foret_murmures_overworld']!;
    const entree = data.mapLocations!['forest.entry']!.at;
    const arrivee = { ...initial, node: 'forest.entry', flags: [...initial.flags], grid: { mapId: foret.id, at: foret.arrival ?? foret.spawn } };
    const ordre = cibleCase(arrivee, data, entree);
    expect(ordre?.type).toBe('trajet');
    if (ordre?.type === 'trajet') expect(ordre.actions.at(-1)).toEqual({ type: 'walk', to: entree });
    expect(routeVers(arrivee, data, 'forest.entry')).toEqual(ordre?.type === 'trajet' ? ordre.actions : undefined);
});

it('trouve un trajet direct depuis l’arrivée vers chaque lieu du village d’origine', () => {
    for (const [id, lieu] of Object.entries(data.mapLocations!)) {
        if (lieu.mapId !== mapId) continue;
        const cible = cibleCase({ ...state, grid: { mapId, at: map.arrival ?? map.spawn } }, data, lieu.at);
        expect(cible?.type, id).toBe('trajet');
        if (cible?.type === 'trajet') expect(cible.actions.at(-1), id).toEqual({ type: 'walk', to: lieu.at });
    }
});
