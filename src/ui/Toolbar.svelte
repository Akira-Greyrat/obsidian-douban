<script lang="ts">
  import { CATEGORY_LABELS, MEDIA_CATEGORIES } from "../data/category";
  import { STATE_LABELS } from "../data/status";
  import {
    TELEPLAY_STATE_FILTERS,
    type CategoryFilter,
    type FilterState,
    type SortDir,
    type SortKey,
    type StateFilter,
  } from "../data/filters";
  import SelectMenu from "./SelectMenu.svelte";

  let {
    filter,
    counts,
    categoryCounts,
    facets,
    favoritesCount,
    onchange,
    onAdd,
    onFavorites,
  }: {
    filter: FilterState;
    counts: Record<StateFilter, number>;
    categoryCounts: Record<CategoryFilter, number>;
    facets: { genres: string[]; countries: string[] };
    favoritesCount: number;
    onchange: (patch: Partial<FilterState>) => void;
    onAdd: () => void;
    onFavorites: () => void;
  } = $props();

  const sortOptions: { value: string; label: string }[] = [
    { value: "startDate:desc", label: "开始日期 · 新到旧" },
    { value: "startDate:asc", label: "开始日期 · 旧到新" },
    { value: "finishDate:desc", label: "看完日期 · 新到旧" },
    { value: "finishDate:asc", label: "看完日期 · 旧到新" },
    { value: "myRating:desc", label: "我的评分 · 高到低" },
    { value: "myRating:asc", label: "我的评分 · 低到高" },
    { value: "title:asc", label: "标题 · A 到 Z" },
    { value: "title:desc", label: "标题 · Z 到 A" },
    { value: "addedDate:desc", label: "最近添加" },
    { value: "addedDate:asc", label: "最早添加" },
  ];

  const currentSort = $derived(`${filter.sortKey}:${filter.sortDir}`);

  function changeSort(value: string): void {
    const idx = value.indexOf(":");
    const sortKey = value.slice(0, idx) as SortKey;
    const sortDir = value.slice(idx + 1) as SortDir;
    onchange({ sortKey, sortDir });
  }

  function stateLabel(key: StateFilter): string {
    return key === "all" ? "全部" : STATE_LABELS[key];
  }
</script>

<div class="dt-toolbar">
  <div class="dt-toolbar-row">
    <input
      class="dt-search"
      type="search"
      placeholder="搜索标题、原名、别名…"
      aria-label="搜索追番追剧"
      value={filter.query}
      oninput={(e) => onchange({ query: e.currentTarget.value })}
    />
    <button
      type="button"
      class="dt-fav-btn"
      aria-label="喜欢的演员、导演、作家"
      title="喜欢的演员 / 导演 / 作家"
      onclick={onFavorites}
    >
      <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.9c0 5.4-7.5 10-7.5 10Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      </svg>
      {#if favoritesCount > 0}<span class="dt-fav-badge">{favoritesCount}</span>{/if}
    </button>
    <button type="button" class="dt-add-btn" onclick={onAdd}>＋ 添加条目</button>
  </div>

  <div class="dt-toolbar-row dt-toolbar-filters">
    <span class="dt-toolbar-label">类别</span>
    <div class="dt-state-tabs dt-category-tabs">
      <button
        type="button"
        class="dt-state-tab {filter.category === 'all' ? 'active' : ''}"
        aria-pressed={filter.category === "all"}
        onclick={() => onchange({ category: "all" })}
      >全部<span class="dt-count">{categoryCounts.all}</span></button>
      {#each MEDIA_CATEGORIES as cat (cat)}
        <button
          type="button"
          class="dt-state-tab {filter.category === cat ? 'active' : ''}"
          aria-pressed={filter.category === cat}
          onclick={() => onchange({ category: cat })}
        >{CATEGORY_LABELS[cat]}<span class="dt-count">{categoryCounts[cat]}</span></button>
      {/each}
    </div>
    <SelectMenu
      label="类型"
      width="108px"
      value={filter.genre ?? ""}
      options={[{ value: "", label: "全部类型" }, ...facets.genres.map((g) => ({ value: g, label: g }))]}
      onchange={(v) => onchange({ genre: v || null })}
    />
    <SelectMenu
      label="国家/地区"
      width="108px"
      value={filter.country ?? ""}
      options={[{ value: "", label: "全部国家" }, ...facets.countries.map((c) => ({ value: c, label: c }))]}
      onchange={(v) => onchange({ country: v || null })}
    />
    <SelectMenu
      label="排序"
      width="156px"
      align="right"
      value={currentSort}
      options={sortOptions}
      onchange={changeSort}
    />
  </div>

  <div class="dt-toolbar-row dt-toolbar-filters dt-toolbar-status">
    <span class="dt-toolbar-label">状态</span>
    <div class="dt-state-tabs dt-status-tabs">
      {#each TELEPLAY_STATE_FILTERS as key (key)}
        <button
          type="button"
          class="dt-state-tab {filter.state === key ? 'active' : ''}"
          aria-pressed={filter.state === key}
          onclick={() => onchange({ state: key })}
        >
          {stateLabel(key)}<span class="dt-count">{counts[key]}</span>
        </button>
      {/each}
    </div>
  </div>
</div>
