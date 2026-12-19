import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const dest =
  process.env.OBSIDIAN_PLUGIN_DIR ??
  "D:/Struggle/Workspace/PersonalKnowledge/.obsidian/plugins/douban-tracker";
mkdirSync(dest, { recursive: true });
for (const f of ["manifest.json", "main.js", "styles.css"]) {
  copyFileSync(f, join(dest, f));
}
console.log("deployed to", dest);
