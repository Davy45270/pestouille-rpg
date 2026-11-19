import type { Failure, Result } from '@pestouille/core';
import { failure } from '@pestouille/core';

// Boutique : transaction atomique ; en cas de refus, rien ne change.
export interface Purse { gold: number; items: Record<string, number> }
export interface ShopItem { id: string; price: number; stackMax: number }
export type BuyResult = { ok: true; inv: Purse } | { ok: false; reason: 'no_gold' | 'stack_full' | 'bad_quantity' };

export function buy(inv: Purse, item: ShopItem, qty: number): BuyResult {
    if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'bad_quantity' };
    const cost = item.price * qty;
    if (cost > inv.gold) return { ok: false, reason: 'no_gold' };
    const owned = inv.items[item.id] ?? 0;
    if (owned + qty > item.stackMax) return { ok: false, reason: 'stack_full' };
    return { ok: true, inv: { gold: inv.gold - cost, items: { ...inv.items, [item.id]: owned + qty } } };
}

export type SellResult = { ok: true; inv: Purse } | { ok: false; reason: 'quest_item' | 'bad_quantity' | 'not_owned' };

export function sell(inv: Purse, item: ShopItem & { kind: string }, qty: number): SellResult {
    if (item.kind === 'quest') return { ok: false, reason: 'quest_item' };
    if (!Number.isSafeInteger(qty) || qty <= 0) return { ok: false, reason: 'bad_quantity' };
    const owned = inv.items[item.id] ?? 0;
    if (owned < qty) return { ok: false, reason: 'not_owned' };
    return { ok: true, inv: { gold: inv.gold + item.price * qty, items: { ...inv.items, [item.id]: owned - qty } } };
}

export interface EncounterReward {
    xp: number; gold: number; loot?: Readonly<Record<string, number>>;
}

export function awardEncounter(
    inventory: Purse, claimed: readonly string[], encounterId: string, reward: EncounterReward,
    definitions: Readonly<Record<string, ShopItem>>
): Result<{ inventory: Purse; claimed: string[]; xp: number }> | Failure {
    if (claimed.includes(encounterId)) return { ok: true, value: { inventory, claimed: [...claimed], xp: 0 }, events: [] };
    const entries = Object.entries(reward.loot ?? {});
    if (entries.some(([, quantity]) => quantity <= 0)) return failure('invalid_loot', 'Butin invalide');
    const result = changeInventory(inventory, entries.map(([itemId, quantity]) => ({ itemId, quantity })), definitions);
    if (!result.ok) return result;
    return {
        ok: true, value: { inventory: { gold: inventory.gold + reward.gold, items: result.value.items }, claimed: [...claimed, encounterId], xp: reward.xp },
        events: [{ id: JSON.stringify([encounterId, 'reward']), type: 'encounter_reward', payload: { encounterId, xp: reward.xp, gold: reward.gold, loot: { ...reward.loot } } }]
    };
}

export interface ItemChange { itemId: string; quantity: number }

export function changeInventory(
    inventory: Purse, changes: readonly ItemChange[], definitions: Readonly<Record<string, ShopItem>>
): Result<Purse> | Failure {
    const delta = new Map<string, number>();
    for (const { itemId, quantity } of changes) {
        if (!Object.hasOwn(definitions, itemId) || !Number.isSafeInteger(quantity)) {
            return failure('invalid_item', 'Objet ou quantité inconnue');
        }
        delta.set(itemId, (delta.get(itemId) ?? 0) + quantity);
    }
    const items = { ...inventory.items };
    for (const [id, quantity] of delta) {
        const next = (Object.hasOwn(items, id) ? items[id]! : 0) + quantity;
        if (next < 0) return failure('not_owned', 'Stock insuffisant');
        if (next > definitions[id]!.stackMax) return failure('stack_full', 'Pile maximale atteinte');
        Object.defineProperty(items, id, { value: next, enumerable: true, configurable: true, writable: true });
    }
    return { ok: true, value: { gold: inventory.gold, items }, events: [] };
}

export type EquipmentSlot = 'weapon' | 'armor' | 'accessory';
export interface EquipmentState { inventory: Purse; slots: Partial<Record<EquipmentSlot, string>> }
export interface EquipmentItem extends ShopItem { slot?: EquipmentSlot }

export function equip(
    state: EquipmentState, slot: EquipmentSlot, itemId: string, definitions: Readonly<Record<string, EquipmentItem>>
): Result<EquipmentState> | Failure {
    if (!Object.hasOwn(definitions, itemId) || definitions[itemId]?.slot !== slot) {
        return failure('invalid_slot', 'Cet objet ne correspond pas à cet emplacement');
    }
    const previous = state.slots[slot];
    if (previous === itemId) return { ok: true, value: state, events: [] };
    const changes = [{ itemId, quantity: -1 }];
    if (previous !== undefined) changes.push({ itemId: previous, quantity: 1 });
    const result = changeInventory(state.inventory, changes, definitions);
    if (!result.ok) return result;
    return { ok: true, value: { inventory: result.value, slots: { ...state.slots, [slot]: itemId } }, events: [] };
}

export interface Recipe {
    ingredients: readonly ItemChange[]; output: ItemChange; gold: number;
}

export function craft(inventory: Purse, recipe: Recipe, definitions: Readonly<Record<string, ShopItem>>): Result<Purse> | Failure {
    if (!Number.isSafeInteger(recipe.gold) || recipe.gold < 0 || recipe.output.quantity <= 0
        || recipe.ingredients.some(item => item.quantity <= 0)) return failure('invalid_recipe', 'Recette invalide');
    if (inventory.gold < recipe.gold) return failure('no_gold', 'Or insuffisant');
    // Consommer les matériaux avant de compter la sortie, y compris si la recette réutilise le même objet.
    const consumed = changeInventory(inventory, recipe.ingredients.map(i => ({ ...i, quantity: -i.quantity })), definitions);
    if (!consumed.ok) return consumed;
    return changeInventory({ ...consumed.value, gold: consumed.value.gold - recipe.gold }, [recipe.output], definitions);
}
