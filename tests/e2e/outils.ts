// Joue les commandes par les contrôles HTML accessibles au clavier et au doigt.
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import type { GameAction } from '@pestouille/engine';

export async function activer(page: Page, info: TestInfo, el: Locator): Promise<void> {
    if (info.project.use.hasTouch) await el.tap();
    else {
        await expect(el).toBeVisible();
        await el.focus();
        await page.keyboard.press('Enter');
    }
}
export async function ouvrirMenu(page: Page, info: TestInfo, nom: string): Promise<void> {
    const bouton = page.getByRole('button', { name: 'Menu', exact: true });
    const navigation = page.getByRole('navigation', { name: 'Menu du jeu' });
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await activer(page, info, bouton);
    await expect(bouton).toHaveAttribute('aria-expanded', 'true');
    await activer(page, info, navigation.getByRole('button', { name: nom, exact: true }));
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
}

export const capture = async (page: Page, path: string): Promise<string> => {
    await page.screenshot({ path, fullPage: true });
    return path;
};

export async function lancer(page: Page, info: TestInfo, continuer = false): Promise<void> {
    const start = page.locator(continuer ? '#continuer' : '#jouer');
    await expect(start).toBeVisible();
    await expect(start).toBeEnabled();
    await activer(page, info, start);
    if (!continuer) await activer(page, info, page.locator('[data-cinematique]').getByRole('button', { name: 'Passer' }));
    await expect(page.locator('[data-lieu]')).toBeVisible();
}

export async function demarrer(page: Page, info: TestInfo, chemin = '/'): Promise<void> {
    await page.goto(chemin);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await lancer(page, info);
}

export async function jouerCommande(page: Page, info: TestInfo, action: GameAction): Promise<void> {
    const click = (selector: string): Promise<void> => activer(page, info, page.locator(selector));
    switch (action.type) {
        case 'move': await click(`#actions [data-go="${action.to}"]`); return;
        case 'push':
            if (info.project.use.hasTouch) await click(`#actions [data-dir="${action.dir}"]`);
            else {
                const touches = { down: 'ArrowDown', right: 'ArrowRight', up: 'ArrowUp', left: 'ArrowLeft' };
                await page.keyboard.press(touches[action.dir]);
            }
            return;
        case 'press': await click(`#actions [data-lanterne="${action.index}"]`); return;
        case 'battle':
            for (const command of action.commands) {
                await expect(page.locator('#actions [data-hero]')).toHaveAttribute('data-hero', command.actorId);
                if (command.type === 'attack' || command.type === 'soothe' || command.type === 'defend' || command.type === 'flee') {
                    await click(`#actions [data-cmd="${command.type}"]`);
                } else if (command.type === 'skill') {
                    await click('#actions [data-cmd="skills"]');
                    await click(`#actions [data-skill="${command.skillId}"]`);
                } else if (command.type === 'item') {
                    await click('#actions [data-cmd="items"]');
                    await click(`#actions [data-item="${command.itemId}"]`);
                } else throw new Error(`Commande de combat absente de l’interface : ${command.type}`);
                if ('targetId' in command) await click(`#actions [data-target="${command.targetId}"]`);
                if (command.type === 'soothe') await click('[data-recruter="oui"]');
            }
            return;
        case 'interact': await click('#actions [data-interagir]'); return;
        case 'choose_dialogue': await click(`[data-choix="${action.choiceId}"]`); return;
        default: throw new Error(`Action de rejeu sans bouton : ${action.type}`);
    }
}
