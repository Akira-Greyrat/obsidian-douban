import { TFile } from "obsidian";

export interface FakeNoteSeed {
  path: string;
  fm: Record<string, unknown>;
  content?: string;
  embeds?: { link: string }[];
}

interface Entry {
  file: TFile;
  content: string;
  fm: Record<string, unknown> | null;
  embeds: { link: string }[];
  binary?: ArrayBuffer;
}

function parentDirs(path: string): string[] {
  const parts = path.split("/");
  parts.pop();
  const dirs: string[] = [];
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    dirs.push(current);
  }
  return dirs;
}

export function createFakeApp(options?: { notes?: FakeNoteSeed[]; assets?: string[] }) {
  const entries = new Map<string, Entry>();
  const folders = new Set<string>();
  const created: string[] = [];
  const deleted: string[] = [];
  const createdFolders: string[] = [];

  const makeTFile = (path: string): TFile => new (TFile as unknown as new (p: string) => TFile)(path);

  const register = (
    path: string,
    fm: Record<string, unknown> | null,
    content = "",
    embeds: { link: string }[] = [],
  ): TFile => {
    const file = makeTFile(path);
    entries.set(path, { file, content, fm, embeds });
    for (const dir of parentDirs(path)) folders.add(dir);
    return file;
  };

  for (const note of options?.notes ?? []) {
    register(note.path, note.fm, note.content ?? "", note.embeds ?? []);
  }
  for (const asset of options?.assets ?? []) {
    register(asset, null, "", []);
  }

  const vault = {
    getMarkdownFiles: (): TFile[] =>
      [...entries.values()].map((e) => e.file).filter((f) => f.path.endsWith(".md")),
    getFiles: (): TFile[] => [...entries.values()].map((e) => e.file),
    getAbstractFileByPath: (path: string): unknown => {
      const entry = entries.get(path);
      if (entry) return entry.file;
      if (folders.has(path)) return {};
      return null;
    },
    createFolder: async (path: string): Promise<void> => {
      folders.add(path);
      createdFolders.push(path);
    },
    create: async (path: string, content: string): Promise<TFile> => {
      if (entries.has(path)) throw new Error("File already exists");
      const file = register(path, null, content);
      created.push(path);
      return file;
    },
    createBinary: async (path: string, data: ArrayBuffer): Promise<TFile> => {
      if (entries.has(path)) throw new Error("File already exists");
      const file = register(path, null, "");
      const entry = entries.get(path);
      if (entry) entry.binary = data;
      created.push(path);
      return file;
    },
    delete: async (file: TFile): Promise<void> => {
      entries.delete(file.path);
      deleted.push(file.path);
    },
    adapter: {
      getResourcePath: (path: string): string => `app://local/${path}`,
    },
  };

  const metadataCache = {
    getFileCache: (file: TFile) => {
      const entry = entries.get(file.path);
      if (!entry) return null;
      return {
        frontmatter: entry.fm ?? undefined,
        embeds: entry.embeds,
      };
    },
  };

  const fileManager = {
    trashFile: async (file: TFile): Promise<boolean> => {
      if (!entries.has(file.path)) return false;
      entries.delete(file.path);
      deleted.push(file.path);
      return true;
    },
    processFrontMatter: async (file: TFile, fn: (fm: Record<string, unknown>) => void): Promise<void> => {
      const entry = entries.get(file.path);
      if (!entry) throw new Error("missing file");
      if (!entry.fm) entry.fm = {};
      fn(entry.fm);
    },
  };

  return {
    app: { vault, metadataCache, fileManager },
    entries,
    folders,
    createdFolders,
    created,
    deleted,
    getContent: (path: string) => entries.get(path)?.content,
    getFrontmatter: (path: string) => entries.get(path)?.fm,
    getBinary: (path: string) => entries.get(path)?.binary,
  };
}
