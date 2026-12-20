<div align="center">

![豆瓣追番追剧 — Douban Tracker for Obsidian](assets/banner.svg)

[English](README.md) | **简体中文**

[![Obsidian](https://img.shields.io/badge/Obsidian-1.5%2B-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Svelte](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![Tests](https://img.shields.io/badge/Vitest-107%20passing-6E9F18?logo=vitest&logoColor=white)](tests/)

</div>

**豆瓣追番追剧**（Douban Tracker）是一个桌面端 Obsidian 插件，用来管理你想看、在追、看完的电影、剧集、动漫和书籍。它提供独立的面板：封面卡片墙、搜索、筛选与排序，能直接从豆瓣搜索并导入条目（含封面、元数据与豆瓣链接），所有记录都以 Markdown frontmatter 的形式保存在你自己的库里——不依赖数据库或云端服务。

笔记本身就是数据源：面板读写 `500-Template/teleplay`、`500-Template/movie`、`500-Template/book` 三个目录（可在设置里修改），你依然可以像普通笔记一样打开、编辑或用其他插件检索它们。

---

## 功能特性

- **卡片墙面板** — 每部作品一张封面卡片，一眼看到分类、状态、评分、日期和已看集数。
- **四大分类** — 电影 / 剧集 / 动漫 / 书籍，顶栏按分类切换并显示数量；已有笔记按 frontmatter、所在目录或类型（如「动画」）自动归类，新导入的条目会写入对应目录。
- **组合筛选与搜索** — 可搜索标题、原名与别名；分类与状态（想看 / 在看 / 看完）可叠加筛选，例如「想看 + 电影」，还支持按类型、国家/地区筛选；排序支持开始日期、看完日期、我的评分、标题和添加时间。
- **详情抽屉** — 点开卡片即可改状态、填写开始/看完日期（切换状态时自动补当天）、为剧集/动漫记录「看到第几集」、打 1–5 星评分、查看添加日期、打开笔记或豆瓣页面，也可在确认后把笔记移到 Obsidian 回收站。
- **豆瓣搜索与导入** — 在弹窗里搜索豆瓣（结果按 电影 / 剧集 / 动漫 / 书籍 分组），或直接粘贴豆瓣链接 / 条目 ID。插件会抓取详情、下载封面到资源目录、生成笔记并写入 frontmatter，同时按豆瓣 ID 查重；对没有 `doubanId` 的旧书籍笔记还会按标题查重。 如果搜不到想找的内容，可以切到 **自定义条目** 页签手动添加：标题、分类、原名、年份、类型、国家/地区、导演/主演或作者、集数、简介，并可选本地封面图片。
- **添加日期** — 每个导入的条目都会记录添加日期（`addedDate`）；旧笔记没有该字段时用创建时间兜底。
- **喜欢的人** — 分组维护喜欢的演员、导演、作家。支持搜索、按角色筛选、显示每位成员添加日期；右键分组可添加 / 重命名 / 删除分组，右键成员可移动到其他分组或新建分组并移入。
- **跟随主题的界面** — 使用 Svelte 5 与手写 CSS，全部取自 Obsidian 主题变量，深浅色主题下都能正常显示。

---

## 安装

> 需要桌面版 **Obsidian 1.5.0 或更高版本**（Windows / macOS / Linux）。插件尚未上架 Obsidian 社区插件市场，目前需要从源码构建后手动安装。

1. 克隆仓库并安装依赖：

```bash
git clone https://github.com/Akira-Greyrat/obsidian-douban.git
cd obsidian-douban
npm install
```

2. 构建插件：

```bash
npm run build
```

3. 把 `manifest.json`、`main.js`、`styles.css` 三个文件复制到库的插件目录：

```
<你的库>/.obsidian/plugins/douban-tracker/
├── manifest.json
├── main.js
└── styles.css
```

4. 打开 Obsidian → **设置 → 第三方插件**，如未关闭安全模式请先关闭，然后启用 **豆瓣追番追剧**。

### 部署脚本（可选）

`npm run deploy` 会把这三个构建产物复制到环境变量 `OBSIDIAN_PLUGIN_DIR` 指定的目录：

```bash
OBSIDIAN_PLUGIN_DIR="/path/to/vault/.obsidian/plugins/douban-tracker" npm run deploy
```

重新构建后，在 Obsidian 中重载插件（或在设置里关闭再开启）即可生效。

---

## 使用方法

1. **打开面板** — 点击左侧栏的场记板图标，或在命令面板执行 **打开追番追剧面板**。
2. **浏览与筛选** — 顶栏分三行：
   - 搜索框、喜欢的人（爱心图标）、**＋ 添加条目**；
   - 分类（全部 / 电影 / 剧集 / 动漫 / 书籍），右侧是类型、国家/地区、排序下拉菜单；
   - 状态（全部 / 想看 / 在看 / 看完）。分类与状态可以同时生效，例如「想看 + 电影」。
3. **添加条目** — 点击 **＋ 添加条目**，可以输入作品名搜索豆瓣（建议输入较完整的片名）、粘贴豆瓣链接或条目 ID 导入，也可以切到 **自定义条目** 手动填写（搜索无结果时点「没有找到？添加自定义条目」也会直接跳到表单）。卡片会立即出现；重复导入同一部作品或添加同名条目会提示「已在库中」。
4. **编辑详情** — 点击卡片打开详情抽屉，修改会直接写回笔记 frontmatter；点击抽屉外部或按 `Esc` 关闭。
5. **喜欢的人** — 点击顶栏爱心图标打开弹窗，通过姓名和「角色 / 分组」下拉添加；右键分组或成员使用分组管理菜单（见上文）。

### 设置项

| 设置项 | 默认值 | 说明 |
| :--- | :--- | :--- |
| **剧集 / 动漫目录** | `500-Template/teleplay` | 扫描剧集、动漫笔记的目录；新导入的剧集/动漫也写到这里。 |
| **电影目录** | `500-Template/movie` | 扫描电影笔记的目录；新导入的电影写到这里。 |
| **书籍目录** | `500-Template/book` | 扫描书籍笔记的目录；新导入的书籍写到这里。 |
| **封面资源目录** | `500-Template/assets` | 下载的封面存放与查找的目录。 |
| **豆瓣 Cookie** | 留空 | 可选。仅当豆瓣接口要求验证时填写，只保存在本机插件的 `data.json` 中。 |
| **默认状态** | 想看 | 新导入条目使用的状态。 |

### 笔记字段说明

笔记就是普通的 Markdown 文件，插件读写以下 YAML 字段：

| 字段 | 含义 |
| :--- | :--- |
| `title`、`originalTitle`、`aliases` | 标题、原名与别名（都参与搜索）。 |
| `doubanId`、`url` | 豆瓣条目 ID 与页面地址。 |
| `category` | `movie` / `tv` / `anime` / `book`。旧笔记会按 `type`、所在目录或类型（如「动画」）推断。 |
| `type` | 旧字段：`movie`、`book` 或 `teleplay`。 |
| `state` | `wish`（想看）、`do`（在看）、`collect`（看完）。 |
| `startDate`、`finishDate` | `YYYY-MM-DD`；切换状态且为空时自动填入当天，也可以在详情抽屉里手动修改或清除。 |
| `watchedEpisode` | 剧集/动漫看到第几集。 |
| `myRating`、`myRatingStar` | 我的 1–5 星评分。 |
| `addedDate`、`createTime` | 添加日期与原导入时间。 |
| `episode`、`datePublished`、`genre`、`country`、`director`、`actor`、`author`、`score`、`desc`、`collectionDate`、`time`、`IMDb` | 从豆瓣抓取或旧笔记已有的元数据。 |

---

## 开发

技术栈：**TypeScript** + **Svelte 5** + **esbuild** + **Vitest**。

```bash
npm install
npm run dev        # 监听构建
npm run build      # 生产构建 -> main.js
npm run typecheck  # tsc --noEmit
npm test           # Vitest（107 个测试）
npm run deploy     # 复制构建产物到 OBSIDIAN_PLUGIN_DIR
```

```
src/
├── main.ts              # 插件入口：视图、侧边栏图标、命令、设置
├── settings.ts          # 设置页（目录、Cookie、默认状态）
├── types.ts             # 共享类型
├── data/                # 纯逻辑：状态规则、筛选、frontmatter、笔记读写、分类、喜欢的人
├── douban/              # 豆瓣搜索、条目详情、封面下载、导入流水线
└── ui/                  # Svelte 5 组件（面板、工具栏、卡片、详情抽屉、导入与喜欢的人弹窗）
tests/                   # Vitest 单元与集成测试（带内存版 Obsidian mock）
docs/superpowers/        # 设计文档与实现计划
```

设计文档见 [`docs/superpowers/specs/2026-12-19-douban-tracker-design.md`](docs/superpowers/specs/2026-12-19-douban-tracker-design.md)，实现计划见 [`docs/superpowers/plans/2026-12-20-douban-tracker.md`](docs/superpowers/plans/2026-12-20-douban-tracker.md)。

---

## 说明与限制

- **豆瓣接口非官方。** 搜索与详情来自豆瓣移动端接口（`m.douban.com/rexxar/api/v2/...`），并将旧版联想接口作为兜底。这些接口没有公开文档，可能随时改版、限流或要求验证；如果请求失败，可以在设置里填写 **豆瓣 Cookie** 试试。
- **搜索需要较完整的片名。** 豆瓣对很短或很泛的关键词（如「仰望」）匹配很差，建议输入更完整的作品名，例如「仰望半月的夜空」；也可以直接粘贴豆瓣链接或条目 ID。
- **仅支持桌面端。** 插件 manifest 已标记 `isDesktopOnly`。
- **请备份你的库。** 导入会创建笔记并下载图片，「删除笔记」会把文件移到 Obsidian 回收站，建议保持定期备份。
- **与豆瓣官方无关。** 本项目只是个人用来管理自己观影/阅读记录的工具。

---

## 许可证

[MIT](LICENSE) © 2026 Kiri
