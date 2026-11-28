export function visibleDansLaFenetre(element: HTMLElement): boolean {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const rect = element.getBoundingClientRect();
    let left = Math.max(0, rect.left), right = Math.min(window.innerWidth, rect.right);
    let top = Math.max(0, rect.top), bottom = Math.min(window.innerHeight, rect.bottom);
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
        const clip = parent.getBoundingClientRect();
        if (style.overflowX !== 'visible') { left = Math.max(left, clip.left); right = Math.min(right, clip.right); }
        if (style.overflowY !== 'visible') { top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom); }
    }
    return right > left && bottom > top;
}

export function cadresVisibles(documentCourant: Document, cadresPhaser: readonly string[]): string[] {
    const dom = Array.from(documentCourant.querySelectorAll<HTMLElement>('[data-sprite][data-cadre]'))
        .filter(element => visibleDansLaFenetre(element))
        .filter(element => element.tagName !== 'IMG' || (element as HTMLImageElement).naturalWidth > 0)
        .flatMap(element => element.dataset.cadre ?? []);
    return [...new Set([...dom, ...cadresPhaser])].sort();
}

declare global {
    interface Window { __cadresVisibles: (instantane?: boolean) => string[] }
}
