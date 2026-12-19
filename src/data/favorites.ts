import { normalizeDate, todayIso } from "./status";

export type FavoriteRole = "actors" | "directors" | "authors";

export interface FavoriteMember {
  id: string;
  name: string;
  role: FavoriteRole;
  groupId: string;
  addedDate: string | null;
}

export interface FavoriteGroup {
  id: string;
  name: string;
}

export interface FavoriteData {
  groups: FavoriteGroup[];
  members: FavoriteMember[];
}

export const FAVORITE_ROLES: { key: FavoriteRole; label: string }[] = [
  { key: "actors", label: "演员" },
  { key: "directors", label: "导演" },
  { key: "authors", label: "作家" },
];

export const ROLE_LABELS: Record<FavoriteRole, string> = {
  actors: "演员",
  directors: "导演",
  authors: "作家",
};

export const DEFAULT_GROUP_ID = "default";
export const DEFAULT_GROUP_NAME = "我的";

const ROLE_KEYS: FavoriteRole[] = ["actors", "directors", "authors"];

export function emptyFavoriteData(): FavoriteData {
  return { groups: [{ id: DEFAULT_GROUP_ID, name: DEFAULT_GROUP_NAME }], members: [] };
}

function isRole(value: unknown): value is FavoriteRole {
  return value === "actors" || value === "directors" || value === "authors";
}

function memberId(role: FavoriteRole, name: string): string {
  return `${role}:${name}`;
}

function nextGroupId(groups: FavoriteGroup[]): string {
  const taken = new Set(groups.map((g) => g.id));
  let n = 1;
  while (taken.has(`g-${n}`)) n += 1;
  return `g-${n}`;
}

export function normalizeFavoriteData(raw: unknown): FavoriteData {
  if (typeof raw !== "object" || raw === null) return emptyFavoriteData();
  const obj = raw as Record<string, unknown>;

  // New shape: { groups: [...], members: [...] }
  if (Array.isArray(obj.groups) || Array.isArray(obj.members)) {
    const groups: FavoriteGroup[] = [];
    const seenGroupIds = new Set<string>();
    if (Array.isArray(obj.groups)) {
      for (const entry of obj.groups) {
        if (typeof entry !== "object" || entry === null) continue;
        const g = entry as Record<string, unknown>;
        const id = typeof g.id === "string" ? g.id.trim() : "";
        const name = typeof g.name === "string" ? g.name.trim() : "";
        if (!id || !name || seenGroupIds.has(id)) continue;
        seenGroupIds.add(id);
        groups.push({ id, name });
      }
    }
    if (groups.length === 0) groups.push({ id: DEFAULT_GROUP_ID, name: DEFAULT_GROUP_NAME });
    const fallbackGroupId = groups[0].id;

    const members: FavoriteMember[] = [];
    const seenMembers = new Set<string>();
    if (Array.isArray(obj.members)) {
      for (const entry of obj.members) {
        if (typeof entry !== "object" || entry === null) continue;
        const m = entry as Record<string, unknown>;
        const name = typeof m.name === "string" ? m.name.trim() : "";
        if (!name || !isRole(m.role)) continue;
        const dedupeKey = `${m.role}:${name}`;
        if (seenMembers.has(dedupeKey)) continue;
        seenMembers.add(dedupeKey);
        const rawId = typeof m.id === "string" ? m.id.trim() : "";
        const rawGroup = typeof m.groupId === "string" ? m.groupId.trim() : "";
        members.push({
          id: rawId && !members.some((x) => x.id === rawId) ? rawId : memberId(m.role, name),
          name,
          role: m.role,
          groupId: seenGroupIds.has(rawGroup) ? rawGroup : fallbackGroupId,
          addedDate: normalizeDate(m.addedDate),
        });
      }
    }
    return { groups, members };
  }

  // Legacy shape: { actors: string[], directors: string[], authors: string[] }
  const data = emptyFavoriteData();
  const seen = new Set<string>();
  for (const { key } of FAVORITE_ROLES) {
    const value = obj[key];
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      if (typeof item !== "string") continue;
      const name = item.trim();
      const dedupeKey = `${key}:${name}`;
      if (!name || seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      data.members.push({
        id: memberId(key, name),
        name,
        role: key,
        groupId: DEFAULT_GROUP_ID,
        addedDate: null,
      });
    }
  }
  return data;
}

export function addFavoriteMember(
  data: FavoriteData,
  input: { name: string; role: FavoriteRole; groupId?: string; addedDate?: string | null },
): FavoriteData {
  const name = input.name.trim();
  if (!name) return data;
  if (data.members.some((m) => m.role === input.role && m.name === name)) return data;
  const groupId = data.groups.some((g) => g.id === input.groupId) ? input.groupId! : data.groups[0]?.id ?? DEFAULT_GROUP_ID;
  const member: FavoriteMember = {
    id: memberId(input.role, name),
    name,
    role: input.role,
    groupId,
    addedDate: normalizeDate(input.addedDate) ?? todayIso(),
  };
  return { groups: data.groups, members: [...data.members, member] };
}

export function removeFavoriteMember(data: FavoriteData, id: string): FavoriteData {
  if (!data.members.some((m) => m.id === id)) return data;
  return { groups: data.groups, members: data.members.filter((m) => m.id !== id) };
}

export function moveFavoriteMember(data: FavoriteData, id: string, groupId: string): FavoriteData {
  const member = data.members.find((m) => m.id === id);
  if (!member || member.groupId === groupId || !data.groups.some((g) => g.id === groupId)) return data;
  return {
    groups: data.groups,
    members: data.members.map((m) => (m.id === id ? { ...m, groupId } : m)),
  };
}

export function addFavoriteGroup(data: FavoriteData, rawName: string): FavoriteData {
  const name = rawName.trim();
  if (!name || data.groups.some((g) => g.name === name)) return data;
  return { groups: [...data.groups, { id: nextGroupId(data.groups), name }], members: data.members };
}

export function renameFavoriteGroup(data: FavoriteData, id: string, rawName: string): FavoriteData {
  const name = rawName.trim();
  const group = data.groups.find((g) => g.id === id);
  if (!group || !name || group.name === name) return data;
  if (data.groups.some((g) => g.id !== id && g.name === name)) return data;
  return {
    groups: data.groups.map((g) => (g.id === id ? { ...g, name } : g)),
    members: data.members,
  };
}

export function removeFavoriteGroup(data: FavoriteData, id: string): FavoriteData {
  const group = data.groups.find((g) => g.id === id);
  if (!group || data.groups.length <= 1) return data;
  const groups = data.groups.filter((g) => g.id !== id);
  const fallbackId = groups[0].id;
  return {
    groups,
    members: data.members.map((m) => (m.groupId === id ? { ...m, groupId: fallbackId } : m)),
  };
}

export function filterFavoriteMembers(
  members: FavoriteMember[],
  filter: { query: string; role: FavoriteRole | "all" },
): FavoriteMember[] {
  const q = filter.query.trim().toLowerCase();
  return members.filter((m) => {
    if (filter.role !== "all" && m.role !== filter.role) return false;
    if (q && !m.name.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function countFavorites(data: FavoriteData): number {
  return data.members.length;
}

export function countFavoritesByRole(data: FavoriteData): Record<FavoriteRole | "all", number> {
  const counts: Record<FavoriteRole | "all", number> = { all: data.members.length, actors: 0, directors: 0, authors: 0 };
  for (const m of data.members) {
    if (ROLE_KEYS.includes(m.role)) counts[m.role] += 1;
  }
  return counts;
}
