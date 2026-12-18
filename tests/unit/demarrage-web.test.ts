import { afterEach, expect, it, vi } from 'vitest';
import { deserialize, serialize, step, type GameState } from '@pestouille/engine';
import { itemArt } from '@pestouille/renderer-phaser/sprites';
import { rejeu } from '../../apps/web/rejeu';
import { data, playSlice } from './slice-bot';

const { lire, ecrire } = vi.hoisted(() => ({
    lire: vi.fn<() => Promise<string | null | undefined>>(),
    ecrire: vi.fn<(texte: string) => Promise<boolean>>()
}));
vi.mock(import('../../apps/web/store'), async original => ({
    ...await original(), lireEmplacement: lire, writeSave: ecrire
}));
vi.mock('@pestouille/renderer-phaser', () => ({
    GameView: class {
        game = { canvas: new ElementTest() };
        constructor(_data: unknown, _cartes: unknown, readonly pret: () => void) {}
        render = () => {};
        poserMarges = () => {};
        cadrerLocuteurVillage = () => {};
        marquerCase = () => {};
    },
    startRenderer: (vue: { pret: () => void }) => vue.pret()
}));

// Seuls les éléments utiles au titre, à l’introduction et au groupe sont présents.
// Les événements passent par les écouteurs de main.ts et le vrai panneau.
class ElementTest extends EventTarget {
    dataset: Record<string, string> = {};
    style = { setProperty: () => {} };
    classList = { add: () => {}, toggle: () => {} };
    className = '';
    children: ElementTest[] = [];
    hidden = true;
    disabled = false;
    open = false;
    value = '';
    textContent = '';
    append(...elements: ElementTest[]) { this.children.push(...elements); }
    prepend(...elements: ElementTest[]) { this.children.unshift(...elements); }
    replaceChildren(...elements: ElementTest[]) { this.children = elements; }
    removeAttribute = () => {};
    contains = () => false;
    setAttribute = () => {};
    toggleAttribute = () => {};
    focus = () => {};
    getBoundingClientRect() { return { width: 0, height: 0 }; }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event('close')); }
    click() { this.dispatchEvent(new Event('click')); }
    querySelector = (_selecteur: string): ElementTest | null => null;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

async function demarrer(partie?: GameState) {
    vi.resetModules();
    lire.mockResolvedValue(partie ? serialize(partie) : null);
    ecrire.mockResolvedValue(true);
    const page = new ElementTest();
    const elements = new Map(['#panneau', '#scene', '#gardes', '#hud', '#menus', '#ouvrir-menus',
        '#titre', '#jouer', '#continuer', '[role="alert"]', '[data-cinematique]', 'select', 'h2',
        '[data-intro-texte]', 'button', '#annonce-blocs', '#choix-case', '#annuler-case', '#fiche'].map(id => [id, new ElementTest()]));
    const element = (id: string) => elements.get(id)!;
    for (const el of [page, ...elements.values()]) el.querySelector = id => elements.get(id) ?? null;
    const body = new ElementTest();
    vi.stubGlobal('document', Object.assign(page, {
        body, documentElement: new ElementTest(), fonts: { load: () => Promise.resolve([]) },
        createElement: () => new ElementTest(), querySelectorAll: () => []
    }));
    vi.stubGlobal('window', Object.assign(new EventTarget(), { clearTimeout }));
    for (const nom of ['HTMLImageElement', 'HTMLInputElement', 'HTMLSelectElement']) vi.stubGlobal(nom, class extends ElementTest {});
    for (const nom of ['ResizeObserver', 'MutationObserver']) vi.stubGlobal(nom, class { observe = () => {}; });
    vi.stubGlobal('localStorage', { getItem: () => null });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const confirmer = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmer);
    const reload = vi.fn();
    vi.stubGlobal('location', { search: '', reload });
    const serviceWorker = Object.assign(new EventTarget(), {
        controller: {}, register: () => Promise.resolve(new EventTarget())
    });
    vi.stubGlobal('navigator', { serviceWorker });
    await import('../../apps/web/main');
    await vi.waitFor(() => expect(body.dataset.pret).toBe('oui'));
    return { element, page, body, confirmer, reload, serviceWorker };
}

it('Jouer respecte le refus de remplacer la sauvegarde existante', async () => {
    const { element, confirmer } = await demarrer(rejeu('village', data).state);
    element('#jouer').click();
    await vi.waitFor(() => expect(element('#jouer').disabled).toBe(false));
    expect(confirmer).toHaveBeenCalledOnce();
    expect(element('#titre').hidden).toBe(false);
    expect(element('[data-cinematique]').open).toBe(false);
    expect(ecrire).not.toHaveBeenCalled();
});

it('le choix Tactique dans l’introduction est conservé dans la nouvelle partie', async () => {
    const { element, body } = await demarrer();
    element('#jouer').click();
    await vi.waitFor(() => expect(element('[data-cinematique]').open).toBe(true));
    element('select').value = 'tactical';
    element('button').click();
    await vi.waitFor(() => expect(body.dataset.sauvegarde).toBe('ok'));
    expect(deserialize(ecrire.mock.calls[0]![0]).difficulty).toBe('tactical');
});

it('un changement de contrôleur recharge la page au titre', async () => {
    const { serviceWorker, reload } = await demarrer();
    serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
});

it('un changement de contrôleur ne recharge pas la page en combat', async () => {
    const lisiere = rejeu('lisiere', data, undefined, true).state;
    const oree = step(lisiere, data, { type: 'use_exit', id: 'exit_next' }).state;
    const { element, page, body, serviceWorker, reload } = await demarrer(oree);
    element('#continuer').click();
    await vi.waitFor(() => expect(body.dataset.mode).toBe('exploration'));
    page.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowUp' }));
    await vi.waitFor(() => expect(body.dataset.mode).toBe('combat'));
    serviceWorker.dispatchEvent(new Event('controllerchange'));
    expect(reload).not.toHaveBeenCalled();
});

it('les flèches actualisent l’annonce après une poussée de bloc', async () => {
    const { element, page, body } = await demarrer(rejeu('blocs', data).state);
    element('#continuer').click();
    await vi.waitFor(() => expect(body.dataset.mode).toBe('enigme'));
    expect(element('#annonce-blocs').textContent).toContain('Bloc colonne 2, ligne 2. Dalle colonne 3, ligne 3.');
    for (const key of ['ArrowDown', 'ArrowRight']) page.dispatchEvent(Object.assign(new Event('keydown'), { key }));
    expect(element('#annonce-blocs').textContent).toContain('Bloc poussé à droite. Bloc colonne 3, ligne 2');
});

it('la bourse affiche la première flamme gagnée en campagne même sans stock', async () => {
    const { state } = playSlice('graine-1', data, 'v1.0');
    const trophee = data.presentation!.trophy;
    expect(state.flags).toContain('flame_1');
    expect(state.inventory[trophee]).toBeFalsy();
    const { element, body } = await demarrer(state);
    element('#continuer').click();
    await vi.waitFor(() => expect(body.dataset.mode).toBe('fin'));
    const bourse = element('#hud').children.find(el => el.className === 'bourse')!;
    expect(bourse.children.map(el => el.dataset.sprite)).toContain(itemArt(trophee));
    element('#menus').children.find(el => el.textContent === 'Quêtes')!.click();
    const flammes = element('#fiche').children.find(el => el.className === 'flammes')!;
    expect(flammes.children.map(el => el.dataset.flamme)).toEqual(['trouvee', ...Array<string>(6).fill('a-trouver')]);
});

it.each([undefined, null, 'illisible'])('Continuer refuse la lecture %s sans ouvrir ni enregistrer une partie', async snapshot => {
    const { element, page } = await demarrer(rejeu('village', data).state);
    lire.mockResolvedValueOnce(snapshot);
    element('#continuer').click();
    await vi.waitFor(() => expect(element('#continuer').disabled).toBe(false));
    expect(element('[role="alert"]').textContent).toMatch(/impossible|introuvable|refusée/);
    expect(element('#titre').hidden).toBe(false);
    expect(element('[data-cinematique]').open).toBe(false);
    page.dispatchEvent(Object.assign(new Event('keydown'), { key: 'ArrowRight' }));
    await Promise.resolve();
    expect(ecrire).not.toHaveBeenCalled();
});
