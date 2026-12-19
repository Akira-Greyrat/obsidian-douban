import { App, TFile } from "obsidian";
import type { TeleplayState } from "../types";
import { buildImportedFields, buildNoteBody, serializeFrontmatter } from "../data/frontmatter";
import { ensureFolder, findNoteByDoubanId } from "../data/notes";
import { disambiguateFileName, normalizeVaultDir, relativeVaultPath, sanitizeFileName } from "../data/paths";
import { applyStatusChange, todayIso } from "../data/status";
import { downloadImage, fetchSubjectDetail } from "./client";

export interface ImportOptions {
  notesDir: string;
  assetsDir: string;
  defaultState: TeleplayState;
  cookie: string;
}

function formatDateTime(now: Date): string {
  const y = now.getFullYear();
  const mo = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const mi = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

export async function importDoubanSubject(
  app: App,
  doubanId: string,
  opts: ImportOptions,
): Promise<{ path: string; existed: boolean }> {
  const notesDir = normalizeVaultDir(opts.notesDir);
  const assetsDir = normalizeVaultDir(opts.assetsDir);

  const existing = findNoteByDoubanId(app, notesDir, doubanId);
  if (existing) return { path: existing.path, existed: true };

  const detail = await fetchSubjectDetail(doubanId, opts.cookie);
  const status = applyStatusChange({ startDate: null, finishDate: null }, opts.defaultState, todayIso());

  let cover: { data: ArrayBuffer; ext: string } | null = null;
  if (detail.posterUrl) {
    try {
      cover = await downloadImage(detail.posterUrl, opts.cookie);
    } catch {
      cover = null;
    }
  }

  const safeTitle = sanitizeFileName(detail.title);
  const savedCover = cover ? await saveCover(app, assetsDir, safeTitle, detail.doubanId, cover) : null;
  const coverPath = savedCover?.path ?? null;

  await ensureFolder(app, notesDir);
  const notePath = nextNotePath(app, notesDir, safeTitle, detail.doubanId);

  const fields = buildImportedFields(detail, {
    state: status.state,
    startDate: status.startDate,
    finishDate: status.finishDate,
    createTime: formatDateTime(new Date()),
  });
  const coverRelPath = coverPath ? relativeVaultPath(notesDir, coverPath) : null;
  const content = `${serializeFrontmatter(fields)}\n${buildNoteBody(coverRelPath)}`;

  try {
    const file = await app.vault.create(notePath, content);
    return { path: file.path, existed: false };
  } catch (e) {
    if (savedCover?.created) {
      try {
        const coverFile = app.vault.getAbstractFileByPath(savedCover.path);
        if (coverFile instanceof TFile) await app.vault.delete(coverFile, true);
      } catch {
        // best effort cleanup
      }
    }
    throw e;
  }
}

async function saveCover(
  app: App,
  assetsDir: string,
  safeTitle: string,
  doubanId: string,
  cover: { data: ArrayBuffer; ext: string },
): Promise<{ path: string; created: boolean }> {
  await ensureFolder(app, assetsDir);
  const build = (name: string) => (assetsDir ? `${assetsDir}/${name}` : name);

  let coverPath = build(`${safeTitle}.${cover.ext}`);
  if (app.vault.getAbstractFileByPath(coverPath)) {
    coverPath = build(`${safeTitle}_${doubanId}.${cover.ext}`);
  }
  if (app.vault.getAbstractFileByPath(coverPath)) return { path: coverPath, created: false };
  await app.vault.createBinary(coverPath, cover.data);
  return { path: coverPath, created: true };
}

function nextNotePath(app: App, notesDir: string, safeTitle: string, doubanId: string): string {
  const build = (name: string) => (notesDir ? `${notesDir}/${name}` : name);
  let notePath = build(`${safeTitle}.md`);
  if (!app.vault.getAbstractFileByPath(notePath)) return notePath;

  notePath = build(disambiguateFileName(`${safeTitle}.md`, doubanId));
  if (!app.vault.getAbstractFileByPath(notePath)) return notePath;

  return build(disambiguateFileName(`${safeTitle}.md`, `${doubanId}_${Date.now()}`));
}
