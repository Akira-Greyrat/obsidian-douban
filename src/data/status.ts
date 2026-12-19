import type { TeleplayState } from "../types";

export const STATE_LABELS: Record<TeleplayState, string> = {
  wish: "想看",
  do: "最近在追",
  collect: "看完",
};

export function normalizeState(raw: unknown): TeleplayState | null {
  if (raw === "wish" || raw === "do" || raw === "collect") return raw;
  return null;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function normalizeDate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return isValidIsoDate(trimmed) ? trimmed : null;
}

export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function applyStatusChange(
  current: { startDate: string | null; finishDate: string | null },
  next: TeleplayState,
  today: string,
): { state: TeleplayState; startDate: string | null; finishDate: string | null } {
  let startDate = current.startDate;
  let finishDate = current.finishDate;
  if (next === "do" && !startDate) startDate = today;
  if (next === "collect" && !finishDate) finishDate = today;
  return { state: next, startDate, finishDate };
}

export function applyStatusChangeIfChanged(
  current: { state: TeleplayState | null; startDate: string | null; finishDate: string | null },
  next: TeleplayState,
  today: string,
): { state: TeleplayState; startDate: string | null; finishDate: string | null } | null {
  if (current.state === next) return null;
  return applyStatusChange(current, next, today);
}

export function starsFromRating(rating: number | null): string {
  if (rating === null || !Number.isFinite(rating) || rating < 1) return "";
  const count = Math.min(5, Math.round(rating));
  return "★".repeat(count);
}

export function starsFromScore(score: number | null): string {
  if (score === null || !Number.isFinite(score) || score <= 0) return "";
  const count = Math.min(5, Math.round(score / 2));
  return "★".repeat(Math.max(0, count));
}
