import { App, TFile } from "obsidian";
import type { TeleplayItem, TeleplayPatch } from "../types";
import { itemFromNote, sameDoubanId } from "./frontmatter";
import { normalizeVaultDir } from "./paths";
import { normalizeDate, starsFromRating } from "./status";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif)$/i;

function notesInDir(app: App, notesDir: string): TFile[] {
  const dir = normalizeVaultDir(notesDir);
  if (!dir) return [];
  const prefix = `${dir}/`;
  return app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(prefix));
}

export function scanTeleplays(app: App, dirs: { notesDir: string; assetsDir: string }): TeleplayItem[] {
  const files = notesInDir(app, dirs.notesDir);
  const assetsDir = normalizeVaultDir(dirs.assetsDir);
  const assetPrefix = assetsDir ? `${assetsDir}/` : "";
  const assetByName = new Map<string, TFile>();
  if (assetPrefix) {
    for (const file of app.vault.getFiles()) {
      if (file.path.startsWith(assetPrefix) && !assetByName.has(file.name)) {
        assetByName.set(file.name, file);
      }
    }
  }

  const items: TeleplayItem[] = [];
  for (const file of files) {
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

      items.push(
        itemFromNote({ path: file.path, basename: file.basename }, fm as Record<string, unknown>, coverSrc),
      );
    } catch {
      continue;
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
  const hasMyRating = "myRating" in patch && patch.myRating !== undefined;

  const nextStartDate = hasStartDate ? normalizeDatePatch(patch.startDate) : undefined;
  const nextFinishDate = hasFinishDate ? normalizeDatePatch(patch.finishDate) : undefined;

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

export function findNoteByDoubanId(app: App, notesDir: string, doubanId: string): TFile | null {
  for (const file of notesInDir(app, notesDir)) {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm && sameDoubanId(fm.doubanId, doubanId)) return file;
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
