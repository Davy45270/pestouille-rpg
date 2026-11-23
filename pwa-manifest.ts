import type { ManifestOptions } from 'vite-plugin-pwa';
export const manifest: Partial<ManifestOptions> = {
    name: 'Pestouille RPG — Les Chroniques des Sept Flammes', short_name: 'Pestouille RPG', lang: 'fr', display: 'fullscreen',
    display_override: ['fullscreen', 'standalone'], orientation: 'any',
    theme_color: '#131f33', background_color: '#131f33', start_url: './', scope: './',
    icons: [
        { src: 'icons/pestouille-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icons/pestouille-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
    ]
};
