<script lang="ts">
  import { onDestroy } from "svelte";
  import type { DoubanSearchResult, MediaCategory } from "../types";
  import { CATEGORY_LABELS, MEDIA_CATEGORIES } from "../data/category";
  import { normalizeCustomEntry, type CustomEntryInput } from "../data/custom";
  import { fetchSubjectDetail, searchDouban } from "../douban/client";
  import { parseDoubanInput } from "../douban/parse";
  import { coverPlaceholder } from "./placeholder";

  let {
    cookie,
    onImport,
    onCreateCustom,
    onClose,
    onOpenNote,
  }: {
    cookie: string;
    onImport: (doubanId: string) => Promise<{ path: string; existed: boolean }>;
    onCreateCustom: (
      input: CustomEntryInput & { cover?: { data: ArrayBuffer; ext: string } | null },
    ) => Promise<{ path: string; existed: boolean }>;
    onClose: () => void;
    onOpenNote: (path: string) => void;
  } = $props();

  let mode = $state<"douban" | "custom">("douban");

  // Douban search state
  let query = $state("");
  let results = $state<DoubanSearchResult[]>([]);
  let loading = $state(false);
  let searched = $state(false);
  let searchError = $state("");
  let busyId = $state<string | null>(null);
  let imported = $state<Record<string, { path: string; existed: boolean }>>({});
  let failedId = $state<string | null>(null);

  // Custom entry state
  let customTitle = $state("");
  let customCategory = $state<MediaCategory>("tv");
  let customOriginalTitle = $state("");
  let customYear = $state("");
  let customGenres = $state("");
  let customCountries = $state("");
  let customDirector = $state("");
  let customActor = $state("");
  let customAuthor = $state("");
  let customEpisode = $state("");
  let customDesc = $state("");
  let customCover = $state<{ data: ArrayBuffer; ext: string; name: string; url: string } | null>(null);
  let customError = $state("");
  let customBusy = $state(false);
  let customResult = $state<{ path: string; existed: boolean } | null>(null);

  const grouped = $derived(
    MEDIA_CATEGORIES.map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      items: results.filter((r) => r.category === category),
    })).filter((group) => group.items.length > 0),
  );
  const customIsSeries = $derived(customCategory === "tv" || customCategory === "anime");

  onDestroy(() => {
    if (customCover) URL.revokeObjectURL(customCover.url);
  });

  async function doSearch(): Promise<void> {
    const raw = query.trim();
    if (!raw || loading) return;
    loading = true;
    searched = true;
    searchError = "";
    failedId = null;
    try {
      const parsed = parseDoubanInput(raw);
      if (parsed.kind === "id") {
        try {
          const detail = await fetchSubjectDetail(parsed.id, cookie);
          results = [
            {
              id: detail.doubanId,
              title: detail.title,
              category: detail.category,
              subtitle: detail.originalTitle,
              year: detail.year,
              episode: detail.episodeCount ? String(detail.episodeCount) : null,
              poster: detail.posterUrl,
              url: detail.url,
            },
          ];
        } catch {
          results = [];
          searchError = "没找到这个豆瓣条目，请检查链接或 ID";
        }
      } else {
        results = await searchDouban(parsed.query, cookie);
      }
    } catch {
      results = [];
      searchError = "搜索失败，请稍后再试";
    } finally {
      loading = false;
    }
  }

  async function handlePick(result: DoubanSearchResult): Promise<void> {
    if (busyId !== null) return;
    busyId = result.id;
    failedId = null;
    try {
      const res = await onImport(result.id);
      imported = { ...imported, [result.id]: res };
    } catch {
      failedId = result.id;
    } finally {
      busyId = null;
    }
  }

  function placeholderFor(title: string): { initial: string; background: string } {
    return coverPlaceholder(title);
  }

  function switchToCustom(): void {
    mode = "custom";
    customError = "";
    customResult = null;
    if (!customTitle.trim() && query.trim()) customTitle = query.trim();
  }

  function chooseCategory(cat: MediaCategory): void {
    customCategory = cat;
    if (cat !== "tv" && cat !== "anime") customEpisode = "";
  }

  async function onPickCover(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      customError = "请选择图片文件";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      customError = "图片过大，请选择 10 MB 以内的图片";
      return;
    }
    const rawExt = file.name.includes(".") ? (file.name.split(".").pop() ?? "").toLowerCase() : "";
    const ext =
      rawExt === "jpeg"
        ? "jpg"
        : ["jpg", "png", "webp", "gif", "avif"].includes(rawExt)
          ? rawExt
          : file.type === "image/png"
            ? "png"
            : file.type === "image/webp"
              ? "webp"
              : file.type === "image/gif"
                ? "gif"
                : "jpg";
    try {
      const data = await file.arrayBuffer();
      if (customCover) URL.revokeObjectURL(customCover.url);
      customCover = { data, ext, name: file.name, url: URL.createObjectURL(file) };
      customError = "";
    } catch {
      customError = "读取图片失败，请重试";
    }
  }

  function clearCover(): void {
    if (customCover) URL.revokeObjectURL(customCover.url);
    customCover = null;
  }

  function resetCustomForm(): void {
    customTitle = "";
    customOriginalTitle = "";
    customYear = "";
    customGenres = "";
    customCountries = "";
    customDirector = "";
    customActor = "";
    customAuthor = "";
    customEpisode = "";
    customDesc = "";
    customError = "";
    customResult = null;
    clearCover();
  }

  async function submitCustom(): Promise<void> {
    if (customBusy) return;
    const normalized = normalizeCustomEntry({
      title: customTitle,
      category: customCategory,
      originalTitle: customOriginalTitle,
      year: customYear,
      genres: customGenres,
      countries: customCountries,
      director: customDirector,
      actor: customActor,
      author: customAuthor,
      episode: customEpisode,
      desc: customDesc,
    });
    if (!normalized.ok) {
      customError = normalized.error;
      return;
    }
    customBusy = true;
    customError = "";
    try {
      const res = await onCreateCustom({
        ...normalized.input,
        cover: customCover ? { data: customCover.data, ext: customCover.ext } : null,
      });
      customResult = res;
    } catch (e) {
      customError = `添加失败：${e instanceof Error ? e.message : String(e)}`;
    } finally {
      customBusy = false;
    }
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onClose(); }} />

<div class="dt-modal-overlay">
  <button type="button" class="dt-modal-backdrop" aria-label="关闭添加窗口" onclick={onClose}></button>
  <div class="dt-modal dt-import-modal" role="dialog" aria-modal="true" aria-label="添加条目">
    <div class="dt-modal-head">
      <h2 class="dt-modal-title">添加条目</h2>
      <button type="button" class="dt-modal-close" aria-label="关闭" onclick={onClose}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <div class="dt-import-tabs" role="tablist" aria-label="添加方式">
      <button
        type="button"
        role="tab"
        class="dt-import-tab {mode === 'douban' ? 'active' : ''}"
        aria-selected={mode === "douban"}
        onclick={() => (mode = "douban")}
      >从豆瓣搜索</button>
      <button
        type="button"
        role="tab"
        class="dt-import-tab {mode === 'custom' ? 'active' : ''}"
        aria-selected={mode === "custom"}
        onclick={switchToCustom}
      >自定义条目</button>
    </div>

    {#if mode === "douban"}
      <div class="dt-import-search">
        <input
          class="dt-search dt-import-input"
          type="search"
          placeholder="搜番名/剧名/书名，或粘贴豆瓣链接、条目 ID"
          aria-label="搜索豆瓣"
          bind:value={query}
          onkeydown={(e) => {
            if (e.key === "Enter") void doSearch();
          }}
        />
        <button
          type="button"
          class="dt-add-btn dt-import-submit"
          disabled={loading || !query.trim()}
          onclick={() => void doSearch()}
        >{loading ? "搜索中…" : "搜索"}</button>
      </div>

      <div class="dt-import-results">
        {#if searchError}
          <div class="dt-import-hint dt-import-error">{searchError}</div>
        {:else if loading}
          <div class="dt-import-hint">正在搜索豆瓣…</div>
        {:else if searched && results.length === 0}
          <div class="dt-import-hint">
            <div>没有搜到结果，试试输入更完整的作品名</div>
            <button type="button" class="dt-import-custom-link" onclick={switchToCustom}>
              没有找到？添加自定义条目
            </button>
          </div>
        {:else if !searched}
          <div class="dt-import-hint">输入关键词或粘贴豆瓣条目链接开始搜索。</div>
        {:else}
          <div class="dt-import-groups">
            {#each grouped as group (group.category)}
              <section class="dt-result-group">
                <div class="dt-result-group-title">
                  {group.label}<span class="dt-count">{group.items.length}</span>
                </div>
                <ul class="dt-result-list">
                  {#each group.items as r (r.id)}
                    <li class="dt-result-item">
                      <button
                        type="button"
                        class="dt-result-main"
                        disabled={busyId !== null}
                        onclick={() => void handlePick(r)}
                      >
                        <span class="dt-result-thumb">
                          {#if r.poster}
                            <img src={r.poster} alt="" loading="lazy" />
                          {:else}
                            <span class="dt-cover-placeholder" style="background: {placeholderFor(r.title).background}">{placeholderFor(r.title).initial}</span>
                          {/if}
                        </span>
                        <span class="dt-result-info">
                          <span class="dt-result-title">{r.title}</span>
                          {#if r.subtitle}
                            <span class="dt-result-sub">{r.subtitle}</span>
                          {/if}
                          <span class="dt-result-meta">
                            {[r.year ?? "", r.episode ? `共 ${r.episode} 集` : ""].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <span class="dt-result-action">
                          {#if busyId === r.id}
                            导入中…
                          {:else if imported[r.id]}
                            {imported[r.id].existed ? "已在库中" : "已导入 ✓"}
                          {:else}
                            导入
                          {/if}
                        </span>
                      </button>
                      {#if failedId === r.id}
                        <div class="dt-result-error">导入失败，请重试</div>
                      {/if}
                      {#if imported[r.id]}
                        <button
                          type="button"
                          class="dt-result-open"
                          onclick={() => {
                            const s = imported[r.id];
                            if (s) onOpenNote(s.path);
                          }}
                        >打开笔记</button>
                      {/if}
                    </li>
                  {/each}
                </ul>
              </section>
            {/each}
          </div>
        {/if}
      </div>
    {:else}
      <div class="dt-import-results dt-custom-scroll">
        {#if customResult}
          <div class="dt-custom-done">
            <div class="dt-custom-done-icon" aria-hidden="true">✓</div>
            <div class="dt-custom-done-title">
              {customResult.existed ? "库中已有同名条目，未重复创建" : "已添加自定义条目"}
            </div>
            <div class="dt-custom-done-path">{customResult.path}</div>
            <div class="dt-custom-done-actions">
              <button
                type="button"
                class="dt-btn dt-btn-primary"
                onclick={() => {
                  if (customResult) onOpenNote(customResult.path);
                }}
              >打开笔记</button>
              {#if !customResult.existed}
                <button type="button" class="dt-btn" onclick={resetCustomForm}>继续添加</button>
              {/if}
              <button type="button" class="dt-btn" onclick={onClose}>完成</button>
            </div>
          </div>
        {:else}
          <form
            class="dt-custom-form"
            onsubmit={(e) => {
              e.preventDefault();
              void submitCustom();
            }}
          >
            <div class="dt-custom-grid">
              <label class="dt-custom-field dt-custom-field-wide">
                <span class="dt-custom-label">标题 <em>*</em></span>
                <input
                  class="dt-custom-input"
                  type="text"
                  placeholder="作品名称"
                  aria-label="标题"
                  value={customTitle}
                  oninput={(e) => {
                    customTitle = e.currentTarget.value;
                    customError = "";
                  }}
                />
              </label>

              <div class="dt-custom-field dt-custom-field-wide">
                <span class="dt-custom-label">分类 <em>*</em></span>
                <div class="dt-custom-cats" role="group" aria-label="分类">
                  {#each MEDIA_CATEGORIES as cat (cat)}
                    <button
                      type="button"
                      class="dt-custom-cat {customCategory === cat ? 'active' : ''}"
                      aria-pressed={customCategory === cat}
                      onclick={() => chooseCategory(cat)}
                    >{CATEGORY_LABELS[cat]}</button>
                  {/each}
                </div>
              </div>

              <label class="dt-custom-field">
                <span class="dt-custom-label">原名</span>
                <input
                  class="dt-custom-input"
                  type="text"
                  placeholder="可选"
                  aria-label="原名"
                  value={customOriginalTitle}
                  oninput={(e) => (customOriginalTitle = e.currentTarget.value)}
                />
              </label>

              <label class="dt-custom-field">
                <span class="dt-custom-label">年份</span>
                <input
                  class="dt-custom-input"
                  type="text"
                  inputmode="numeric"
                  maxlength="4"
                  placeholder="如 2024"
                  aria-label="年份"
                  value={customYear}
                  oninput={(e) => {
                    customYear = e.currentTarget.value;
                    customError = "";
                  }}
                />
              </label>

              {#if customCategory === "book"}
                <label class="dt-custom-field dt-custom-field-wide">
                  <span class="dt-custom-label">作者</span>
                  <input
                    class="dt-custom-input"
                    type="text"
                    placeholder="多位用逗号分隔"
                    aria-label="作者"
                    value={customAuthor}
                    oninput={(e) => (customAuthor = e.currentTarget.value)}
                  />
                </label>
              {:else}
                <label class="dt-custom-field">
                  <span class="dt-custom-label">导演</span>
                  <input
                    class="dt-custom-input"
                    type="text"
                    placeholder="多位用逗号分隔"
                    aria-label="导演"
                    value={customDirector}
                    oninput={(e) => (customDirector = e.currentTarget.value)}
                  />
                </label>
                <label class="dt-custom-field">
                  <span class="dt-custom-label">主演</span>
                  <input
                    class="dt-custom-input"
                    type="text"
                    placeholder="多位用逗号分隔"
                    aria-label="主演"
                    value={customActor}
                    oninput={(e) => (customActor = e.currentTarget.value)}
                  />
                </label>
              {/if}

              <label class="dt-custom-field">
                <span class="dt-custom-label">类型</span>
                <input
                  class="dt-custom-input"
                  type="text"
                  placeholder="如 剧情，动画"
                  aria-label="类型"
                  value={customGenres}
                  oninput={(e) => (customGenres = e.currentTarget.value)}
                />
              </label>

              <label class="dt-custom-field">
                <span class="dt-custom-label">国家/地区</span>
                <input
                  class="dt-custom-input"
                  type="text"
                  placeholder="如 日本，中国大陆"
                  aria-label="国家/地区"
                  value={customCountries}
                  oninput={(e) => (customCountries = e.currentTarget.value)}
                />
              </label>

              {#if customIsSeries}
                <label class="dt-custom-field">
                  <span class="dt-custom-label">集数</span>
                  <input
                    class="dt-custom-input"
                    type="text"
                    inputmode="numeric"
                    placeholder="可选，如 12"
                    aria-label="集数"
                    value={customEpisode}
                    oninput={(e) => {
                      customEpisode = e.currentTarget.value;
                      customError = "";
                    }}
                  />
                </label>
              {/if}

              <label class="dt-custom-field dt-custom-field-wide">
                <span class="dt-custom-label">简介</span>
                <textarea
                  class="dt-custom-textarea"
                  rows="3"
                  placeholder="可选"
                  aria-label="简介"
                  value={customDesc}
                  oninput={(e) => (customDesc = e.currentTarget.value)}
                ></textarea>
              </label>

              <div class="dt-custom-field dt-custom-field-wide">
                <span class="dt-custom-label">封面</span>
                <div class="dt-custom-cover">
                  {#if customCover}
                    <span class="dt-custom-cover-preview">
                      <img src={customCover.url} alt="封面预览" />
                    </span>
                    <div class="dt-custom-cover-info">
                      <span class="dt-custom-cover-name">{customCover.name}</span>
                      <div class="dt-custom-cover-actions">
                        <label class="dt-custom-cover-pick">
                          更换图片
                          <input type="file" accept="image/*" onchange={onPickCover} />
                        </label>
                        <button type="button" class="dt-custom-cover-remove" onclick={clearCover}>移除</button>
                      </div>
                    </div>
                  {:else}
                    <label class="dt-custom-cover-pick">
                      选择封面图片
                      <input type="file" accept="image/*" onchange={onPickCover} />
                    </label>
                    <span class="dt-custom-cover-hint">可选，支持 JPG / PNG / WebP / GIF</span>
                  {/if}
                </div>
              </div>
            </div>

            {#if customError}
              <div class="dt-fav-error">{customError}</div>
            {/if}

            <div class="dt-custom-actions">
              <button type="button" class="dt-btn" onclick={() => (mode = "douban")}>返回豆瓣搜索</button>
              <button
                type="submit"
                class="dt-btn dt-btn-primary"
                disabled={customBusy || !customTitle.trim()}
              >{customBusy ? "添加中…" : "添加条目"}</button>
            </div>
          </form>
        {/if}
      </div>
    {/if}
  </div>
</div>
