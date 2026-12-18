import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { apercuRecrutement, chanceRecrutement, recruitChance, resolveRecruit, rollPercent, sootheChance, type Rules, type Unit } from '@pestouille/engine';
import { battle, rules, unit } from './helpers';

// La jauge de la fenêtre de recrutement montre la chance que le moteur appliquera (relecture adverse du 25/11 : elle
// affichait la formule d'Apaiser de la tranche slice-1.1, alors que la campagne publique v1.0 dépend aussi de la cible
// et du recruteur).
describe('chance affichée par la jauge de recrutement', () => {
    const cible = (hp: number, level = 5) => unit('mossling', 'enemy', { hp, level, recruitable: true, affinity: 10, s: { hp: 100 } });
    it('campagne v1.0 : la formule de recrutement, avec le recruteur et les PV manquants', () => {
        const recruteur = unit('pestouille', 'player', { level: 5 });
        expect(chanceRecrutement('v1.0', recruteur, cible(30))).toBe(recruitChance(recruteur, cible(30), 0));
        expect(chanceRecrutement('v1.0', recruteur, cible(10))).toBeGreaterThan(chanceRecrutement('v1.0', recruteur, cible(90)));
        const novice = unit('pestouille', 'player', { level: 1 });
        expect(chanceRecrutement('v1.0', novice, cible(30, 9))).toBeLessThan(chanceRecrutement('v1.0', recruteur, cible(30, 9)));
    });
    it('tranche slice-1.1 : la formule d’Apaiser', () => {
        const recruteur = unit('pestouille', 'player', { level: 5 });
        expect(chanceRecrutement('slice-1.1', recruteur, cible(30))).toBe(sootheChance(cible(30)));
    });
});

describe('concordance entre l’aperçu et la résolution', () => {
    const recruteur = unit('pestouille', 'player');
    const cible = (hp: number, options: Partial<Unit> = {}) => unit('mossling', 'enemy', { hp, recruitable: true, ...options });

    it('[E324] T06 refuse une cible à 31 % de ses PV', () => {
        const cibleEnnemie = cible(31);
        const combat = battle([recruteur, cibleEnnemie]);
        const resultat = resolveRecruit(combat, recruteur, cibleEnnemie.id, rules);
        expect(resultat.event).toMatchObject({ type: 'rejected', reason: 'too_healthy' });
        expect(resultat.battle.rng).toEqual(combat.rng);
        expect(apercuRecrutement(combat, recruteur, cibleEnnemie.id, rules)).toEqual({ issue: 'refusee', raison: 'too_healthy' });
    });

    it('[E324] T07 annonce le tirage à exactement 30 % de PV', () => {
        const cibleEnnemie = cible(30);
        for (const [mot, attendu] of [[3158517242, 'recruited'], [3730255309, 'soothe_failed']] as const) {
            const combat = { ...battle([recruteur, cibleEnnemie]), rng: [1, mot, 1, 1] as const };
            const chance = sootheChance(cibleEnnemie);
            expect(apercuRecrutement(combat, recruteur, cibleEnnemie.id, rules)).toEqual({ issue: 'tirage', chance });
            const [tirage, rng] = rollPercent(combat.rng);
            const resultat = resolveRecruit(combat, recruteur, cibleEnnemie.id, rules);
            expect(resultat.event.type).toBe(tirage < chance ? 'recruited' : 'soothe_failed');
            expect(resultat.event.type).toBe(attendu);
            expect(resultat.battle.rng).toEqual(rng);
        }
    });

    it('[E327] T08 garantit la tentative du tutoriel sur 64 graines avec une chance de base nulle', () => {
        const cibleEnnemie = cible(30, { affinity: -35 });
        const regles = { ...rules, tutorialRecruit: true };
        for (let i = 0; i < 64; i++) {
            const combat = battle([recruteur, cibleEnnemie], { seed: String(i), tutorialRecruitDone: false });
            const resultat = resolveRecruit(combat, recruteur, cibleEnnemie.id, regles);
            expect(resultat.event.type).toBe('recruited');
            expect(resultat.battle.rng).toEqual(rollPercent(combat.rng)[1]);
            expect(resultat.battle.tutorialRecruitDone).toBe(true);
            expect(apercuRecrutement(combat, recruteur, cibleEnnemie.id, regles)).toEqual({ issue: 'garantie' });
        }
    });

    it('[E327] T09 revient au tirage après le recrutement garanti', () => {
        const premiere = cible(30, { affinity: -35 });
        const seconde = { ...premiere, id: 'autre' };
        const regles = { ...rules, tutorialRecruit: true };
        const combat = battle([recruteur, premiere, seconde], { tutorialRecruitDone: false });
        const premier = resolveRecruit(combat, recruteur, premiere.id, regles);
        expect(premier.event.type).toBe('recruited');
        expect(apercuRecrutement(premier.battle, recruteur, seconde.id, regles)).toEqual({ issue: 'tirage', chance: 0 });
        expect(resolveRecruit(premier.battle, recruteur, seconde.id, regles).event.type).toBe('soothe_failed');
    });

    it.each([
        ['recruitment_locked', cible(30), { recruitment: { allowed: false, minMastery: 0 } }],
        ['reserve_full', cible(30), { reserveCapacity: 1, reserveIds: ['reserve'] }],
        ['not_recruitable', cible(30, { recruitable: false }), {}],
        ['boss', cible(30, { boss: true }), {}],
        ['ko', cible(0), {}]
    ] satisfies [string, Unit, Partial<Rules>][])('[E324] T10 rend compte du refus %s', (raison, cibleEnnemie, options) => {
        const combat = battle([recruteur, cibleEnnemie]);
        const regles = { ...rules, ...options };
        const resultat = resolveRecruit(combat, recruteur, cibleEnnemie.id, regles);
        if (raison === 'ko') {
            // Le moteur annule les commandes visant une cible KO sans renseigner le motif de l’événement.
            expect(resultat.event.type).toBe('cancelled');
            expect(resultat.event.reason).toBeUndefined();
        } else {
            expect(resultat.event).toMatchObject({ type: 'rejected', reason: raison });
        }
        expect(resultat.battle).toBe(combat);
        expect(apercuRecrutement(combat, recruteur, cibleEnnemie.id, regles)).toEqual({ issue: 'refusee', raison });
    });

    it('[E324] T11 prédit l’issue du moteur pour des combattants vivants, en tranche et en campagne', () => {
        fc.assert(fc.property(fc.record({
            seed: fc.string(),
            version: fc.constantFrom('slice-1.1', 'v1.0'),
            pv: fc.integer({ min: 1, max: 100 }),
            affinite: fc.integer({ min: -60, max: 100 }),
            niveau: fc.integer({ min: 1, max: 20 }),
            recrutable: fc.boolean(),
            boss: fc.boolean(),
            ennemi: fc.boolean(),
            verrouille: fc.boolean(),
            maitrise: fc.integer({ min: 0, max: 3 }),
            reservePleine: fc.boolean(),
            tutoriel: fc.boolean(),
            tutorielFait: fc.boolean(),
            objet: fc.constantFrom(undefined, 'appat', 'inconnu'),
            quantite: fc.integer({ min: 0, max: 2 })
        }), cas => {
            const acteur = { ...recruteur, recruitmentMastery: cas.maitrise };
            const cibleEnnemie = cible(cas.pv, { affinity: cas.affinite, level: cas.niveau, recruitable: cas.recrutable,
                boss: cas.boss, team: cas.ennemi ? 'enemy' : 'player' });
            const combat = battle([acteur, cibleEnnemie], { seed: cas.seed, rulesetVersion: cas.version,
                tutorialRecruitDone: cas.tutorielFait, inventory: { appat: cas.quantite } });
            const regles = { ...rules, tutorialRecruit: cas.tutoriel, reserveCapacity: cas.reservePleine ? 0 : 30,
                recruitment: { allowed: !cas.verrouille, minMastery: 1 },
                items: { appat: { id: 'appat', heal: 0, recruitBonus: 20 } } };
            const apercu = apercuRecrutement(combat, acteur, cibleEnnemie.id, regles, cas.objet);
            const { battle: apres, event } = resolveRecruit(combat, acteur, cibleEnnemie.id, regles, cas.objet);
            expect(apercu.issue === 'refusee').toBe(event.type === 'rejected');
            if (apercu.issue === 'refusee') {
                expect(apercu.raison).toBe(event.reason);
                expect(apres).toBe(combat);
            } else {
                const [tirage, rng] = rollPercent(combat.rng);
                const succes = apercu.issue === 'garantie' || tirage < apercu.chance;
                expect(event.type).toBe(succes ? 'recruited' : 'soothe_failed');
                expect(apres.rng).toEqual(rng);
            }
        }), { numRuns: 500 });
    });
});

it('la jauge indique où libérer une place en cas de refus', async () => {
    const { libelleRecrutement } = await import('../../apps/web/ui');
    expect(libelleRecrutement({ issue: 'refusee', raison: 'reserve_full' })).toBe('Réserve pleine : libère une place au camp');
});
