const bossAliases: ReadonlyMap<string, string> = new Map([
    ['boss_foret_murmures', 'roncier']
]);

export const resolveBossId = (id: string): string => bossAliases.get(id) ?? id;
