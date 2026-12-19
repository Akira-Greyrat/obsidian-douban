import { App, TFile } from "obsidian";
import type { TeleplayItem, TeleplayPatch } from "../types";
import { itemFromNote, sameDoubanId } from "./frontmatter";
import { normalizeVaultDir, sanitizeFileName } from "./paths";
import { normalizeDate, starsFromRating, todayIso } from "./status";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif)$/i;

function notesInDir(app: App, notesDir: string): TFile[] {
  const dir = normalizeVaultDir(notesDir);
  if (!dir) return [];
  const prefix = `${dir}/`;
  return app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(prefix));
}

export interface ScanDirs {
  notesDir: string;
  movieDir: string;
  bookDir: string;
  assetsDir: string;
}

export function scanTeleplays(app: App, dirs: ScanDirs): TeleplayItem[] {
  const assetsDir = normalizeVaultDir(dirs.assetsDir);
  const assetPrefix = assetsDir ? `${assetsDir}/` : "";
  const assetByName = new Map<string, TFile>();
  const assetByStem = new Map<string, TFile>();
  if (assetPrefix) {
    for (const file of app.vault.getFiles()) {
      if (!file.path.startsWith(assetPrefix)) continue;
      if (!assetByName.has(file.name)) assetByName.set(file.name, file);
      if (!assetByStem.has(file.basename)) assetByStem.set(file.basename, file);
    }
  }

  const targets: { dir: string; kind: "teleplay" | "movie" | "book" }[] = [
    { dir: dirs.notesDir, kind: "teleplay" },
    { dir: dirs.movieDir, kind: "movie" },
    { dir: dirs.bookDir, kind: "book" },
  ];

  const seen = new Set<string>();
  const items: TeleplayItem[] = [];
  for (const target of targets) {
    for (const file of notesInDir(app, target.dir)) {
      if (seen.has(file.path)) continue;
      seen.add(file.path);
      try {
        const cache = app.metadataCache.getFileCache(file);
        const fm = cache?.frontmatter;
        if (!fm) continue;

        let coverSrc: string | null = null;
        const embed = cache?.embeds?.find((entry) => IMAGE_EXT_RE.test(entry.link));
        if (embed) {
          const rawName = embed.link.split("/").pop() ?? "";
          let name = rawName;
          try {
            name = decodeURIComponent(rawName);
          } catch {
            // keep the raw name if it is not valid percent-encoding
          }
          const asset = name ? assetByName.get(name) : undefined;
          if (asset) coverSrc = app.vault.adapter.getResourcePath(asset.path);
        }

        if (!coverSrc) {
          const byStem = assetByStem.get(file.basename);
          if (byStem) coverSrc = app.vault.adapter.getResourcePath(byStem.path);
        }
        const item = itemFromNote({ path: file.path, basename: file.basename }, fm as Record<string, unknown>, coverSrc, target.kind);
        if (!item.coverSrc) {
          const byTitle = assetByStem.get(item.title) ?? assetByStem.get(sanitizeFileName(item.title));
          if (byTitle) item.coverSrc = app.vault.adapter.getResourcePath(byTitle.path);
        }
        if (!item.addedDate && typeof file.stat?.ctime === "number") {
          item.addedDate = todayIso(new Date(file.stat.ctime));
        }
        items.push(item);
      } catch {
        continue;
      }
    }
  }
  return items.filter((item) => item.title.length > 0);
}

function normalizeDatePatch(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = normalizeDate(value);
  if (!date) throw new Error("日期格式不正确");
  return date;
}

export async function updateTeleplay(app: App, path: string, patch: TeleplayPatch): Promise<void> {
  const file = app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) throw new Error("笔记不存在，可能已被移动或删除");

  const hasState = "state" in patch && patch.state !== undefined;
  const hasStartDate = "startDate" in patch && patch.startDate !== undefined;
  const hasFinishDate = "finishDate" in patch && patch.finishDate !== undefined;
  const hasWatchedEpisode = "watchedEpisode" in patch && patch.watchedEpisode !== undefined;
  const hasMyRating = "myRating" in patch && patch.myRating !== undefined;

  const nextStartDate = hasStartDate ? normalizeDatePatch(patch.startDate) : undefined;
  const nextFinishDate = hasFinishDate ? normalizeDatePatch(patch.finishDate) : undefined;

  let nextWatchedEpisode: number | null | undefined;
  if (hasWatchedEpisode) {
    if (patch.watchedEpisode === null) {
      nextWatchedEpisode = null;
    } else if (
      typeof patch.watchedEpisode === "number" &&
      Number.isInteger(patch.watchedEpisode) &&
      patch.watchedEpisode >= 1 &&
      patch.watchedEpisode <= 100000
    ) {
      nextWatchedEpisode = patch.watchedEpisode;
    } else {
      throw new Error("看到的集数需为正整数");
    }
  }

  let nextRating: number | null | undefined;
  if (hasMyRating) {
    if (patch.myRating === null) {
      nextRating = null;
    } else if (
      typeof patch.myRating === "number" &&
      Number.isInteger(patch.myRating) &&
      patch.myRating >= 1 &&
      patch.myRating <= 5
    ) {
      nextRating = patch.myRating;
    } else {
      throw new Error("评分需为 1–5 星");
    }
  }

  await app.fileManager.processFrontMatter(file, (fm) => {
    if (hasState && patch.state !== undefined) fm.state = patch.state;

    if (hasStartDate) {
      if (nextStartDate === null) delete fm.startDate;
      else fm.startDate = nextStartDate;
    }
    if (hasFinishDate) {
      if (nextFinishDate === null) delete fm.finishDate;
      else fm.finishDate = nextFinishDate;
    }
    if (hasWatchedEpisode) {
      if (nextWatchedEpisode === null) delete fm.watchedEpisode;
      else fm.watchedEpisode = nextWatchedEpisode;
    }
    if (hasMyRating) {
      if (nextRating === null) {
        delete fm.myRating;
        delete fm.myRatingStar;
      } else {
        fm.myRating = nextRating;
        fm.myRatingStar = starsFromRating(nextRating ?? null);
      }
    }
  });
}

function normalizeTitleKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function findNoteByTitle(app: App, dir: string, title: string): TFile | null {
  const target = normalizeTitleKey(title);
  if (!target) return null;
  for (const file of notesInDir(app, dir)) {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    const fmTitle = typeof fm?.title === "string" ? fm.title : "";
    if (normalizeTitleKey(fmTitle) === target || normalizeTitleKey(file.basename) === target) return file;
  }
  return null;
}

export async function deleteTeleplay(app: App, path: string): Promise<void> {
  const file = app.vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile)) throw new Error("笔记不存在，可能已被移动或删除");
  const trashed = await app.fileManager.trashFile(file);
  if (!trashed) throw new Error("删除失败");
}

export function findNoteByDoubanId(app: App, dirs: string[], doubanId: string): TFile | null {
  const seen = new Set<string>();
  for (const dir of dirs) {
    for (const file of notesInDir(app, dir)) {
      if (seen.has(file.path)) continue;
      seen.add(file.path);
      const fm = app.metadataCache.getFileCache(file)?.frontmatter;
      if (fm && sameDoubanId(fm.doubanId, doubanId)) return file;
    }
  }
  return null;
}

export async function ensureFolder(app: App, dir: string): Promise<void> {
  const target = normalizeVaultDir(dir);
  if (!target) return;
  let current = "";
  for (const part of target.split("/")) {
    current = current ? `${current}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(current)) {
      try {
        await app.vault.createFolder(current);
      } catch {
        // already created elsewhere
      }
    }
  }
}
