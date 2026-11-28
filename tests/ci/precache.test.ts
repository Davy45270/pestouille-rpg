import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// T22 rouge (pipeline 160, 28/11) : le précache listait icons/*.png et manifest.webmanifest deux fois, une révision courte
// (manifestTransforms) et une complète (ajoutée ensuite par vite-plugin-pwa). Workbox refuse des révisions divergentes
// pour une même URL (add-to-cache-list-conflicting-entries) : le service worker s'installait sans rien précacher et le
// jeu ne se rechargeait plus hors ligne.
it('[E093] le précache ne liste aucune URL avec deux révisions différentes', () => {
    const sw = readFileSync('dist/sw.js', 'utf8');
    const revisions = new Map<string, Set<string>>();
    for (const [, url, revision] of sw.matchAll(/\{url:"([^"]+)",revision:("[^"]*"|null)\}/gu)) {
        revisions.set(url!, (revisions.get(url!) ?? new Set()).add(revision!));
    }
    expect(revisions.size, 'entrées du précache lues dans dist/sw.js').toBeGreaterThan(50);
    expect([...revisions].filter(([, r]) => r.size > 1).map(([url, r]) => `${url} : ${[...r].join(', ')}`)).toEqual([]);
});
