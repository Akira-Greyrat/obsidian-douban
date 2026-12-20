<script lang="ts">
  import { onMount } from "svelte";
  import { Notice, TFile } from "obsidian";
  import type DoubanTrackerPlugin from "../main";
  import type { TeleplayItem, TeleplayPatch } from "../types";
  import {
    DEFAULT_FILTER,
    applyFilterState,
    collectFacets,
    countByCategory,
    countByState,
    filterItems,
    type FilterState,
  } from "../data/filters";
  import { deleteTeleplay, scanTeleplays, updateTeleplay } from "../data/notes";
  import { countFavorites, emptyFavoriteData, normalizeFavoriteData, type FavoriteData } from "../data/favorites";
  import { createCustomEntry, importDoubanSubject, type ImportOptions } from "../douban/import";
  import type { CustomEntryInput } from "../data/custom";
  import { applyStatusChangeIfChanged, isValidIsoDate, todayIso } from "../data/status";
  import Toolbar from "./Toolbar.svelte";
  import Card from "./Card.svelte";
  import DetailPanel from "./DetailPanel.svelte";
  import ImportPanel from "./ImportPanel.svelte";
  import FavoritesPanel from "./FavoritesPanel.svelte";

  let { plugin }: { plugin: DoubanTrackerPlugin } = $props();

  let items = $state<TeleplayItem[]>([]);
  let filter = $state<FilterState>({ ...DEFAULT_FILTER });
  let selectedPath = $state<string | null>(null);
  let showImport = $state(false);
  let showFavorites = $state(false);
  let favorites = $state<FavoriteData>(emptyFavoriteData());

  const app = $derived(plugin.app);
  const visible = $derived(applyFilterState(items, filter));
  const selected = $derived(items.find((i) => i.path === selectedPath) ?? null);
  const counts = $derived(countByState(filterItems(items, { ...filter, state: "all" })));
  const categoryCounts = $derived(countByCategory(filterItems(items, { ...filter, category: "all" })));
  const facets = $derived(collectFacets(items));
  const favoritesCount = $derived(countFavorites(favorites));

  function refresh(): void {
    items = scanTeleplays(app, {
      notesDir: plugin.settings.notesDir,
      movieDir: plugin.settings.movieDir,
      bookDir: plugin.settings.bookDir,
      assetsDir: plugin.settings.assetsDir,
    });
    if (selectedPath && !items.some((it) => it.path === selectedPath)) selectedPath = null;
  }

  onMount(() => {
    favorites = normalizeFavoriteData(plugin.settings.favorites);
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

  async function openNote(path: string): Promise<void> {
    const file = app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile) await app.workspace.getLeaf("tab").openFile(file);
  }

  function openDouban(url: string): void {
    window.open(url);
  }

  async function handleDelete(path: string): Promise<void> {
    try {
      await deleteTeleplay(app, path);
      selectedPath = null;
      items = items.filter((it) => it.path !== path);
      refresh();
      new Notice("已将笔记移到回收站");
    } catch (e) {
      new Notice(`删除失败：${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function handleFavoritesChange(next: FavoriteData): Promise<void> {
    favorites = next;
    plugin.settings.favorites = next;
    await plugin.saveSettings();
  }

  function importOptions(): ImportOptions {
    return {
      notesDir: plugin.settings.notesDir,
      movieDir: plugin.settings.movieDir,
      bookDir: plugin.settings.bookDir,
      assetsDir: plugin.settings.assetsDir,
      defaultState: plugin.settings.defaultState,
      cookie: plugin.settings.cookie,
    };
  }

  async function handleImport(doubanId: string): Promise<{ path: string; existed: boolean }> {
    const res = await importDoubanSubject(app, doubanId, importOptions());
    refresh();
    if (!res.existed) {
      const name = res.path.split("/").pop()?.replace(/\.md$/, "") ?? "";
      new Notice(`已导入：${name}`);
    }
    return res;
  }

  async function handleCreateCustom(
    input: CustomEntryInput & { cover?: { data: ArrayBuffer; ext: string } | null },
  ): Promise<{ path: string; existed: boolean }> {
    const res = await createCustomEntry(app, input, importOptions());
    refresh();
    if (!res.existed) {
      const name = res.path.split("/").pop()?.replace(/\.md$/, "") ?? "";
      new Notice(`已添加：${name}`);
    }
    return res;
  }

  async function handleUpdate(patch: TeleplayPatch): Promise<void> {
    const item = selected;
    if (!item) return;
    try {
      let finalPatch: TeleplayPatch = { ...patch };
      if (patch.state !== undefined) {
        const changed = applyStatusChangeIfChanged(item, patch.state, todayIso());
        if (changed) {
          finalPatch = {
            ...finalPatch,
            state: changed.state,
            startDate: changed.startDate,
            finishDate: changed.finishDate,
          };
        }
      }
      if (finalPatch.startDate && !isValidIsoDate(finalPatch.startDate)) {
        new Notice("日期格式不正确");
        return;
      }
      if (finalPatch.finishDate && !isValidIsoDate(finalPatch.finishDate)) {
        new Notice("日期格式不正确");
        return;
      }

      await updateTeleplay(app, item.path, finalPatch);

      items = items.map((it) => {
        if (it.path !== item.path) return it;
        const next = { ...it };
        if (finalPatch.state !== undefined) next.state = finalPatch.state;
        if ("startDate" in finalPatch && finalPatch.startDate !== undefined) next.startDate = finalPatch.startDate;
        if ("finishDate" in finalPatch && finalPatch.finishDate !== undefined) next.finishDate = finalPatch.finishDate;
        if ("watchedEpisode" in finalPatch && finalPatch.watchedEpisode !== undefined) next.watchedEpisode = finalPatch.watchedEpisode;
        if ("myRating" in finalPatch && finalPatch.myRating !== undefined) next.myRating = finalPatch.myRating;
        return next;
      });
    } catch (e) {
      new Notice(`保存失败：${e instanceof Error ? e.message : String(e)}`);
    }
  }
</script>

<div class="dt-app">
  <Toolbar
    {filter}
    {counts}
    {categoryCounts}
    {facets}
    {favoritesCount}
    onchange={(patch) => (filter = { ...filter, ...patch })}
    onAdd={() => (showImport = true)}
    onFavorites={() => (showFavorites = true)}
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

  {#if selected}
    <DetailPanel
      item={selected}
      onClose={() => (selectedPath = null)}
      onUpdate={handleUpdate}
      onOpenNote={() => void openNote(selected.path)}
      onOpenUrl={() => {
        if (selected.url) openDouban(selected.url);
      }}
      onDelete={() => void handleDelete(selected.path)}
    />
  {/if}

  {#if showImport}
    <ImportPanel
      cookie={plugin.settings.cookie}
      onClose={() => (showImport = false)}
      onOpenNote={(path) => void openNote(path)}
      onImport={handleImport}
      onCreateCustom={handleCreateCustom}
    />
  {/if}

  {#if showFavorites}
    <FavoritesPanel
      favorites={favorites}
      onchange={handleFavoritesChange}
      onClose={() => (showFavorites = false)}
    />
  {/if}
</div>
