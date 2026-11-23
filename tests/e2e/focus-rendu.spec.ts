// Le focus clavier survit à un rendu de #actions : la commande focalisée reste celle qu'Entrée activera.
import { expect, test } from '@playwright/test';
import { demarrer } from './outils';

test('[E526] un rendu entre le focus et Entrée garde le focus sur « Parler »', async ({ page }, info) => {
    test.skip(info.project.name !== 'clavier', 'parcours au clavier');
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-x', '16');
    const parler = page.locator('#actions [data-interagir="parler"]');
    await parler.focus();
    // Un pas au clavier (sur la case de la place, à côté) fait un rendu complet de #actions pendant que la commande est
    // focalisée.
    await page.keyboard.press('ArrowLeft');
    await expect(body).toHaveAttribute('data-x', '15');
    await expect(parler).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#fiche[data-ecran="dialogue"]')).toBeVisible();
});
