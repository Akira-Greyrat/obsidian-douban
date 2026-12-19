export function normalizeVaultDir(dir: string): string {
  return dir
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
}

function splitPath(p: string): string[] {
  return p.split("/").filter((seg) => seg.length > 0);
}

export function relativeVaultPath(fromDir: string, toPath: string): string {
  const from = splitPath(normalizeVaultDir(fromDir));
  const to = splitPath(normalizeVaultDir(toPath));
  let i = 0;
  while (i < from.length && i < to.length && from[i] === to[i]) i++;
  const ups = from.length - i;
  return [...Array<string>(ups).fill(".."), ...to.slice(i)].join("/");
}

export function sanitizeFileName(name: string, maxLength = 80): string {
  const replaced = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
  const chars = Array.from(replaced);
  const truncated = chars
    .slice(0, maxLength)
    .join("")
    .replace(/[. ]+$/g, "");
  if (!truncated || /^[_\s]*$/.test(truncated)) return "未命名";
  return truncated;
}

export function disambiguateFileName(fileName: string, suffix: string): string {
  const dot = fileName.lastIndexOf(".");
  if (dot <= 0) return `${fileName}_${suffix}`;
  return `${fileName.slice(0, dot)}_${suffix}${fileName.slice(dot)}`;
}
