# 豆瓣追番追剧管理插件 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `D:\Struggle\Workspace\Plugin\douban` 构建一个 Obsidian 桌面端插件，用独立的封面卡片墙面板管理 `500-Template/teleplay/` 下的追番追剧笔记：搜豆瓣导入新条目、记录整部的开始/看完日期与状态评分、筛选搜索，样式美观并适配深浅主题。

**Architecture:** TypeScript + Svelte 5（esbuild 打包成单文件 `main.js`）。纯逻辑（日期/状态规则、筛选排序、frontmatter 序列化、豆瓣 JSON 映射、路径与文件名）放 `src/` 下的无依赖模块并用 Vitest 测；Obsidian 相关的读写集中在 `src/data/notes.ts`，豆瓣网络请求集中在 `src/douban/client.ts`；界面是 `ItemView` 内挂载的 Svelte 组件树，组件只拿 props、不直接碰 vault（`ImportPanel` 直接调豆瓣 client 的纯网络函数）。

**Tech Stack:** TypeScript、Svelte 5（runes）、esbuild + esbuild-svelte、Vitest、Obsidian Plugin API（`requestUrl`、`processFrontMatter`、`ItemView`）。

**Spec:** `docs/superpowers/specs/2026-12-19-douban-tracker-design.md`

## Global Constraints

- 插件 id `douban-tracker`，显示名 `豆瓣追番追剧`，`minAppVersion` `1.5.0`，`isDesktopOnly: true`。
- 只读写设置中配置的笔记目录（默认 `500-Template/teleplay`）与封面目录（默认 `500-Template/assets`）；不改动其它笔记，不做批量迁移。
- 状态字段 `state` 取值 `wish`（想看）/ `do`（在看）/ `collect`（看完）；日期字段 `startDate`、`finishDate`，格式严格 `YYYY-MM-DD` 或空；评分字段 `myRating` 1–5 整数或空，同时维护 `myRatingStar`（`'★'.repeat(n)`）；`collectionDate` 只读保留。
- 状态改为 `do` 且 `startDate` 为空 → 填当天；改为 `collect` 且 `finishDate` 为空 → 填当天；改为 `wish` 不动日期；已有日期永远不被覆盖。
- 只改目标字段，保留笔记里其它字段与正文（编辑走 `app.fileManager.processFrontMatter`）。
- 豆瓣请求一律走 Obsidian `requestUrl`；手机端 `User-Agent` + `Referer: https://m.douban.com/`，设置里有 Cookie 才带 `Cookie` 请求头；不把 Cookie 写进日志、代码或仓库。
- 搜索用 `https://movie.douban.com/j/subject_suggest?q=<encodeURIComponent(q)>`（已验证返回 JSON 数组，条目含 `id/title/sub_title/year/episode/img/url/type`，`type !== "movie"` 的过滤掉）。
- 详情用 `https://m.douban.com/rexxar/api/v2/tv/<id>?for_mobile=1`，失败（例如电影条目返回 404）再试 `.../movie/<id>?for_mobile=1`（已验证无需 Cookie；`/movie/<tvId>` 会 301 到 `/tv`，所以必须先 `tv` 后 `movie`）。
- 新笔记文件名 `<sanitizeFileName(title)>.md`，重名加 `_<doubanId>`；封面文件名 `<sanitizeFileName(title)>.<ext>`，重名加 `_<doubanId>`；新笔记封面引用写相对路径（默认 `../assets/<文件名>`，由 `relativeVaultPath` 算出），不照抄旧笔记里失效的 `Template/assets/...`。
- 导入默认状态取设置 `defaultState`（默认 `wish`）并套用上面的日期联动；封面下载失败不阻断导入；详情抓取失败不创建任何文件；同一 `doubanId` 已存在则不重复创建。
- 所有界面文案用中文；颜色用 Obsidian CSS 变量与 `color-mix`/HSL 派生，深浅主题都成立；样式作用域限定在 `.douban-tracker-view` 内。
- 仓库不提交 `main.js`、`node_modules/`、`.probe/`；构建产物通过 `npm run deploy` 复制到库的 `.obsidian/plugins/douban-tracker/`。

## Review Focus

未在常规任务测试里自然覆盖、但最可能让用户踩坑的输入类/条件，各自在对应任务的测试里钉住：

1. **frontmatter 类型漂移**（`doubanId` 被 YAML 读成 number、`myRating` 是字符串 `"4"`、`genre` 是单个字符串而非数组）→ `itemFromNote` 必须归一化而不是崩溃或筛错；钉在 Task 4。
2. **脏日期值**（空串、`"2023-10-26 00:00:00"`、不存在的日期 `"2023-02-30"`）→ `normalizeDate` 返回 `null`，界面不显示乱码日期、保存前不写入非法值；钉在 Task 2。
3. **标题/简介里的危险字符**（Windows 禁用字符 `\ / : * ? " < > |`、结尾的点或空格、YAML 敏感的 `: `、换行）→ `sanitizeFileName` 与 `serializeFrontmatter` 生成的文件名与 YAML 仍合法可读；钉在 Task 4。
4. **状态切换误伤已有日期**（对已在看且已填开始日期的条目再点「在看」，或点到同一状态）→ `applyStatusChange` 不覆盖已有日期；钉在 Task 2。
5. **重复导入识别**（旧笔记里 `doubanId` 是数字，搜索结果是字符串）→ `sameDoubanId` 字符串比较一致；导入前用 `findNoteByDoubanId` 判断已存在；钉在 Task 4 与 Task 7。

---

### Task 1: 仓库脚手架与可加载的空壳插件

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `esbuild.config.mjs`, `scripts/deploy.mjs`, `manifest.json`, `styles.css`
- Create: `src/main.ts`, `src/ui/view.ts`, `src/ui/App.svelte`

**Interfaces:**
- Consumes: 无
- Produces: `src/main.ts` 默认导出 `DoubanTrackerPlugin extends Plugin`；`src/ui/view.ts` 导出 `VIEW_TYPE_TELEPLAY = "douban-teleplay-view"` 与 `class TeleplayView extends ItemView`（constructor `(leaf: WorkspaceLeaf, plugin: DoubanTrackerPlugin)`）；npm 脚本 `build`、`dev`、`deploy`、`test`、`typecheck`。

- [ ] **Step 1: 初始化 git 与基础配置文件**

```bash
cd "D:/Struggle/Workspace/Plugin/douban" && git init
```

`.gitignore`：

```
node_modules/
main.js
.probe/
*.log
```

`manifest.json`：

```json
{
  "id": "douban-tracker",
  "name": "豆瓣追番追剧",
  "version": "0.1.0",
  "minAppVersion": "1.5.0",
  "description": "用一个精致的面板管理追番追剧记录：搜豆瓣导入、记录开始/看完日期、筛选与搜索。",
  "author": "local",
  "isDesktopOnly": true
}
```

`package.json`（依赖版本交给 npm 解析，Svelte 必须是 5）：

```json
{
  "name": "douban-tracker",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "build": "node esbuild.config.mjs production",
    "dev": "node esbuild.config.mjs",
    "deploy": "node scripts/deploy.mjs",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  }
}
```

```bash
npm install --save-dev obsidian typescript esbuild esbuild-svelte svelte@^5 vitest @types/node
```

`tsconfig.json`：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts"]
}
```

`esbuild.config.mjs`：

```js
import esbuild from "esbuild";
import esbuildSvelte from "esbuild-svelte";

const prod = process.argv[2] === "production";

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  target: "es2022",
  platform: "browser",
  outfile: "main.js",
  external: ["obsidian", "electron"],
  conditions: ["svelte", "browser"],
  mainFields: ["svelte", "browser", "module", "main"],
  plugins: [esbuildSvelte({ compilerOptions: { runes: true } })],
  logLevel: "info",
  minify: prod,
  sourcemap: prod ? false : "inline",
  treeShaking: true,
});

if (prod) {
  await ctx.rebuild();
  await ctx.dispose();
} else {
  await ctx.watch();
}
```

`scripts/deploy.mjs`：

```js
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
```

- [ ] **Step 2: 写最小可加载的插件壳**

`styles.css`（先占位，Task 8 补全样式）：

```css
.douban-tracker-view {
  padding: 0;
}
```

`src/ui/App.svelte`（占位内容，Task 8 替换）：

```svelte
<script lang="ts">
  import type DoubanTrackerPlugin from "../main";
  let { plugin }: { plugin: DoubanTrackerPlugin } = $props();
</script>

<div class="dt-app">
  追番追剧面板（建设中）{plugin.manifest.version}
</div>
```

`src/ui/view.ts`：

```ts
import { ItemView, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import App from "./App.svelte";
import type DoubanTrackerPlugin from "../main";

export const VIEW_TYPE_TELEPLAY = "douban-teleplay-view";

export class TeleplayView extends ItemView {
  private component: ReturnType<typeof mount> | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: DoubanTrackerPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_TELEPLAY;
  }

  getDisplayText(): string {
    return "追番追剧";
  }

  getIcon(): string {
    return "clapperboard";
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("douban-tracker-view");
    this.component = mount(App, { target: this.contentEl, props: { plugin: this.plugin } });
  }

  async onClose(): Promise<void> {
    if (this.component) {
      unmount(this.component);
      this.component = null;
    }
  }
}
```

`src/main.ts`：

```ts
import { Plugin } from "obsidian";
import { TeleplayView, VIEW_TYPE_TELEPLAY } from "./ui/view";

export default class DoubanTrackerPlugin extends Plugin {
  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE_TELEPLAY, (leaf) => new TeleplayView(leaf, this));
    this.addRibbonIcon("clapperboard", "追番追剧", () => void this.activateTeleplayView());
    this.addCommand({
      id: "open-teleplay-board",
      name: "打开追番追剧面板",
      callback: () => void this.activateTeleplayView(),
    });
  }

  async activateTeleplayView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_TELEPLAY);
    if (existing.length > 0) {
      await this.app.workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_TYPE_TELEPLAY, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
}
```

- [ ] **Step 3: 构建、类型检查、部署并提交**

Run: `npm run build && npm run typecheck && npm run deploy`
Expected: 生成 `main.js`，无类型错误，打印 `deployed to D:/Struggle/Workspace/PersonalKnowledge/.obsidian/plugins/douban-tracker`。在 Obsidian 里启用「豆瓣追番追剧」后左侧出现 clapperboard 图标，点开看到占位文字。

```bash
git add -A && git commit -m "chore: scaffold Obsidian plugin with Svelte 5 build pipeline"
```

---

### Task 2: 共享类型、状态/日期规则与星串

**Files:**
- Create: `src/types.ts`, `src/data/status.ts`
- Test: `tests/status.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `src/types.ts`：`TeleplayState = "wish" | "do" | "collect"`；`TeleplayItem`（字段：`path, basename, title, originalTitle, aliases, doubanId, url, state, startDate, finishDate, myRating, doubanScore, episode, genres, countries, time, desc, director, actor, collectionDate, createTime, coverSrc`）；`TeleplayPatch`（可选 `state, startDate, finishDate, myRating`）；`DoubanSearchResult`（`id, title, subtitle, year, episode, poster, url`）；`DoubanSubjectDetail`（`doubanId, type, title, originalTitle, year, score, genres, datePublished, director, actor, aliases, countries, languages, durations, episodeCount, desc, url, posterUrl`）。
  - `src/data/status.ts`：`STATE_LABELS: Record<TeleplayState, string>`；`normalizeState(raw: unknown): TeleplayState | null`；`isValidIsoDate(value: unknown): value is string`；`normalizeDate(raw: unknown): string | null`；`todayIso(now?: Date): string`；`applyStatusChange(current: { startDate: string | null; finishDate: string | null }, next: TeleplayState, today: string): { state: TeleplayState; startDate: string | null; finishDate: string | null }`；`starsFromRating(rating: number | null): string`；`starsFromScore(score: number | null): string`。

- [ ] **Step 1: 写失败测试 `tests/status.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import {
  STATE_LABELS,
  applyStatusChange,
  isValidIsoDate,
  normalizeDate,
  normalizeState,
  starsFromRating,
  starsFromScore,
  todayIso,
} from "../src/data/status";

describe("normalizeState", () => {
  it("accepts the three douban states", () => {
    expect(normalizeState("wish")).toBe("wish");
    expect(normalizeState("do")).toBe("do");
    expect(normalizeState("collect")).toBe("collect");
  });
  it("maps unknown values to null", () => {
    expect(normalizeState("done")).toBeNull();
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState(3)).toBeNull();
  });
});

describe("dates", () => {
  it("validates real calendar dates only", () => {
    expect(isValidIsoDate("2023-10-26")).toBe(true);
    expect(isValidIsoDate("2023-02-30")).toBe(false);
    expect(isValidIsoDate("2023-13-01")).toBe(false);
    expect(isValidIsoDate("2023-1-5")).toBe(false);
    expect(isValidIsoDate(20231026)).toBe(false);
  });
  it("normalizes blank and malformed values to null", () => {
    expect(normalizeDate(" 2023-10-26 ")).toBe("2023-10-26");
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate("2023-10-26 00:00:00")).toBeNull();
    expect(normalizeDate("2023-02-30")).toBeNull();
    expect(normalizeDate(undefined)).toBeNull();
  });
  it("formats local date as YYYY-MM-DD", () => {
    expect(todayIso(new Date(2026, 11, 20, 0, 5))).toBe("2026-12-20");
  });
});

describe("applyStatusChange", () => {
  it("fills startDate when switching to do and it is empty", () => {
    expect(applyStatusChange({ startDate: null, finishDate: null }, "do", "2026-12-20")).toEqual({
      state: "do",
      startDate: "2026-12-20",
      finishDate: null,
    });
  });
  it("fills finishDate when switching to collect and it is empty", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "collect", "2026-12-20")).toEqual({
      state: "collect",
      startDate: "2026-01-01",
      finishDate: "2026-12-20",
    });
  });
  it("never overwrites existing dates", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: "2026-02-02" }, "collect", "2026-12-20")).toEqual({
      state: "collect",
      startDate: "2026-01-01",
      finishDate: "2026-02-02",
    });
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "do", "2026-12-20")).toEqual({
      state: "do",
      startDate: "2026-01-01",
      finishDate: null,
    });
  });
  it("keeps dates when switching back to wish", () => {
    expect(applyStatusChange({ startDate: "2026-01-01", finishDate: null }, "wish", "2026-12-20")).toEqual({
      state: "wish",
      startDate: "2026-01-01",
      finishDate: null,
    });
  });
});

describe("stars", () => {
  it("renders filled stars for ratings", () => {
    expect(starsFromRating(5)).toBe("★★★★★");
    expect(starsFromRating(1)).toBe("★");
    expect(starsFromRating(0)).toBe("");
    expect(starsFromRating(null)).toBe("");
  });
  it("converts 10-point scores to rounded filled stars", () => {
    expect(starsFromScore(8.5)).toBe("★★★★");
    expect(starsFromScore(8.6)).toBe("★★★★");
    expect(starsFromScore(9.0)).toBe("★★★★★");
    expect(starsFromScore(0)).toBe("");
    expect(starsFromScore(null)).toBe("");
  });
  it("has Chinese labels", () => {
    expect(STATE_LABELS).toEqual({ wish: "想看", do: "在看", collect: "看完" });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/status.test.ts`
Expected: FAIL，提示找不到 `../src/data/status`。

- [ ] **Step 3: 实现 `src/types.ts` 与 `src/data/status.ts`**

按 Interfaces 的字段与签名实现。要点：`isValidIsoDate` 先正则 `^\d{4}-\d{2}-\d{2}$` 再用 `Date.UTC` 回读年月日核对（排除 2 月 30 日）；`normalizeDate` 只 `trim` 后交给 `isValidIsoDate`；`todayIso` 用本地年月日补零；`starsFromRating` / `starsFromScore` 只输出实心星，评分范围外或空返回 `""`，`starsFromScore` 用 `Math.round(score / 2)`；`applyStatusChange` 只在前述空值且状态匹配时填 `today`。

- [ ] **Step 4: 运行测试与类型检查**

Run: `npx vitest run tests/status.test.ts && npm run typecheck`
Expected: 全部 PASS，无类型错误。

- [ ] **Step 5: 提交**

```bash
git add src/types.ts src/data/status.ts tests/status.test.ts
git commit -m "feat: add teleplay types, state/date rules and star helpers"
```

---

### Task 3: 筛选、排序、计数与分面

**Files:**
- Create: `src/data/filters.ts`
- Test: `tests/filters.test.ts`

**Interfaces:**
- Consumes: `TeleplayItem`, `TeleplayState`（Task 2）
- Produces（`src/data/filters.ts`）：
  - `TELEPLAY_STATE_FILTERS = ["all", "wish", "do", "collect"] as const`；`StateFilter = (typeof TELEPLAY_STATE_FILTERS)[number]`
  - `SortKey = "startDate" | "finishDate" | "myRating" | "title" | "createTime"`；`SortDir = "asc" | "desc"`
  - `FilterState { query: string; state: StateFilter; genre: string | null; country: string | null; sortKey: SortKey; sortDir: SortDir }`
  - `DEFAULT_FILTER: FilterState = { query: "", state: "all", genre: null, country: null, sortKey: "startDate", sortDir: "desc" }`
  - `filterItems(items: TeleplayItem[], f: FilterState): TeleplayItem[]`（只做搜索 + 状态 + 类型/国家过滤）
  - `sortItems(items: TeleplayItem[], key: SortKey, dir: SortDir): TeleplayItem[]`
  - `applyFilterState(items: TeleplayItem[], f: FilterState): TeleplayItem[]`（先 `filterItems` 再 `sortItems`，不修改入参）
  - `countByState(items: TeleplayItem[]): Record<StateFilter, number>`（`all` 为总数）
  - `collectFacets(items: TeleplayItem[]): { genres: string[]; countries: string[] }`（去重、按 `localeCompare(b, "zh-Hans-CN")` 排序）

- [ ] **Step 1: 写失败测试 `tests/filters.test.ts`**

测试里用工厂函数造 `TeleplayItem`（只覆盖被断言字段，其余给默认值）。用例：

```ts
import { describe, expect, it } from "vitest";
import type { TeleplayItem } from "../src/types";
import {
  DEFAULT_FILTER,
  applyFilterState,
  collectFacets,
  countByState,
  filterItems,
  sortItems,
} from "../src/data/filters";

function item(partial: Partial<TeleplayItem>): TeleplayItem {
  return {
    path: "500-Template/teleplay/x.md",
    basename: "x",
    title: "x",
    originalTitle: null,
    aliases: [],
    doubanId: null,
    url: null,
    state: null,
    startDate: null,
    finishDate: null,
    myRating: null,
    doubanScore: null,
    episode: null,
    genres: [],
    countries: [],
    time: null,
    desc: null,
    director: [],
    actor: [],
    collectionDate: null,
    createTime: null,
    coverSrc: null,
    ...partial,
  };
}

const data = [
  item({ path: "a", title: "孤独摇滚！", originalTitle: "ぼっち・ざ・ろっく！", aliases: ["Bocchi"], state: "collect", startDate: "2026-01-01", finishDate: "2026-03-01", myRating: 5, genres: ["动画", "音乐"], countries: ["日本"], createTime: "2026-03-02 10:00:00" }),
  item({ path: "b", title: "0.5的男人", originalTitle: "0.5の男", state: "do", startDate: "2026-12-01", genres: ["剧情"], countries: ["日本"], createTime: "2026-12-02 10:00:00" }),
  item({ path: "c", title: "漫长的季节", state: "wish", genres: ["剧情", "悬疑"], countries: ["中国大陆"], createTime: "2026-12-03 10:00:00" }),
  item({ path: "d", title: "未分类条目", state: null, genres: ["剧情"] }),
];

// 断言：
// filterItems(data, {...DEFAULT_FILTER, query: "bocchi"}) → [a]（别名、大小写不敏感）
// query: "0.5" → [b]；query: "   " → 全部 4 条
// query: "摇滚" → [a]（中文标题子串）
// state: "do" → [b]；state: "all" → 4 条
// genre: "剧情" → [b, c, d]；country: "日本" → [a, b]
// query "剧情"? 不匹配（搜索不看 genre）→ 空
// sortItems(data, "startDate", "desc") 中 a 在 b 前，c、d（无日期）排最后
// sortItems(data, "myRating", "desc") → a 第一，空评分排最后
// sortItems(data, "title", "asc") 以 "0.5" 开头
// applyFilterState 不修改原数组顺序
// countByState(data) → { all: 4, wish: 1, do: 1, collect: 1 }
// collectFacets(data)：genres 含且仅含 {"动画","剧情","悬疑","音乐"}、长度 4 且无重复；
// countries 含且仅含 {"日本","中国大陆"}、长度 2 且无重复；并按 localeCompare(b, "zh-Hans-CN") 升序
```

（把上面注释里的每条断言写成独立 `it(...)`，使用 `expect(...).toEqual(...)`。）

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/filters.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现 `src/data/filters.ts`**

规则：`query` 先 `trim().toLowerCase()`，为空则不过滤，否则在 `title`、`originalTitle`、`aliases` 中做包含匹配；`state`、`genre`、`country` 为精确匹配，`null` 视为不限；`filterItems` 不排序；`sortItems` 复制数组后排序，空值（`null`/`""`/`undefined`）无论升降序都排最后；`title` 用 `localeCompare(b, "zh-Hans-CN")`；日期与 `createTime` 按字符串比较；`myRating` 按数值比较；相等时保持原顺序（JS 稳定排序即可）。

- [ ] **Step 4: 运行测试与类型检查**

Run: `npx vitest run tests/filters.test.ts && npm run typecheck`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/data/filters.ts tests/filters.test.ts
git commit -m "feat: add teleplay filtering, sorting, counts and facets"
```

---

### Task 4: 路径与文件名、frontmatter 序列化、笔记归一化

**Files:**
- Create: `src/data/paths.ts`, `src/data/frontmatter.ts`
- Test: `tests/paths.test.ts`, `tests/frontmatter.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `TeleplayItem`、`TeleplayState`、`DoubanSubjectDetail`、`normalizeState`、`normalizeDate`、`starsFromScore`
- Produces:
  - `src/data/paths.ts`：`normalizeVaultDir(dir: string): string`；`relativeVaultPath(fromDir: string, toPath: string): string`；`sanitizeFileName(name: string, maxLength?: number): string`（默认 80）；`disambiguateFileName(fileName: string, suffix: string): string`
  - `src/data/frontmatter.ts`：`type FrontmatterValue = string | number | string[] | null`；`serializeFrontmatter(fields: Record<string, FrontmatterValue>): string`（输出带首尾 `---` 行并以换行结尾）；`itemFromNote(file: { path: string; basename: string }, fm: Record<string, unknown>, coverSrc: string | null): TeleplayItem`；`sameDoubanId(a: unknown, b: string): boolean`；`buildImportedFields(detail: DoubanSubjectDetail, opts: { state: TeleplayState; startDate: string | null; finishDate: string | null; createTime: string }): Record<string, FrontmatterValue>`；`buildNoteBody(coverRelPath: string | null): string`

- [ ] **Step 1: 写失败测试 `tests/paths.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { disambiguateFileName, normalizeVaultDir, relativeVaultPath, sanitizeFileName } from "../src/data/paths";

describe("normalizeVaultDir", () => {
  it("trims slashes and converts backslashes", () => {
    expect(normalizeVaultDir(" /500-Template/teleplay/ ")).toBe("500-Template/teleplay");
    expect(normalizeVaultDir("500-Template\\assets")).toBe("500-Template/assets");
    expect(normalizeVaultDir("/")).toBe("");
  });
});

describe("relativeVaultPath", () => {
  it("computes posix relative path between vault dirs", () => {
    expect(relativeVaultPath("500-Template/teleplay", "500-Template/assets/x.jpg")).toBe("../assets/x.jpg");
    expect(relativeVaultPath("500-Template/assets", "500-Template/assets/covers/x.jpg")).toBe("covers/x.jpg");
    expect(relativeVaultPath("500-Template/teleplay", "500-Template/teleplay/x.md")).toBe("x.md");
  });
});

describe("sanitizeFileName", () => {
  it("replaces windows-forbidden characters and trims trailing dots/spaces", () => {
    expect(sanitizeFileName('命运石之门 0: 重启? "A/B"')).toBe("命运石之门 0_ 重启_ _A_B_");
    expect(sanitizeFileName(" 标题... ")).toBe("标题");
    expect(sanitizeFileName("///")).toBe("未命名");
    expect(sanitizeFileName("")).toBe("未命名");
  });
  it("truncates to 80 characters by default", () => {
    expect(sanitizeFileName("长".repeat(100))).toBe("长".repeat(80));
  });
});

describe("disambiguateFileName", () => {
  it("inserts suffix before the last extension", () => {
    expect(disambiguateFileName("foo.md", "36247982")).toBe("foo_36247982.md");
    expect(disambiguateFileName("孤.独摇滚.md", "35366293")).toBe("孤.独摇滚_35366293.md");
  });
});
```

- [ ] **Step 2: 写失败测试 `tests/frontmatter.test.ts`**

覆盖 Review Focus 第 1、3、5 条与导入字段。用例要点（写成多个 `it`）：

```ts
import { describe, expect, it } from "vitest";
import type { DoubanSubjectDetail } from "../src/types";
import { buildImportedFields, buildNoteBody, itemFromNote, sameDoubanId, serializeFrontmatter } from "../src/data/frontmatter";

// 1) serializeFrontmatter
expect(
  serializeFrontmatter({
    title: "标题: 副标题",
    tags: [],
    genre: ["剧情", "家庭"],
    myRating: null,
    desc: "多行\n描述",
    score: 8.5,
  }),
).toBe(
  '---\ntitle: "标题: 副标题"\ntags: []\ngenre:\n  - 剧情\n  - 家庭\nmyRating:\ndesc: "多行\\n描述"\nscore: 8.5\n---\n',
);
// 安全纯量保持不加引号：serializeFrontmatter({ a: "0.5的男人", b: ["60分钟"] })
// → "---\na: 0.5的男人\nb:\n  - 60分钟\n---\n"；空字符串 → `a: ""`

// 2) itemFromNote 归一化（数字 doubanId、字符串 myRating、单字符串 genre、脏日期）
const item = itemFromNote(
  { path: "500-Template/teleplay/a.md", basename: "a" },
  {
    doubanId: 36247982, title: "0.5的男人", state: "collect", myRating: "4",
    startDate: "", finishDate: "2026-12-01 00:00:00", genre: "剧情", country: ["日本"],
    episode: "5", score: "8.5", aliases: ["x"], tags: [], url: "https://movie.douban.com/subject/36247982/",
    createTime: "2026-06-06 09:25:41", collectionDate: "2023-10-26",
  },
  "app://local/cover.jpg",
);
// 断言：doubanId "36247982"；title "0.5的男人"；state "collect"；myRating 4；startDate null；
// finishDate null（带时间的日期被丢弃）；genres ["剧情"]；countries ["日本"]；episode 5；
// doubanScore 8.5；aliases ["x"]；collectionDate "2023-10-26"；createTime "2026-06-06 09:25:41"；
// coverSrc "app://local/cover.jpg"；url 保留。

// 3) itemFromNote 缺 title 用 basename；state 非法 → null；myRating 9 → null；空 fm → 安全默认值
// 4) sameDoubanId(36247982, "36247982") === true；sameDoubanId("abc", "abc") === true；sameDoubanId(undefined, "1") === false

// 5) buildImportedFields(detail, opts)
const detail: DoubanSubjectDetail = {
  doubanId: "36247982", type: "tv", title: "0.5的男人", originalTitle: "0.5の男", year: "2023",
  score: 8.6, genres: ["剧情", "家庭"], datePublished: "2023-05-28", director: ["冲田修一"],
  actor: ["松田龙平"], aliases: ["0.5 no Otoko"], countries: ["日本"], languages: ["日语"],
  durations: ["60分钟"], episodeCount: 5, desc: "立花一家", url: "https://movie.douban.com/subject/36247982/",
  posterUrl: "https://img3.doubanio.com/x.jpg",
};
// opts { state: "do", startDate: "2026-12-20", finishDate: null, createTime: "2026-12-20 08:00:00" }
// 断言 fields 至少包含：
// doubanId "36247982", title "0.5的男人", type "teleplay", score 8.6, scoreStar "★★★★",
// myRating null, myRatingStar "", originalTitle "0.5の男", genre ["剧情","家庭"], datePublished "2023-05-28",
// director ["冲田修一"], actor ["松田龙平"], author [], tags [], state "do",
// url "https://movie.douban.com/subject/36247982/", aliases ["0.5 no Otoko"], country ["日本"],
// language ["日语"], IMDb "", time "60分钟", episode 5, startDate "2026-12-20", finishDate null,
// createTime "2026-12-20 08:00:00", collectionDate "", desc "立花一家"

// 6) buildNoteBody("../assets/0.5的男人.jpg") === "![image](../assets/0.5的男人.jpg)\n\nComment: \n"
//    buildNoteBody(null) === "Comment: \n"
```

- [ ] **Step 3: 运行确认失败**

Run: `npx vitest run tests/paths.test.ts tests/frontmatter.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 4: 实现 `src/data/paths.ts` 与 `src/data/frontmatter.ts`**

实现要点：
- 纯字符串操作，不 `import node:path`（插件跑在浏览器环境）。
- `sanitizeFileName`：把 `/[\\/:*?"<>|\u0000-\u001f]/g` 换成 `_`，去首尾空白，去结尾的 `.` 和空白，按 `maxLength`（默认 80）截断后再去尾部空白/点，空则 `"未命名"`。
- `serializeFrontmatter`：非数组值：`null` → `key:`；number → `key: 8.5`；string 为空 → `key: ""`；字符串匹配 `/^[\p{L}\p{N}][\p{L}\p{N} ._()（）\-/·]*$/u` 且不以空格结尾 → 原样，否则 `JSON.stringify(s)`。数组：空 → `key: []`；非空 → `key:` 后每项一行 `  - <按标量规则序列化>`。
- `itemFromNote`：用 Task 2 的 `normalizeState` / `normalizeDate` 归一化；`myRating` 接受 1–5 的整数或可转成整数的数字字符串，越界/非法为 `null`；`episode` 同理要求正整数；`score` 转有限数字或 `null`；字符串数组字段（`aliases/genre/country/desc 之外的 director/actor/tags`）接受数组或单个字符串，过滤空串；`title` 空则用 `file.basename`；`originalTitle`、`url`、`time`、`desc`、`createTime`、`collectionDate` 取字符串否则 `null`；`doubanId` 用 `String()` 归一，空为 `null`；`coverSrc` 原样传入。
- `buildImportedFields` 字段顺序与值按测试第 5 条；`scoreStar` 用 `starsFromScore(detail.score)`；`time` 为 `durations.join(" / ")`；`episode` 为 `episodeCount ?? ""`；`startDate`/`finishDate` 为 `opts` 传入值（`null` 即空）；`collectionDate` 固定 `""`。
- `sameDoubanId(a, b)`：`a !== null && a !== undefined && String(a).trim() === b.trim()`。

- [ ] **Step 5: 运行测试与类型检查**

Run: `npx vitest run tests/paths.test.ts tests/frontmatter.test.ts && npm run typecheck`
Expected: PASS；`DoubanSubjectDetail` 已在 Task 2 定义，类型检查通过。

- [ ] **Step 6: 提交**

```bash
git add src/data/paths.ts src/data/frontmatter.ts tests/paths.test.ts tests/frontmatter.test.ts
git commit -m "feat: add path, filename, frontmatter and note normalization helpers"
```

---

### Task 5: 豆瓣搜索、详情客户端与解析

**Files:**
- Create: `src/douban/parse.ts`, `src/douban/client.ts`
- Test: `tests/douban.test.ts`

**Interfaces:**
- Consumes: `DoubanSearchResult`、`DoubanSubjectDetail`（Task 2）
- Produces:
  - `src/douban/parse.ts`：`parseSearchResults(raw: unknown): DoubanSearchResult[]`；`mapRexxarSubject(raw: unknown): DoubanSubjectDetail`（缺 `id` 或 `title` 时 `throw new Error("豆瓣返回的数据不完整")`）；`parseDoubanInput(raw: string): { kind: "id"; id: string } | { kind: "query"; query: string }`
  - `src/douban/client.ts`：`searchDouban(query: string, cookie: string): Promise<DoubanSearchResult[]>`；`fetchSubjectDetail(doubanId: string, cookie: string): Promise<DoubanSubjectDetail>`；`downloadImage(url: string, cookie: string): Promise<{ data: ArrayBuffer; ext: string }>`

- [ ] **Step 1: 写失败测试 `tests/douban.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { mapRexxarSubject, parseDoubanInput, parseSearchResults } from "../src/douban/parse";

describe("parseSearchResults", () => {
  const raw = [
    {
      title: "孤独摇滚！",
      img: "https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2880400525.jpg",
      sub_title: "ぼっち・ざ・ろっく！",
      year: "2022",
      episode: "12",
      url: "https://movie.douban.com/subject/35366293/?suggest=%E5%AD%A4%E7%8B%AC%E6%91%87%E6%BB%9A",
      id: "35366293",
      type: "movie",
    },
    { title: "某本书", img: "https://x/y.jpg", sub_title: "", year: "2020", episode: "", url: "https://book.douban.com/subject/111/", id: "111", type: "book" },
  ];

  it("keeps movie entries and strips the suggest query from url", () => {
    expect(parseSearchResults(raw)).toEqual([
      {
        id: "35366293",
        title: "孤独摇滚！",
        subtitle: "ぼっち・ざ・ろっく！",
        year: "2022",
        episode: "12",
        poster: "https://img9.doubanio.com/view/photo/s_ratio_poster/public/p2880400525.jpg",
        url: "https://movie.douban.com/subject/35366293/",
      },
    ]);
  });

  it("returns [] for malformed payloads", () => {
    expect(parseSearchResults(null)).toEqual([]);
    expect(parseSearchResults({ error: "rate limit" })).toEqual([]);
    expect(parseSearchResults([{ id: 1 }])).toEqual([]);
  });
});

describe("mapRexxarSubject", () => {
  const raw = {
    id: "36247982", title: "0.5的男人", original_title: "0.5の男", year: "2023", type: "tv", subtype: "tv",
    rating: { value: 8.6, count: 31111, star_count: 4.5, max: 10 },
    pic: { large: "https://img3.doubanio.com/view/photo/m_ratio_poster/public/p2896778168.jpg", normal: "https://img3.doubanio.com/view/photo/s_ratio_poster/public/p2896778168.jpg" },
    episodes_count: 5, durations: ["60分钟"], genres: ["剧情", "家庭"], countries: ["日本"],
    pubdate: ["2023-05-28(日本)"], intro: "立花一家\n\n决定改建。\n",
    directors: [{ name: "冲田修一" }], actors: [{ name: "松田龙平" }],
    aka: ["0.5 no Otoko"], languages: ["日语"],
    url: "https://movie.douban.com/subject/36247982/", tags: [],
  };

  it("maps tv fields onto DoubanSubjectDetail", () => {
    expect(mapRexxarSubject(raw)).toEqual({
      doubanId: "36247982",
      type: "tv",
      title: "0.5的男人",
      originalTitle: "0.5の男",
      year: "2023",
      score: 8.6,
      genres: ["剧情", "家庭"],
      datePublished: "2023-05-28",
      director: ["冲田修一"],
      actor: ["松田龙平"],
      aliases: ["0.5 no Otoko"],
      countries: ["日本"],
      languages: ["日语"],
      durations: ["60分钟"],
      episodeCount: 5,
      desc: "立花一家 决定改建。",
      url: "https://movie.douban.com/subject/36247982/",
      posterUrl: "https://img3.doubanio.com/view/photo/m_ratio_poster/public/p2896778168.jpg",
    });
  });

  it("handles movie payloads with zero rating/episodes", () => {
    const movie = { ...raw, type: "movie", subtype: "movie", rating: { value: 0 }, episodes_count: 0, pubdate: ["1994-09-10(美国)"], intro: "" };
    const mapped = mapRexxarSubject(movie);
    expect(mapped.type).toBe("movie");
    expect(mapped.score).toBeNull();
    expect(mapped.episodeCount).toBeNull();
    expect(mapped.desc).toBeNull();
    expect(mapped.datePublished).toBe("1994-09-10");
  });

  it("throws when id or title is missing", () => {
    expect(() => mapRexxarSubject({ title: "x" })).toThrow();
    expect(() => mapRexxarSubject({ id: "1" })).toThrow();
  });
});

describe("parseDoubanInput", () => {
  it("recognizes bare ids and subject links, otherwise treats as query", () => {
    expect(parseDoubanInput("36247982")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput(" https://movie.douban.com/subject/36247982/?suggest=x ")).toEqual({ kind: "id", id: "36247982" });
    expect(parseDoubanInput("https://m.douban.com/movie/subject/35366293/")).toEqual({ kind: "id", id: "35366293" });
    expect(parseDoubanInput("1917")).toEqual({ kind: "query", query: "1917" });
    expect(parseDoubanInput("  孤独摇滚 ")).toEqual({ kind: "query", query: "孤独摇滚" });
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/douban.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现 `src/douban/parse.ts`**

- `parseSearchResults`：非数组返回 `[]`；每项要求 `typeof id === "string" && typeof title === "string"`，否则丢弃；`type` 存在且不是 `"movie"` 时丢弃；`url` 输出 `https://movie.douban.com/subject/${id}/`；其余字段统一字符串或 `null`（空串转 `null`）。
- `mapRexxarSubject`：对 unknown 做防御式读取；数组字段`genres/countries/languages/aka/durations` 过滤空串；`directors/actors` 取每项 `name`；`datePublished` 取 `pubdate[0]` 开头的 `YYYY-MM-DD`，没有则用 `year`；`score` 为 `rating.value > 0` 时的数值，否则 `null`；`episodeCount` 为正数才保留；`desc` 为 `intro` 把 `/\s*\n\s*/g` 换成空格并 `trim`，空则 `null`；`posterUrl` 取 `pic.large ?? pic.normal`；`type` 取原始 `type === "movie" ? "movie" : "tv"`；`originalTitle/year` 空转 `null`。
- `parseDoubanInput`：`trim` 后，`^\d{5,}$` → id；匹配 `/douban\.com\/(?:[a-z]+\/)?subject\/(\d+)/` → id；否则 `{ kind: "query", query: trimmed }`。

- [ ] **Step 4: 实现 `src/douban/client.ts`**

用 `import { requestUrl } from "obsidian"`。常量：`UA` 用桌面 Chrome（或 iPhone UA）字符串，请求头带 `User-Agent`、`Referer: https://m.douban.com/`、`Origin: https://m.douban.com`；`cookie` 非空时加 `Cookie`。函数：
- `searchDouban`：`GET https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(query)}`，`requestUrl({ url, headers }).text()`，`JSON.parse` 后 `parseSearchResults`；失败抛出中文错误 `搜索豆瓣失败，请稍后再试`（把原错误放 `cause`）。
- `fetchSubjectDetail`：校验 `^\d+$`；循环 `["tv", "movie"]`，请求 `https://m.douban.com/rexxar/api/v2/${kind}/${doubanId}?for_mobile=1`，用 `throw: false` 并检查 `status >= 200 && status < 300`，成功则 `JSON.parse(resp.text)` 交 `mapRexxarSubject` 返回；两者都失败抛出 `未找到该豆瓣条目，或豆瓣接口暂时不可用`。
- `downloadImage`：`requestUrl({ url, headers, throw: false })`，`status` 非 2xx 或缺 `arrayBuffer`、字节数为 0 时抛错；`ext` 从 URL 路径取扩展名（`jpeg` 归一成 `jpg`，无扩展名默认 `jpg`），返回 `{ data: resp.arrayBuffer, ext }`。

- [ ] **Step 5: 运行测试与类型检查**

Run: `npx vitest run tests/douban.test.ts && npm run typecheck`
Expected: PASS。

- [ ] **Step 6: 真实接口冒烟（临时脚本，不提交）**

Run: 写一个临时 `scripts/probe.mjs` 用 `fetch` 打一次 suggest 与 rexxar 两个接口，确认返回结构与测试 fixture 一致后删除。
Expected: suggest 返回数组、rexxar 的 `/tv/36247982` 返回 200 JSON。

- [ ] **Step 7: 提交**

```bash
git add src/douban/parse.ts src/douban/client.ts tests/douban.test.ts
git commit -m "feat: add Douban search, subject detail and image client"
```

---

### Task 6: 插件设置、库内笔记读写与主插件接线

**Files:**
- Create: `src/settings.ts`, `src/data/notes.ts`
- Modify: `src/main.ts`（加载/保存设置、注册设置页、向视图传参）
- Modify: `src/ui/view.ts`（无必要改动，保持传 `plugin`）
- Test: 无新增纯逻辑单测（`itemFromNote` 等已在 Task 4 覆盖）；以 `npm run typecheck` 与后续任务联调验证

**Interfaces:**
- Consumes: Task 2 的 `TeleplayItem`、`TeleplayPatch`、`TeleplayState`、`starsFromRating`、`normalizeDate`；Task 4 的 `itemFromNote`、`sameDoubanId`、`normalizeVaultDir`、`sanitizeFileName`
- Produces:
  - `src/settings.ts`：`interface DoubanTrackerSettings { notesDir: string; assetsDir: string; cookie: string; defaultState: TeleplayState }`；`DEFAULT_SETTINGS`（`notesDir: "500-Template/teleplay"`, `assetsDir: "500-Template/assets"`, `cookie: ""`, `defaultState: "wish"`）；`class DoubanTrackerSettingTab extends PluginSettingTab`（constructor `(app: App, plugin: DoubanTrackerPlugin)`；四项设置，目录项 onChange 先过 `normalizeVaultDir`，结果为空则忽略本次修改、保留原值）
  - `src/main.ts` 的 `DoubanTrackerPlugin` 新增 `settings: DoubanTrackerSettings` 与 `saveSettings(): Promise<void>`；`onload` 里 `await this.loadSettings()`、`this.addSettingTab(new DoubanTrackerSettingTab(this.app, this))`
  - `src/data/notes.ts`：
    - `scanTeleplays(app: App, dirs: { notesDir: string; assetsDir: string }): TeleplayItem[]`
    - `updateTeleplay(app: App, path: string, patch: TeleplayPatch): Promise<void>`
    - `findNoteByDoubanId(app: App, notesDir: string, doubanId: string): TFile | null`
    - `ensureFolder(app: App, dir: string): Promise<void>`

- [ ] **Step 1: 实现 `src/settings.ts`**

用 Obsidian `PluginSettingTab` / `Setting` / `App`。四项：笔记目录（`Text` 输入，变更时 `normalizeVaultDir`，为空则忽略本次修改不保存）、封面资源目录（同上）、豆瓣 Cookie（`TextArea`，说明写「可选；仅当豆瓣接口要求验证时填写，只保存在本机插件数据里」）、默认状态（`Dropdown`，选项 wish/do/collect，中文标签用 `STATE_LABELS`）。所有修改后 `await plugin.saveSettings()`。

- [ ] **Step 2: 修改 `src/main.ts` 接入设置**

`loadSettings()`：`Object.assign({}, DEFAULT_SETTINGS, await this.loadData())`。`onload` 中加载设置、注册设置页；`saveSettings()` 调 `this.saveData(this.settings)`。

- [ ] **Step 3: 实现 `src/data/notes.ts`**

- `ensureFolder`：空串直接返回；用 `app.vault.getAbstractFileByPath(dir)` 判断存在；不存在则递归确保父目录后 `app.vault.createFolder(dir)`，已存在捕获异常忽略。
- `scanTeleplays`：取 `app.vault.getMarkdownFiles()` 中路径以 `normalizeVaultDir(dirs.notesDir) + "/"` 开头的文件；对每个文件取 `app.metadataCache.getFileCache(file)`，无 `frontmatter` 则跳过；封面：从 `cache.embeds` 找第一个扩展名为图片（jpg/jpeg/png/webp/gif/avif）的引用，取 `link` 最后一段文件名，在 `app.vault.getFiles()` 中以「路径位于 `assetsDir + "/"` 且 `name` 相等」找文件，命中则 `app.vault.adapter.getResourcePath(found.path)`，否则 `null`；返回 `itemFromNote({ path: file.path, basename: file.basename }, fm, coverSrc)`，并过滤掉 `title` 为空的项（理论上不会）。整个 scan 包在 try/catch 里，单文件异常跳过。
- `updateTeleplay`：取 `const file = app.vault.getAbstractFileByPath(path)`，不是 `TFile` 则 `throw new Error("笔记不存在，可能已被移动或删除")`；`await app.fileManager.processFrontMatter(file, (fm) => { ... })`：`patch` 中出现的 `state` 直接赋；`startDate/finishDate` 为 `null` 或空字符串时 `delete fm[key]`，否则赋 `YYYY-MM-DD`（先用 `normalizeDate` 校验，非法则抛错不写）；`myRating` 为 `null` 时删除 `myRating` 与 `myRatingStar`，为 1–5 整数时写 `myRating` 与 `starsFromRating`，其余抛错。
- `findNoteByDoubanId`：遍历 `notesDir` 下 Markdown 文件的 `metadataCache` frontmatter，用 `sameDoubanId(fm.doubanId, doubanId)` 命中即返回 `TFile`。

- [ ] **Step 4: 类型检查与构建**

Run: `npm run typecheck && npm run build`
Expected: 通过。若 `PluginSettingTab`/`Setting` 类型报错，按 `obsidian` 类型定义修正调用签名。

- [ ] **Step 5: 提交**

```bash
git add src/settings.ts src/data/notes.ts src/main.ts
git commit -m "feat: add plugin settings and vault notes access"
```

---

### Task 7: 豆瓣导入流水线

**Files:**
- Create: `src/douban/import.ts`
- Test: 无新增纯逻辑单测（聚合层，依赖的纯函数已被 Task 2/4/5 覆盖）；用类型检查与 Task 10 联调验证

**Interfaces:**
- Consumes: `fetchSubjectDetail`、`downloadImage`（Task 5）；`buildImportedFields`、`buildNoteBody`、`relativeVaultPath`、`disambiguateFileName`、`sanitizeFileName`（Task 4）；`scanTeleplays` 不需要，但用 `findNoteByDoubanId`、`ensureFolder`（Task 6）；`applyStatusChange`、`todayIso`（Task 2）
- Produces `src/douban/import.ts`：
  - `interface ImportOptions { notesDir: string; assetsDir: string; defaultState: TeleplayState; cookie: string }`
  - `importDoubanSubject(app: App, doubanId: string, opts: ImportOptions): Promise<{ path: string; existed: boolean }>`
  - 行为：①`findNoteByDoubanId` 命中直接返回 `{ path: file.path, existed: true }`；②`fetchSubjectDetail(doubanId, opts.cookie)`；③`applyStatusChange({ startDate: null, finishDate: null }, opts.defaultState, todayIso())` 得初始状态与日期；④尝试 `downloadImage(detail.posterUrl, opts.cookie)`，任何错误仅返回 `null`（不阻断）；⑤`ensureFolder` 确保 assetsDir；有封面时确定封面文件名：`${sanitizeFileName(detail.title)}.${ext}`，若 `app.vault.getAbstractFileByPath(assetsPath)` 已存在则换成 `${sanitizeFileName(detail.title)}_${doubanId}.${ext}`，`vault.createBinary` 写入（已存在同名跳过创建，直接复用该路径）；⑥`ensureFolder` 确保 notesDir；笔记文件名 `${sanitizeFileName(detail.title)}.md`，路径已存在则 `disambiguateFileName(..., doubanId)`（仍存在再加时间戳避免覆盖）；用 `buildImportedFields` + `serializeFrontmatter` + `buildNoteBody(coverRelPath)` 生成内容，`vault.create(notePath, content)`；若创建笔记失败且本次新建了封面文件，尽力删除封面后再抛出；⑦成功返回 `{ path: notePath, existed: false }`。

- [ ] **Step 1: 实现 `src/douban/import.ts`**

按上面 Interfaces 的 ①–⑦ 实现。`createTime` 用本地时间格式 `YYYY-MM-DD HH:mm:ss`（自行补零格式化，不用外部库）；`coverRelPath = relativeVaultPath(notesDir, coverPath)`；`coverPath`/`notePath` 都先 `normalizeVaultDir` 配置后再拼接。

- [ ] **Step 2: 类型检查与构建**

Run: `npm run typecheck && npm run build`
Expected: 通过。

- [ ] **Step 3: 提交**

```bash
git add src/douban/import.ts
git commit -m "feat: add Douban subject import pipeline"
```

---

### Task 8: 主面板——卡片墙、搜索、筛选、排序与基础样式

**Files:**
- Create: `src/ui/placeholder.ts`, `src/ui/Stars.svelte`, `src/ui/Card.svelte`, `src/ui/Toolbar.svelte`
- Modify: `src/ui/App.svelte`（替换占位为完整列表界面）、`styles.css`（完整样式）
- Test: `tests/placeholder.test.ts`

**Interfaces:**
- Consumes: `scanTeleplays`（Task 6）、`applyFilterState` / `filterItems` / `countByState` / `collectFacets` / `DEFAULT_FILTER` / `FilterState`（Task 3）、`STATE_LABELS`（Task 2）、`starsFromRating`（Task 4 使用的 Task 2 函数）
- Produces:
  - `src/ui/placeholder.ts`：`coverPlaceholder(title: string): { initial: string; background: string }`（按标题首字符 code point 做确定性色相，返回 `linear-gradient(160deg, hsl(H 45% 55%), hsl((H+40)%360 50% 38%))`，空标题 initial 为 `"?"`）
  - `src/ui/Stars.svelte`：props `{ value: number | null; max?: number; editable?: boolean; size?: "sm" | "md" | "lg"; onRate?: (v: number | null) => void }`
  - `src/ui/Card.svelte`：props `{ item: TeleplayItem; onOpen: (item: TeleplayItem) => void }`
  - `src/ui/Toolbar.svelte`：props `{ filter: FilterState; counts: Record<StateFilter, number>; facets: { genres: string[]; countries: string[] }; onchange: (patch: Partial<FilterState>) => void; onAdd: () => void }`
  - `src/ui/App.svelte`：props `{ plugin: DoubanTrackerPlugin }`；内部持有 `items`、`filter`、`selectedPath`、`showImport`（后两者 Task 9/10 才用到，可先声明）与 `$derived` 的可见列表；`onMount` 里注册 vault/metadata 事件（debounce 120ms 后重扫，卸载时 `offref`）。

- [ ] **Step 1: 写 `placeholder` 失败测试 `tests/placeholder.test.ts`**

断言：`coverPlaceholder("孤独摇滚！").initial === "孤"`；`coverPlaceholder("")` 的 `initial === "?"`；同一标题两次调用结果深度相等；两个不同标题的 `background` 不强制不同（只断言格式匹配 `/^linear-gradient\(160deg, hsl\(\d+ 45% 55%\), hsl\(\d+ 50% 38%\)\)$/`）。

Run: `npx vitest run tests/placeholder.test.ts` → Expected: FAIL。

- [ ] **Step 2: 实现 `src/ui/placeholder.ts`**

首字符取 `Array.from(title.trim())[0]`；哈希用 codePoint 的简单累积（如 `h = (h * 31 + cp) % 360`）后 `+ 137` 再取模 360，颜色串自增 40 取模。

- [ ] **Step 3: 实现 `Stars.svelte`、`Card.svelte`、`Toolbar.svelte`**

- `Stars.svelte`：Svelte 5 runes；`editable` 时每个星是 `<button type="button">`，点击第 n 颗：`onRate?.(value === n ? null : n)`（再点一次当前满分可清空）；不可编辑时渲染 `<span>`（`sm` 尺寸只显示一个 ★ + 数字或星串，直接显示 `"★".repeat(value)`）。用 `aria-label="n 星"`。
- `Card.svelte`：整个卡片是一个 `<button class="dt-card">` 或带 `role="button" tabindex="0"` 的 `div`（用 button 更省心，样式重置 `text-align: left; font: inherit; background: none; border: none`）；封面区 2:3 比例 `aspect-ratio: 2 / 3`，`item.coverSrc` 有值时 `<img loading="lazy">`，否则用 `coverPlaceholder(item.title)` 做背景的占位块显示 initial；下方标题（`-webkit-line-clamp: 2`）；状态徽标（`item.state` 有值用 `STATE_LABELS[item.state]`，否则显示「未分类」，对应 class `dt-badge dt-state-${item.state ?? "none"}`）；可选的星与日期行（`finishDate` 优先显示 `看完 YYYY-MM-DD`，否则 `startDate` 显示 `开始 YYYY-MM-DD`，否则有 `episode` 显示 `N 集`）。
- `Toolbar.svelte`：搜索框（`type="search"`，`value={filter.query}`，`oninput` 调 `onchange({ query: ... })`，placeholder「搜索标题、原名、别名…」）；状态分段按钮组：全部 / 想看 / 在看 / 看完，每个显示 `STATE_LABELS` 与 `counts[key]`，当前选中加 `active` class；类型、国家两个 `<select>`，首项「全部类型」/「全部国家」值为 `""`，其余来自 `facets`；排序 `<select>` 把 `{sortKey}:{sortDir}` 编码成值（选项：最近开始、最近看完、我的评分、标题、最近添加，各带降序/升序两项即可）；右侧按钮「＋ 添加条目」调 `onAdd`。所有选项 `onchange` 调 `onchange(...)`，`country`/`genre` 选空时传 `null`。

- [ ] **Step 4: 实现 `App.svelte`（列表部分）**

- `onMount`：`refresh()`；注册 `app.vault.on("create" | "delete" | "rename", scheduleRefresh)` 与 `app.metadataCache.on("changed", scheduleRefresh)`，`scheduleRefresh` 用 `setTimeout` 120ms 合并；onMount 返回清理函数逐个 `offref` 并 `clearTimeout`。
- `refresh()`：`items = scanTeleplays(app, { notesDir: plugin.settings.notesDir, assetsDir: plugin.settings.assetsDir })`；若 `selectedPath` 已不在 items 中则置 `null`。
- `$derived`：`visible = applyFilterState(items, filter)`；`counts = countByState(filterItems(items, { ...filter, state: "all" }))`；`facets = collectFacets(items)`。
- 模板：根 `.dt-app`（纵向 flex，`height: 100%`，不滚动整页，仅卡片区滚动）；顶部 `Toolbar`；中部卡片区 `.dt-grid`（`$effect` 不需要，滚动容器自带 `overflow-y: auto`），`visible.length === 0` 时显示空态（有 `items.length === 0`：「还没有追番记录，点右上角『添加条目』从豆瓣导入」；否则「没有符合条件的条目」+ 一个「清除筛选」按钮把 `filter` 重置为 `{ ...DEFAULT_FILTER }`）；否则 `#each visible as item (item.path)` 渲染 `Card`，`onOpen={(it) => (selectedPath = it.path)}`。
- 顶栏 `onAdd={() => (showImport = true)}`（导入弹窗本身 Task 10 接入，先留空/占位）。

- [ ] **Step 5: 写完整 `styles.css`**

在 `.douban-tracker-view` 下建立设计变量与样式：`--dt-gap`、`--dt-radius: var(--radius-m, 8px)`；`.dt-app` 背景 `var(--background-primary)`、文字 `var(--text-normal)`；工具栏 sticky 顶部、`background: var(--background-primary)`、底部分隔线 `var(--background-modifier-border)`；搜索框与下拉用 `var(--background-secondary)`、边框 `var(--background-modifier-border)`、聚焦环 `var(--interactive-accent)`；状态分段按钮圆角胶囊，选中态 `background: color-mix(in srgb, var(--interactive-accent) 18%, transparent)`、文字 `var(--interactive-accent)`；卡片网格 `display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 18px 16px; padding: 18px 20px 40px;`；卡片封面圆角、`overflow: hidden`、阴影 `0 2px 8px rgb(0 0 0 / 0.12)`，hover `transform: translateY(-3px)` 与更大阴影，`transition: transform 160ms ease, box-shadow 160ms ease`；状态色：在看用 `var(--color-blue, #3b82f6)`，看完用 `var(--color-green, #22c55e)`，想看用 `var(--color-orange, #f59e0b)` 系（用 `color-mix` 生成浅底 + 深字，深浅主题都可读），未分类 `var(--text-muted)`；星色 `#f5b301`；占位块文字白色大号居中；底部留白保证滚动舒适。可加 `@media (prefers-reduced-motion: reduce)` 去掉过渡。

- [ ] **Step 6: 构建、类型检查、部署**

Run: `npx vitest run && npm run typecheck && npm run build && npm run deploy`
Expected: 全部通过。在 Obsidian 重载插件打开面板：能看到 62 篇笔记的卡片墙，封面缺失的显示占位块；搜索「孤独」、切状态、选类型/国家、换排序，列表即时变化；清空搜索恢复全部。

- [ ] **Step 7: 提交**

```bash
git add src/ui/placeholder.ts src/ui/Stars.svelte src/ui/Card.svelte src/ui/Toolbar.svelte src/ui/App.svelte styles.css tests/placeholder.test.ts
git commit -m "feat: add teleplay board view with cards, toolbar and styles"
```

---

### Task 9: 详情面板——改状态、日期与评分

**Files:**
- Create: `src/ui/DetailPanel.svelte`
- Modify: `src/ui/App.svelte`（渲染详情抽屉、实现 `handleUpdate`、`openNote`、`openDouban`）

**Interfaces:**
- Consumes: `updateTeleplay`（Task 6）、`applyStatusChange`、`todayIso`、`isValidIsoDate`、`STATE_LABELS`（Task 2）、`Stars.svelte`（Task 8）
- Produces:
  - `src/ui/DetailPanel.svelte` props：`{ item: TeleplayItem; onClose: () => void; onUpdate: (patch: TeleplayPatch) => void; onOpenNote: () => void; onOpenUrl: () => void }`
  - `App.svelte` 中 `handleUpdate(patch: TeleplayPatch): Promise<void>`

- [ ] **Step 1: 实现 `DetailPanel.svelte`**

结构：遮罩 `.dt-overlay`（点击遮罩关闭，`onClose`；面板内点击 `stopPropagation`）+ 右侧抽屉 `.dt-drawer`（宽 `min(440px, 92vw)`，`overflow-y: auto`，背景 `var(--background-primary)`，左侧分隔与阴影）。内容：
- 顶部：大封面（`aspect-ratio: 2/3`，宽约 160px，圆角；无封面用 `coverPlaceholder` 占位）+ 标题、原名；右上角关闭按钮 `×`（`aria-label="关闭"`）。
- 元信息行：类型（`genres.join(" / ")`）、国家、年份从 `datePublished` 取前 4 位、`episode` 集、`time`、`doubanScore`（显示「豆瓣 8.6」）、`director/actor` 前几位（用 `、` 连接，为空不显示该行）。
- 状态分段按钮：想看 / 在看 / 看完，点击调 `onUpdate({ state })`，当前态高亮。
- 日期：两个 `<input type="date">`（开始追、看完），`value={item.startDate ?? ""}`，`onchange` 取 `e.currentTarget.value`，空串传 `null`，否则原样传值；每个日期右侧一个「清除」小按钮（有值才显示），点击 `onUpdate({ startDate: null })` / `{ finishDate: null }`。日期输入旁展示 `collectionDate` 只读文字（「豆瓣标记：YYYY-MM-DD」，有值才显示）。
- 我的评分：`<Stars value={item.myRating} editable size="lg" onRate={(v) => onUpdate({ myRating: v })} />`。
- 简介：`item.desc` 有值才显示，段落 `line-height: 1.7`，`color: var(--text-muted)`。
- 底部操作按钮：「打开笔记」`onOpenNote`、「在豆瓣打开」`onOpenUrl`（`item.url` 为空时禁用）。`.dt-app` 根加 `aria-hidden` 不必须，抽屉加 `role="dialog" aria-modal="true"`。

- [ ] **Step 2: 在 `App.svelte` 接入**

- `selected = $derived(items.find((i) => i.path === selectedPath) ?? null)`；`{#if selected}` 渲染 `<DetailPanel item={selected} onClose={() => (selectedPath = null)} onUpdate={handleUpdate} onOpenNote={() => openNote(selected.path)} onOpenUrl={() => selected.url && openDouban(selected.url)} />`。
- `handleUpdate(patch)`：
  - 取当前 item；若 `patch.state` 存在，用 `applyStatusChange(item, patch.state, todayIso())` 得出 `{ state, startDate, finishDate }` 覆盖到最终 patch（这样状态切换自动补日期且不覆盖已有日期）；若 patch 里显式带了日期且非空但 `!isValidIsoDate`，`new Notice("日期格式不正确")` 并返回不保存。
  - `await updateTeleplay(app, item.path, finalPatch)`；成功后立即在 `items` 里用新值替换该条（乐观更新，避免等 metadata 事件闪一下），再 `refresh()`；catch 时 `new Notice("保存失败：" + (e instanceof Error ? e.message : String(e)))`。
- `openNote(path)`：`const f = app.vault.getAbstractFileByPath(path); if (f instanceof TFile) await app.workspace.getLeaf("tab").openFile(f);`；`openDouban(url)`：`window.open(url)`。

- [ ] **Step 3: 样式**

抽屉滑入动画（`transform: translateX(100%)` → `0`，220ms ease；`prefers-reduced-motion` 关闭）、遮罩半透明 `rgb(0 0 0 / 0.35)` 淡入；分段按钮与日期输入复用工具栏风格；按钮用 `var(--interactive-accent)` 与 `var(--text-on-accent)`，次要按钮用 `var(--background-secondary)`。

- [ ] **Step 4: 构建、类型检查、部署与验证**

Run: `npx vitest run && npm run typecheck && npm run build && npm run deploy`
Expected: 通过。在 Obsidian 打开面板点任一卡片：抽屉显示完整信息；点「在看」→ 笔记 frontmatter 多出 `state: do` 且若 `startDate` 为空自动写当天；手动改/清日期、点星评分后，打开笔记看 frontmatter 只对应字段变化，其它字段和正文不变；「打开笔记」「在豆瓣打开」可用；深色主题下抽屉、徽标、按钮清晰可读。

- [ ] **Step 5: 提交**

```bash
git add src/ui/DetailPanel.svelte src/ui/App.svelte
git commit -m "feat: add detail panel for editing status, dates and rating"
```

---

### Task 10: 豆瓣导入弹窗

**Files:**
- Create: `src/ui/ImportPanel.svelte`
- Modify: `src/ui/App.svelte`（`showImport` 时渲染导入弹窗，提供 `onImport` 并处理刷新/通知）

**Interfaces:**
- Consumes: `searchDouban`、`parseDoubanInput`（Task 5）、`importDoubanSubject`、`ImportOptions`（Task 7）
- Produces: `src/ui/ImportPanel.svelte` props `{ cookie: string; onImport: (doubanId: string) => Promise<{ path: string; existed: boolean }>; onClose: () => void; onOpenNote: (path: string) => void }`

- [ ] **Step 1: 实现 `ImportPanel.svelte`**

- 弹窗居中（`.dt-modal-overlay` + `.dt-modal`，宽 `min(620px, 92vw)`，最大高 `80vh`，圆角、阴影；遮罩点击关闭、面板阻止冒泡）。
- 顶部标题「从豆瓣添加」+ 关闭按钮。
- 搜索行：输入框（placeholder「搜番名/剧名，或粘贴豆瓣链接、条目 ID」，`onkeydown` 回车触发搜索）+ 「搜索」按钮；搜索中按钮禁用显示「搜索中…」。
- 搜索逻辑：`import { parseDoubanInput } from "../douban/parse"; import { searchDouban } from "../douban/client";`。`const parsed = parseDoubanInput(query);` 若 `parsed.kind === "id"` 直接生成一条结果 `{ id: parsed.id, title: "豆瓣条目 " + parsed.id, subtitle: null, year: null, episode: null, poster: null, url: "https://movie.douban.com/subject/" + parsed.id + "/" }` 并跳过搜索；否则 `await searchDouban(parsed.query, cookie)`。搜索失败或空结果在结果区显示中文提示（「没有搜到结果，试试更短的关键词」/「搜索失败，请稍后再试」）。
- 结果列表：每项左侧小封面（无图用 `coverPlaceholder` 占位方块），右侧标题 + 副标题 + 年份/集数；整项可点击。点击后该项进入「导入中…」禁用态，调用 `const res = await onImport(r.id)`；若 `res.existed` 则该项旁显示「已在库中」并出现「打开笔记」按钮（调 `onOpenNote(res.path)`），不显示成功；否则显示「已导入 ✓」并保留「打开笔记」按钮，父组件已刷新列表。单个失败显示「导入失败，请重试」并恢复可点。
- 状态用 Svelte 5 runes：`query`、`results`、`loading`、`searchError`、`busyId`、`imported`（`Record<string, { path: string; existed: boolean }>`）、`failedId`。

- [ ] **Step 2: 在 `App.svelte` 接入**

- 顶栏「添加条目」置 `showImport = true`；`{#if showImport}` 渲染 `<ImportPanel cookie={plugin.settings.cookie} onClose={() => (showImport = false)} onOpenNote={(path) => openNote(path)} onImport={handleImport} />`。
- `handleImport(doubanId)`：
  ```ts
  const opts: ImportOptions = {
    notesDir: plugin.settings.notesDir,
    assetsDir: plugin.settings.assetsDir,
    defaultState: plugin.settings.defaultState,
    cookie: plugin.settings.cookie,
  };
  const res = await importDoubanSubject(app, doubanId, opts);
  refresh();
  if (!res.existed) new Notice(`已导入：${res.path.split("/").pop()?.replace(/\.md$/, "") ?? ""}`);
  return res;
  ```
  错误直接向上抛给 `ImportPanel` 展示，不弹额外 Notice。

- [ ] **Step 3: 样式**

结果列表项 hover 背景 `var(--background-modifier-hover)`；导入按钮/状态标签做好间距；弹窗出现带轻微缩放淡入（`prefers-reduced-motion` 关闭）。

- [ ] **Step 4: 构建、类型检查、部署与验证**

Run: `npx vitest run && npm run typecheck && npm run build && npm run deploy`
Expected: 通过。Obsidian 里打开面板 →「＋ 添加条目」→ 搜一个未在库里的番/剧（如「孤独摇滚」）→ 出现结果 → 点导入：面板列表出现新卡片，`500-Template/teleplay/` 下生成笔记（frontmatter 含新字段、默认状态对应设置项、日期按联动规则填写），封面图存进 `500-Template/assets/` 且笔记正文引用路径能显示图片；再搜同一部导入，提示已在库中不重复建文件；粘贴 `https://movie.douban.com/subject/36247982/` 能直接导入/识别已有；断网时搜索报错提示且本地列表照常可用。

- [ ] **Step 5: 提交**

```bash
git add src/ui/ImportPanel.svelte src/ui/App.svelte
git commit -m "feat: add Douban import panel"
```

---

### Task 11: 端到端验证与收尾

**Files:**
- Modify: 需要修复的文件（视验证结果）

**Interfaces:**
- Consumes: 全部前置任务
- Produces: 可交付的插件源码与部署产物

- [ ] **Step 1: 跑全套自动检查**

Run: `npm test && npm run typecheck && npm run build && npm run deploy`
Expected: 单测全绿、类型检查与构建通过、部署成功。

- [ ] **Step 2: 按 Spec §8 做冒烟清单**

在 Obsidian 重载插件后逐项确认并记录结果：
1. 面板列出全部 62 篇现有笔记，封面按文件名从 `500-Template/assets` 解析显示，找不到的显示占位；不修改任何已有笔记。
2. 状态分段/类型/国家/关键词（含别名、大小写）/排序结果正确，计数随其它筛选变化。
3. 改一篇的 `state`/`startDate`/`finishDate`/`myRating` 写回正确，空闲日期按规则自动填当天，已有日期不被覆盖；笔记其它字段与正文未变；刷新或重启后状态保持。
4. 导入一个豆瓣新条目（番/剧、电影各试一个）：笔记字段、文件名、封面、正文符合约定；重复导入被识别；封面下载失败（断网或改坏图片 URL 模拟）仍生成笔记且无裂图引用。
5. 设置页改目录/默认状态后行为生效；Cookie 留空时搜索导入可用（若个别接口要求验证再填）。
6. 深色、浅色主题下界面可读；窄窗口下卡片墙自动换行、抽屉不溢出。

- [ ] **Step 3: 修复发现的问题并再跑检查**

每修一处后重新 `npm test && npm run typecheck && npm run build && npm run deploy`，提交对应修复。

- [ ] **Step 4: 最终提交**

```bash
git add -A && git commit -m "chore: finish end-to-end verification and fixes"
```
