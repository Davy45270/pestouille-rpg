// Le focus clavier survit à un rendu de #actions : la commande focalisée reste celle qu'Entrée activera.
import { expect, test } from '@playwright/test';
import { demarrer } from './outils';

test('[E526] un rendu entre le focus et Entrée garde le focus sur « Aller vers »', async ({ page }, info) => {
    test.skip(info.project.name !== 'clavier', 'parcours au clavier');
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-x', '16');
    const cible = page.locator('#actions [data-go]').first();
    const vers = await cible.getAttribute('data-go');
    expect(vers).not.toBeNull();
    await cible.focus();
    // Un pas au clavier fait un rendu complet de #actions pendant que la commande est focalisée.
    await page.keyboard.press('ArrowRight');
    await expect(body).toHaveAttribute('data-x', '17');
    await expect(page.locator(`#actions [data-go="${vers}"]`)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(body).toHaveAttribute('data-node', vers ?? '', { timeout: 30_000 });
});
