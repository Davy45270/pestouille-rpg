import { expect, test } from '@playwright/test';

for (const [width, height] of [[390, 844], [360, 740], [1280, 800]] as const) {
    test(`Recrutement garanti sans mot coupé en ${width}×${height}`, async ({ page, isMobile }) => {
        test.skip(isMobile !== (width < 600));
        await page.setViewportSize({ width, height });
        await page.goto('/?rejeu=recrutement');
        const libelle = page.locator('.libelle-recrutement');
        await expect(libelle).toBeVisible();
        await expect(libelle).toHaveText('Recrutement garanti');
        const mots = await libelle.evaluate(async element => {
            await document.fonts.ready;
            const texte = element.firstChild!;
            const cadre = element.closest('.portrait-creature')!.getBoundingClientRect();
            return Array.from(texte.textContent!.matchAll(/\S+/gu), mot => {
                const plage = document.createRange();
                plage.setStart(texte, mot.index);
                plage.setEnd(texte, mot.index + mot[0].length);
                const rectangles = Array.from(plage.getClientRects());
                return rectangles.length === 1 && rectangles.every(r =>
                    r.width > 0 && r.left >= cadre.left && r.right <= cadre.right);
            });
        });
        expect(mots).toEqual([true, true]);
    });
}
