export type FavoriteGroupKey = "actors" | "directors" | "authors";

export interface FavoriteGroups {
  actors: string[];
  directors: string[];
  authors: string[];
}

export const FAVORITE_ROLES: { key: FavoriteGroupKey; label: string }[] = [
  { key: "actors", label: "演员" },
  { key: "directors", label: "导演" },
  { key: "authors", label: "作家" },
];

export function emptyFavoriteGroups(): FavoriteGroups {
  return { actors: [], directors: [], authors: [] };
}

export function normalizeFavoriteGroups(raw: unknown): FavoriteGroups {
  const groups = emptyFavoriteGroups();
  if (typeof raw !== "object" || raw === null) return groups;
  const obj = raw as Record<string, unknown>;
  for (const { key } of FAVORITE_ROLES) {
    const value = obj[key];
    if (!Array.isArray(value)) continue;
    const seen = new Set<string>();
    for (const item of value) {
      if (typeof item !== "string") continue;
      const name = item.trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      groups[key].push(name);
    }
  }
  return groups;
}

export function addFavorite(groups: FavoriteGroups, key: FavoriteGroupKey, rawName: string): FavoriteGroups {
  const name = rawName.trim();
  if (!name || groups[key].includes(name)) return groups;
  return { ...groups, [key]: [...groups[key], name] };
}

export function removeFavorite(groups: FavoriteGroups, key: FavoriteGroupKey, rawName: string): FavoriteGroups {
  const name = rawName.trim();
  if (!groups[key].includes(name)) return groups;
  return { ...groups, [key]: groups[key].filter((n) => n !== name) };
}

export function countFavorites(groups: FavoriteGroups): number {
  return groups.actors.length + groups.directors.length + groups.authors.length;
}
