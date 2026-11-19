// Politique de sécurité du contenu du build : aucun script en ligne ni évalué, aucune origine tierce.
// Injectée seulement au build (le serveur de développement de Vite injecte des styles en ligne).
// blob: et data: pour les images : le chargeur de Phaser lit ses textures en Blob puis en URL d'objet.
import type { Plugin } from 'vite';

export const CSP = [
    "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data: blob:",
    "connect-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self'", "worker-src 'self'",
    "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"
].join('; ');

export const cspPlugin = (): Plugin => ({
    name: 'pestouille-csp',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }] }
});
