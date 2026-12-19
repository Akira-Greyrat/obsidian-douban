<script lang="ts">
  import type { DoubanSearchResult } from "../types";
  import { CATEGORY_LABELS, MEDIA_CATEGORIES } from "../data/category";
  import { fetchSubjectDetail, searchDouban } from "../douban/client";
  import { parseDoubanInput } from "../douban/parse";
  import { coverPlaceholder } from "./placeholder";

  let {
    cookie,
    onImport,
    onClose,
    onOpenNote,
  }: {
    cookie: string;
    onImport: (doubanId: string) => Promise<{ path: string; existed: boolean }>;
    onClose: () => void;
    onOpenNote: (path: string) => void;
  } = $props();

  let query = $state("");
  let results = $state<DoubanSearchResult[]>([]);
  let loading = $state(false);
  let searched = $state(false);
  let searchError = $state("");
  let busyId = $state<string | null>(null);
  let imported = $state<Record<string, { path: string; existed: boolean }>>({});
  let failedId = $state<string | null>(null);

  const grouped = $derived(
    MEDIA_CATEGORIES.map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      items: results.filter((r) => r.category === category),
    })).filter((group) => group.items.length > 0),
  );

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
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onClose(); }} />

<div class="dt-modal-overlay">
  <button type="button" class="dt-modal-backdrop" aria-label="关闭导入窗口" onclick={onClose}></button>
  <div class="dt-modal" role="dialog" aria-modal="true" aria-label="从豆瓣添加">
    <div class="dt-modal-head">
      <h2 class="dt-modal-title">从豆瓣添加</h2>
      <button type="button" class="dt-modal-close" aria-label="关闭" onclick={onClose}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>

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
        <div class="dt-import-hint">没有搜到结果，试试输入更完整的作品名</div>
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
  </div>
</div>
