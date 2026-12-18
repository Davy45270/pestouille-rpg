import { expect, it } from 'vitest';
import { deserialize, maxStats, newGame, serialize, step, xpForLevel } from '@pestouille/engine';
import { data, partyCommands, playSlice } from './slice-bot';
import { saveAfter } from '../../apps/web/sauvegarde';

it.each(['slice-1.1', 'v1.0'] as const)('le dispensaire échange une herbe et persiste le solde en %s', async version => {
    const depart = newGame(data, 'marché', version);
    const achat = { type: 'buy', itemId: 'healing_herb' } as const;
    const vente = { type: 'sell', itemId: achat.itemId } as const;
    expect(step(depart, data, vente).state).toBe(depart);
    const s = step(depart, data, { type: 'move', to: 'village.clinic' }).state;
    expect(s.node).toBe('village.clinic');
    expect(step(s, data, achat).state).toBe(s);
    expect(step(s, data, { ...achat, itemId: 'root_key' }).state).toBe(s);
    const avant = serialize(s);
    const vendu = step(s, data, vente).state;
    expect(vendu).toMatchObject({ gold: 15, inventory: { healing_herb: 2 } });
    expect(serialize(s)).toBe(avant);
    let texte = '';
    await saveAfter(s, vendu, vente, snapshot => { texte = snapshot; return Promise.resolve(true); });
    const reprise = deserialize(texte, data);
    expect(step(reprise, data, achat).state).toEqual(s);
    const plein = { ...reprise, inventory: { healing_herb: 99 } };
    expect(step(plein, data, achat).state).toBe(plein);
    const loin = { ...reprise, grid: data.mapLocations!['village.place']! };
    expect(step(loin, data, achat).state).toBe(loin);
});

it('au camp le Moussin évolue sur demande, garde son identité et conserve son historique', () => {
    const { state } = playSlice('graine-1');
    const m = state.reserve.find(r => r.definitionId === 'mossling')!;
    const pret = { ...m, level: 13, xp: xpForLevel(13), affinity: 55, hp: 19, mp: 4 };
    const action = { type: 'evolve', memberId: m.id, targetId: 'groveguard' } as const;
    const camp = { ...state, node: 'forest.camp', grid: data.mapLocations!['forest.camp']!, reserve: [pret] };
    for (const refuse of [
        { ...camp, node: 'village.place' },
        { ...camp, reserve: [{ ...pret, affinity: 54 }] },
        { ...camp, reserve: [{ ...pret, level: 12 }] }
    ]) expect(step(refuse, data, action).state).toBe(refuse);
    const apres = step(camp, data, action).state;
    expect(camp.reserve[0]!.definitionId).toBe('mossling');
    const reprise = deserialize(serialize(apres), data);
    expect(reprise.reserve[0]).toMatchObject({ id: m.id, definitionId: action.targetId, hp: 19, mp: 4, affinity: 55,
        history: [{ from: 'mossling', to: 'groveguard', level: 13 }] });
    expect(maxStats(data, reprise.reserve[0]!).hp).toBe(88);
    expect(reprise.bestiary).toEqual(expect.arrayContaining(['mossling', 'groveguard']));
    expect(step(reprise, data, action).state).toBe(reprise);
});

it.each([[50, 55], [55, 60], [98, 100]] as const)('la victoire fait progresser l’affinité de %i à %i', (avant, apres) => {
    const s = newGame(data, 'affinité');
    const { state } = playSlice('graine-1');
    const m = state.reserve.find(r => r.definitionId === 'mossling')!;
    s.party.push({ ...m, affinity: avant });
    let partie = s;
    for (const to of ['village.forest_gate', 'forest.entry']) partie = step(partie, data, { type: 'move', to }).state;
    for (const u of partie.battle!.units) if (u.team === 'enemy') u.hp = 1;
    const suite = step(partie, data, { type: 'battle', commands: [
        { type: 'attack', actorId: 'pestouille', targetId: 'mossling-1' },
        { type: 'attack', actorId: m.id, targetId: 'flameling-2' }
    ] }).state;
    expect(suite.rewardedEncounters).toContain('forest_intro');
    expect(deserialize(serialize(suite), data).party[1]).toMatchObject({ affinity: apres });
});

it.each([{ affinity: 101 }, { affinity: -1 }, { history: [{}] }])('refuse une progression de créature incohérente %j', erreur => {
    const { state } = playSlice('graine-1');
    Object.assign(state.reserve[0]!, erreur);
    expect(() => deserialize(serialize(state), data)).toThrow('invalide');
});

it('au camp un actif évolue après acquisition du drapeau et consomme l’objet requis', () => {
    const { state } = playSlice('graine-1');
    const m = state.reserve.find(r => r.definitionId === 'mossling')!;
    const camp = { ...state, node: 'forest.camp', reserve: [{ ...m, level: 13, xp: xpForLevel(13), affinity: 55 }] };
    const actif = step(camp, data, { type: 'swap', activeId: 'nox', reserveId: m.id }).state;
    const source = data.species!.mossling!;
    const branche = { ...source.evolutions[0]!, questFlag: 'accord', requiredItem: 'healing_herb' };
    const jeu = { ...data, species: { ...data.species, mossling: { ...source, evolutions: [branche] } } };
    const action = { type: 'evolve', memberId: m.id, targetId: branche.targetId } as const;
    const pret = { ...actif, inventory: { healing_herb: 2 }, flags: [...actif.flags, 'accord'] };
    for (const refuse of [{ ...pret, flags: actif.flags }, { ...pret, inventory: {} }]) {
        expect(step(refuse, jeu, action).state).toBe(refuse);
    }
    const suite = deserialize(serialize(step(pret, jeu, action).state), jeu);
    expect(suite.party.find(a => a.id === m.id)).toMatchObject({ definitionId: 'groveguard',
        history: [{ from: 'mossling', to: 'groveguard', level: 13 }] });
    expect(suite.inventory.healing_herb).toBe(1);
    expect(pret.inventory.healing_herb).toBe(2);
});

it.each(['hp', 'mp'] as const)('refuse une réserve au-delà des maxima de recrutement et de progression (%s)', key => {
    const { state } = playSlice('graine-1');
    const m = state.reserve[0]!;
    m[key] = Math.max(maxStats(data, m)[key], m.creature!.stats[key]) + 1;
    expect(() => deserialize(serialize(state), data)).toThrow('invalide');
});

// La campagne publiée ne fournit pas encore assez d’XP. Prolonger le camp uniquement
// dans cette fixture avec des rencontres distinctes, chacune au barème de la mare.
it('un Moussin recruté franchit les deux seuils par les victoires sans injection de niveau ni d’affinité', () => {
    const { state } = playSlice('graine-1');
    const m = state.reserve.find(r => r.definitionId === 'mossling')!;
    const jeu = structuredClone(data);
    const camp = 'forest.camp';
    const combat = jeu.encounters.veille_des_spores!;
    const nombre = Math.ceil((xpForLevel(13) - m.xp) / combat.xp);
    jeu.nodes[camp]!.questEvents = Array.from({ length: nombre }, (_, i) => {
        const id = `entrainement_${i}`;
        jeu.encounters[id] = combat;
        return { id, questId: state.quest.questId, requiresInteraction: true, event: { kind: 'battle', encounter: id } };
    });
    let s = step({ ...state, node: camp }, jeu, { type: 'swap', activeId: 'nox', reserveId: m.id }).state;
    const evolution = { type: 'evolve', memberId: m.id, targetId: 'groveguard' } as const;
    for (let i = 1; i <= nombre; i++) {
        expect(step(s, jeu, evolution).state).toBe(s);
        s = step(s, jeu, { type: 'interact' }).state;
        if (i === 1) {
            expect(s.activeQuestEvent).toBe('entrainement_0');
            const reprise = deserialize(serialize(s), jeu);
            expect(reprise.activeQuestEvent).toBeUndefined();
            s = step(reprise, jeu, { type: 'interact' }).state;
            expect(s.battle).not.toBeNull();
        }
        for (let tour = 0; s.battle && tour < 10; tour++) {
            s = step(s, jeu, { type: 'battle', commands: partyCommands(s, jeu) }).state;
        }
        expect(s.rewardedEncounters).toContain(`entrainement_${i - 1}`);
        expect(s.party.find(a => a.id === m.id)).toMatchObject({ xp: m.xp + i * combat.xp, affinity: Math.min(100, i * 5) });
    }
    const reprise = deserialize(serialize(s), jeu);
    expect(step(reprise, jeu, evolution).state.party.find(a => a.id === m.id)).toMatchObject({ definitionId: 'groveguard', level: 13 });
});

it('à la sortie du combat, plafonne les PV et PM des actifs et de la réserve au catalogue', () => {
    const { state } = playSlice('graine-1');
    let s = newGame(data, 'plafonds');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    s.reserve = state.reserve;
    const membres = [s.party[0]!, s.reserve[0]!];
    for (const m of membres) m.hp = m.mp = 9999;
    const reprise = deserialize(serialize(s), data);
    for (const m of [reprise.party[0]!, reprise.reserve[0]!]) {
        const { hp, mp } = maxStats(data, m);
        expect(m).toMatchObject({ hp, mp });
    }
    expect(deserialize(serialize(reprise), data)).toEqual(reprise);
});

it.each([0, 3])('ne relève Pestouille que si tous les actifs sont KO (allié à %i PV)', hp => {
    const { state } = playSlice('graine-1');
    let s = newGame(data, 'secours');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    s.party[0]!.hp = 0;
    s.party.unshift({ ...state.party[1]!, hp });
    s.reserve = state.reserve;
    const reprise = deserialize(serialize(s), data);
    expect(reprise.party.map(m => m.hp)).toEqual([hp, hp === 0 ? 1 : 0]);
});
