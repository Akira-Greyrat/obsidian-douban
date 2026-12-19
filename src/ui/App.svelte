<script lang="ts">
  import { onMount } from "svelte";
  import type DoubanTrackerPlugin from "../main";
  import type { TeleplayItem } from "../types";
  import {
    DEFAULT_FILTER,
    applyFilterState,
    collectFacets,
    countByState,
    filterItems,
    type FilterState,
  } from "../data/filters";
  import { scanTeleplays } from "../data/notes";
  import Toolbar from "./Toolbar.svelte";
  import Card from "./Card.svelte";

  let { plugin }: { plugin: DoubanTrackerPlugin } = $props();

  let items = $state<TeleplayItem[]>([]);
  let filter = $state<FilterState>({ ...DEFAULT_FILTER });
  let selectedPath = $state<string | null>(null);
  let showImport = $state(false);

  const app = $derived(plugin.app);
  const visible = $derived(applyFilterState(items, filter));
  const counts = $derived(countByState(filterItems(items, { ...filter, state: "all" })));
  const facets = $derived(collectFacets(items));

  function refresh(): void {
    items = scanTeleplays(app, {
      notesDir: plugin.settings.notesDir,
      assetsDir: plugin.settings.assetsDir,
    });
    if (selectedPath && !items.some((it) => it.path === selectedPath)) selectedPath = null;
  }

  onMount(() => {
    refresh();
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 120);
    };
    const vaultRefs = [
      app.vault.on("create", schedule),
      app.vault.on("delete", schedule),
      app.vault.on("rename", schedule),
    ];
    const metaRef = app.metadataCache.on("changed", schedule);
    return () => {
      window.clearTimeout(timer);
      for (const ref of vaultRefs) app.vault.offref(ref);
      app.metadataCache.offref(metaRef);
    };
  });
</script>

<div class="dt-app">
  <Toolbar
    {filter}
    {counts}
    {facets}
    onchange={(patch) => (filter = { ...filter, ...patch })}
    onAdd={() => (showImport = true)}
  />
  <div class="dt-grid-wrap">
    {#if visible.length === 0}
      <div class="dt-empty">
        {#if items.length === 0}
          <div class="dt-empty-title">还没有追番记录</div>
          <div class="dt-empty-desc">点右上角「添加条目」，从豆瓣导入第一部。</div>
        {:else}
          <div class="dt-empty-title">没有符合条件的条目</div>
          <div class="dt-empty-desc">试试换个关键词，或清除筛选条件。</div>
          <button type="button" class="dt-clear-btn" onclick={() => (filter = { ...DEFAULT_FILTER })}>
            清除筛选
          </button>
        {/if}
      </div>
    {:else}
      <div class="dt-grid">
        {#each visible as item (item.path)}
          <Card {item} onOpen={(it) => (selectedPath = it.path)} />
        {/each}
      </div>
    {/if}
  </div>
</div>
