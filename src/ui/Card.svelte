<script lang="ts">
  import type { TeleplayItem } from "../types";
  import { CATEGORY_LABELS } from "../data/category";
  import { STATE_LABELS } from "../data/status";
  import { coverPlaceholder } from "./placeholder";
  import Stars from "./Stars.svelte";

  let { item, onOpen }: { item: TeleplayItem; onOpen: (item: TeleplayItem) => void } = $props();

  const placeholder = $derived(coverPlaceholder(item.title));
  const stateLabel = $derived(item.state ? STATE_LABELS[item.state] : "未分类");
  const showProgress = $derived(
    item.watchedEpisode !== null && (item.category === "tv" || item.category === "anime"),
  );
  const dateLine = $derived(
    showProgress && item.watchedEpisode !== null
      ? `看到 ${item.watchedEpisode}${item.episode ? `/${item.episode}` : ""} 集`
      : item.finishDate
        ? `看完 ${item.finishDate}`
        : item.startDate
          ? `开始 ${item.startDate}`
          : item.episode
            ? `${item.episode} 集`
            : item.author.length > 0
              ? item.author.slice(0, 2).join("、")
              : "",
  );
</script>

<button type="button" class="dt-card" onclick={() => onOpen(item)} title={item.title}>
  <div class="dt-card-cover">
    {#if item.coverSrc}
      <img src={item.coverSrc} alt={item.title} loading="lazy" />
    {:else}
      <div class="dt-cover-placeholder" style="background: {placeholder.background}">{placeholder.initial}</div>
    {/if}
    <span class="dt-badge dt-state-{item.state ?? 'none'}">{stateLabel}</span>
    <span class="dt-badge dt-cat-badge">{CATEGORY_LABELS[item.category]}</span>
  </div>
  <div class="dt-card-body">
    <div class="dt-card-title">{item.title}</div>
    {#if item.myRating || dateLine}
      <div class="dt-card-meta">
        {#if item.myRating}<Stars value={item.myRating} size="sm" />{/if}
        {#if dateLine}<span class="dt-card-date">{dateLine}</span>{/if}
      </div>
    {/if}
  </div>
</button>
