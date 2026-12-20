<div align="center">

![豆瓣追番追剧 — Douban Tracker for Obsidian](assets/banner.svg)

**English** | [简体中文](README.zh-CN.md)

[![Obsidian](https://img.shields.io/badge/Obsidian-1.5%2B-7C3AED?logo=obsidian&logoColor=white)](https://obsidian.md/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Svelte](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![Tests](https://img.shields.io/badge/Vitest-107%20passing-6E9F18?logo=vitest&logoColor=white)](tests/)

</div>

**Douban Tracker** (`豆瓣追番追剧`) is a desktop-only Obsidian plugin for keeping track of the movies, TV series, anime and books you want to watch or read, are watching, or have finished. It gives you a dedicated card-wall board with search, filters and sorting, imports titles straight from Douban (with covers, metadata and a Douban link), and stores everything as plain Markdown frontmatter inside your vault — no database, no cloud dependency.

Your notes stay the source of truth: the board reads and writes the `500-Template/teleplay`, `500-Template/movie` and `500-Template/book` folders (configurable), so you can still open, edit or grep your records like any other Obsidian note.

---

## Features

- **Card-wall board** — cover cards for every title, with category badge, status, rating stars, dates and episode progress at a glance.
- **Four media categories** — 电影 (Movies) / 剧集 (TV) / 动漫 (Anime) / 书籍 (Books), shown as tabs with live counts. Existing notes are classified by frontmatter, folder or genre; new imports go to the matching folder.
- **Combined filtering & search** — search title, original title and aliases; filter by category and status (想看 / 在看 / 看完) at the same time, plus genre and country/region; sort by start date, finish date, my rating, title, or date added.
- **Detail drawer** — click any card to change status, set start/finish dates (auto-filled when a status changes), record *watched episode* for TV and anime, rate 1–5 stars, view the added date, open the note or the Douban page, or delete the note to the Obsidian trash with one confirmation.
- **Douban search & import** — search Douban from the modal (results grouped as Movies / TV / Anime / Books), or paste a Douban subject URL / ID. The plugin fetches details, downloads the cover into your assets folder, creates the note with frontmatter and guards against duplicates (by Douban ID, and by title for older book notes without one). If search doesn't find the title, switch to the **自定义条目** (Custom entry) tab to add it manually — title, category, original title, year, genres, country/region, director/actor or author, episode count, synopsis and an optional local cover image.
- **Added date** — every imported title records the date it was added (`addedDate`); old notes fall back to their creation time.
- **Favorites** — keep lists of favorite actors, directors and authors in custom groups. Favorites support search, role filtering, per-member added dates, and right-click context menus: right-click a group to add / rename / delete groups, right-click a member to move it to another group.
- **Theme-aware UI** — built with Svelte 5 and hand-written CSS using Obsidian theme variables, so it works in both light and dark themes.

---

## Installation

> Requires **Obsidian 1.5.0 or newer** on desktop (Windows / macOS / Linux). The plugin is not yet published to the Obsidian Community Plugins directory, so install it manually from source.

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/Akira-Greyrat/obsidian-douban.git
cd obsidian-douban
npm install
```

2. Build the plugin:

```bash
npm run build
```

3. Copy `manifest.json`, `main.js` and `styles.css` into your vault:

```
<your-vault>/.obsidian/plugins/douban-tracker/
├── manifest.json
├── main.js
└── styles.css
```

4. Open Obsidian → **Settings → Community plugins**, turn off Restricted Mode if needed, and enable **豆瓣追番追剧**.

### Deploy helper (optional)

`npm run deploy` copies the three build files to the directory in the `OBSIDIAN_PLUGIN_DIR` environment variable:

```bash
OBSIDIAN_PLUGIN_DIR="/path/to/vault/.obsidian/plugins/douban-tracker" npm run deploy
```

Reload Obsidian (or toggle the plugin off and on) after rebuilding.

---

## Usage

1. **Open the board** — click the clapperboard icon in the ribbon, or run the command **打开追番追剧面板** (Open Douban Tracker board) from the command palette.
2. **Browse & filter** — the toolbar has three rows:
   - search box, favorites button, and **＋ 添加条目** (Add title);
   - category tabs (全部 / 电影 / 剧集 / 动漫 / 书籍) with genre, country/region and sort menus;
   - status tabs (全部 / 想看 / 在看 / 看完). Category and status filters combine, e.g. *想看 + 电影*.
3. **Add a title** — click **＋ 添加条目** and either search Douban by title (full titles work best) / paste a Douban link or subject ID, or switch to **自定义条目** to create an entry by hand (from the “没有找到？添加自定义条目” link when a search has no results, or via the tab). Pick a result or fill the form to add it; the card appears immediately, and re-importing the same subject shows “已在库中” (already in your vault).
4. **Edit details** — click a card to open the detail drawer. Changes are saved straight to the note's frontmatter. Click outside the drawer (or press `Esc`) to close it.
5. **Favorites** — click the heart icon in the toolbar to open the favorites modal. Add names with the role (演员 / 导演 / 作家) and group selectors; right-click a group or a member for the group actions described above.

### Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| **剧集 / 动漫目录** (TV / Anime folder) | `500-Template/teleplay` | Folder scanned for TV and anime notes; new TV/anime imports go here. |
| **电影目录** (Movie folder) | `500-Template/movie` | Folder scanned for movie notes; movie imports go here. |
| **书籍目录** (Book folder) | `500-Template/book` | Folder scanned for book notes; book imports go here. |
| **封面资源目录** (Cover assets folder) | `500-Template/assets` | Where downloaded covers are stored and looked up. |
| **豆瓣 Cookie** | empty | Optional. Only needed if Douban asks for verification; stored locally in the plugin's `data.json`. |
| **默认状态** (Default status) | 想看 | Status applied to newly imported titles. |

### Frontmatter reference

Notes are ordinary Markdown files. The plugin reads and writes these YAML fields:

| Field | Meaning |
| :--- | :--- |
| `title`, `originalTitle`, `aliases` | Display title, original title and alternative titles (all searchable). |
| `doubanId`, `url` | Douban subject ID and page URL. |
| `category` | `movie` / `tv` / `anime` / `book`. Older notes are inferred from `type`, folder or genre (e.g. `动画`). |
| `type` | Legacy field: `movie`, `book` or `teleplay`. |
| `state` | `wish` (想看), `do` (在看), `collect` (看完). |
| `startDate`, `finishDate` | `YYYY-MM-DD`; filled automatically on status change when empty, and editable in the detail drawer. |
| `watchedEpisode` | Last watched episode for TV/anime. |
| `myRating`, `myRatingStar` | Your 1–5 star rating. |
| `addedDate`, `createTime` | Date added to the vault and original import timestamp. |
| `episode`, `datePublished`, `genre`, `country`, `director`, `actor`, `author`, `score`, `desc`, `collectionDate`, `time`, `IMDb` | Metadata fetched from Douban or already present in existing notes. |

---

## Development

Built with **TypeScript**, **Svelte 5**, **esbuild** and **Vitest**.

```bash
npm install
npm run dev        # watch build
npm run build      # production bundle -> main.js
npm run typecheck  # tsc --noEmit
npm test           # Vitest (107 tests)
npm run deploy     # copy build output to OBSIDIAN_PLUGIN_DIR
```

```
src/
├── main.ts              # plugin entry: view, ribbon icon, command, settings
├── settings.ts          # settings tab (folders, cookie, default status)
├── types.ts             # shared types
├── data/                # pure logic: status rules, filters, frontmatter, notes, categories, favorites
├── douban/              # Douban search, subject detail, cover download, import pipeline
└── ui/                  # Svelte 5 components (board, toolbar, cards, detail drawer, import & favorites modals)
tests/                   # Vitest unit & integration tests (with an in-memory Obsidian mock)
docs/superpowers/        # design spec and implementation plan
```

The design document lives in [`docs/superpowers/specs/2026-12-19-douban-tracker-design.md`](docs/superpowers/specs/2026-12-19-douban-tracker-design.md), and the implementation plan in [`docs/superpowers/plans/2026-12-20-douban-tracker.md`](docs/superpowers/plans/2026-12-20-douban-tracker.md).

---

## Notes & Limitations

- **Douban is unofficial.** Search and detail data come from Douban's mobile web endpoints (`m.douban.com/rexxar/api/v2/...`) with the older suggestion endpoint as a fallback. These endpoints are undocumented and may change, throttle or require verification at any time. If requests start failing, try setting a **豆瓣 Cookie** in settings.
- **Search needs specific titles.** Douban's search matches poorly for very short or generic keywords (e.g. “仰望”); enter a fuller title such as “仰望半月的夜空” instead.
- **Desktop only.** The plugin is marked `isDesktopOnly` in its manifest.
- **Back up your vault.** Importing creates notes and downloads images, and “Delete note” moves notes to the Obsidian trash; keep regular backups of your vault.
- **Not affiliated with Douban.** This is a personal tool for managing your own records.

---

## License

[MIT](LICENSE) © 2026 Kiri
