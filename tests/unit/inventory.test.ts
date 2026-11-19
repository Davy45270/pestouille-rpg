import { describe, expect, it } from 'vitest';
import { awardEncounter, buy, craft, equip, sell } from '@pestouille/engine';

const herb = { id: 'healing_herb', price: 15, stackMax: 99 };

describe('boutique', () => {
    it('[E491][E186][E494] achat : or débité, quantité ajoutée, entrée inchangée', () => {
        const inv = { gold: 40, items: { healing_herb: 1 } };
        expect(buy(inv, herb, 2)).toEqual({ ok: true, inv: { gold: 10, items: { healing_herb: 3 } } });
        expect(inv).toEqual({ gold: 40, items: { healing_herb: 1 } });
    });
    it('[E370] T17 achat sans or : refus atomique', () => {
        expect(buy({ gold: 20, items: {} }, herb, 2)).toEqual({ ok: false, reason: 'no_gold' });
    });
    it('quantité nulle, négative ou non entière : refus', () => {
        for (const q of [0, -1, 1.5]) expect(buy({ gold: 100, items: {} }, herb, q)).toEqual({ ok: false, reason: 'bad_quantity' });
    });
    it('[E189] pile pleine : refus', () => {
        expect(buy({ gold: 999, items: { healing_herb: 98 } }, herb, 2)).toEqual({ ok: false, reason: 'stack_full' });
    });
});

it('[E187][E188][E228][E492] vente vérifie le type d’objet et le stock avant le crédit', () => {
    const inv = { gold: 10, items: { healing_herb: 2 } };
    expect(sell(inv, { ...herb, kind: 'quest' }, 1)).toEqual({ ok: false, reason: 'quest_item' });
    expect(sell(inv, { ...herb, kind: 'consumable' }, 3)).toEqual({ ok: false, reason: 'not_owned' });
    expect(sell(inv, { ...herb, kind: 'consumable' }, 2)).toEqual({ ok: true, inv: { gold: 40, items: { healing_herb: 0 } } });
    expect(inv).toEqual({ gold: 10, items: { healing_herb: 2 } });
});

it('[E491][E185][E493] butin transactionnel, un versement par rencontre', () => {
    const inventory = { gold: 10, items: { healing_herb: 98 } };
    const defs = { healing_herb: herb };
    const reward = { xp: 15, gold: 5, loot: { healing_herb: 1 } };
    expect(awardEncounter(inventory, [], 'clearing', { ...reward, loot: { healing_herb: 2 } }, defs))
        .toMatchObject({ ok: false, error: { code: 'stack_full' } });
    const result = awardEncounter(inventory, [], 'clearing', reward, defs);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value).toEqual({ inventory: { gold: 15, items: { healing_herb: 99 } }, claimed: ['clearing'], xp: 15 });
    expect(result.events[0]).toMatchObject({ type: 'encounter_reward', payload: { encounterId: 'clearing' } });
    expect(awardEncounter(result.value.inventory, result.value.claimed, 'clearing', reward, defs)).toEqual({
        ok: true, value: { ...result.value, xp: 0 }, events: []
    });
    expect(inventory).toEqual({ gold: 10, items: { healing_herb: 98 } });
});

it('[E073] équipement par emplacement, échange d’objet atomique', () => {
    const defs = {
        branch: { id: 'branch', price: 1, stackMax: 3, slot: 'weapon' as const },
        sword: { id: 'sword', price: 1, stackMax: 3, slot: 'weapon' as const },
        coat: { id: 'coat', price: 1, stackMax: 3, slot: 'armor' as const }
    };
    const state = { inventory: { gold: 1, items: { sword: 1, coat: 1 } }, slots: { weapon: 'branch' } };
    expect(equip(state, 'weapon', 'coat', defs)).toMatchObject({ ok: false, error: { code: 'invalid_slot' } });
    expect(equip(state, 'weapon', 'sword', defs)).toMatchObject({
        ok: true, value: { inventory: { gold: 1, items: { branch: 1, sword: 0, coat: 1 } }, slots: { weapon: 'sword' } }
    });
    expect(equip({ ...state, inventory: { gold: 1, items: { branch: 3, sword: 1 } } }, 'weapon', 'sword', defs))
        .toMatchObject({ ok: false, error: { code: 'stack_full' } });
    expect(state.slots.weapon).toBe('branch');
    expect(state.inventory.items.sword).toBe(1);
});

it('[E074] recette paie or et matériaux uniquement si le produit entre en inventaire', () => {
    const defs = { healing_herb: herb, moss: { id: 'moss', price: 1, stackMax: 99 } };
    const inv = { gold: 12, items: { moss: 3, healing_herb: 98 } };
    const recipe = { ingredients: [{ itemId: 'moss', quantity: 2 }], output: { itemId: 'healing_herb', quantity: 1 }, gold: 10 };
    expect(craft(inv, recipe, defs)).toMatchObject({ ok: true, value: { gold: 2, items: { moss: 1, healing_herb: 99 } } });
    expect(craft(inv, { ...recipe, gold: 13 }, defs)).toMatchObject({ ok: false, error: { code: 'no_gold' } });
    expect(craft(inv, { ...recipe, ingredients: [{ itemId: 'moss', quantity: 4 }] }, defs))
        .toMatchObject({ ok: false, error: { code: 'not_owned' } });
    expect(craft(inv, { ...recipe, output: { ...recipe.output, quantity: 2 } }, defs))
        .toMatchObject({ ok: false, error: { code: 'stack_full' } });
    expect(inv).toEqual({ gold: 12, items: { moss: 3, healing_herb: 98 } });
});
