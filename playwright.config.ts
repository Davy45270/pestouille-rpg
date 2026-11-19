import { defineConfig } from '@playwright/test';
export default defineConfig({
    testDir: 'tests/e2e',
    workers: 1,
    fullyParallel: false,
    timeout: 180_000,
    forbidOnly: Boolean(process.env.CI),
    // Les mesures de contraste et de police injectent une feuille temporaire dans Chromium. La CSP du build est vérifiée en CI.
    use: { bypassCSP: true, locale: 'fr-FR', baseURL: 'http://127.0.0.1:4173', browserName: 'chromium' },
    projects: [
        { name: 'clavier', use: { viewport: { width: 1280, height: 900 } } },
        { name: 'tactile', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
    ],
    webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false }
});
