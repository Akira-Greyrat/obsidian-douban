<script lang="ts">
  import type { TeleplayItem, TeleplayPatch, TeleplayState } from "../types";
  import { CATEGORY_LABELS } from "../data/category";
  import { STATE_LABELS } from "../data/status";
  import { coverPlaceholder } from "./placeholder";
  import Stars from "./Stars.svelte";

  let {
    item,
    onClose,
    onUpdate,
    onOpenNote,
    onOpenUrl,
    onDelete,
  }: {
    item: TeleplayItem;
    onClose: () => void;
    onUpdate: (patch: TeleplayPatch) => void;
    onOpenNote: () => void;
    onOpenUrl: () => void;
    onDelete: () => void;
  } = $props();

  let confirmingDelete = $state(false);

  const states: TeleplayState[] = ["wish", "do", "collect"];
  const placeholder = $derived(coverPlaceholder(item.title));
  const year = $derived(item.datePublished ? item.datePublished.slice(0, 4) : "");
  const showProgress = $derived(item.category === "tv" || item.category === "anime");

  function setProgressFromInput(raw: string): void {
    const trimmed = raw.trim();
    if (!trimmed) {
      onUpdate({ watchedEpisode: null });
      return;
    }
    const n = Number(trimmed);
    if (!Number.isInteger(n) || n < 1) return;
    onUpdate({ watchedEpisode: n });
  }

  function stepProgress(delta: number): void {
    const current = item.watchedEpisode ?? 0;
    let next = current + delta;
    if (item.episode !== null && next > item.episode) next = item.episode;
    if (next < 1) {
      if (item.watchedEpisode !== null) onUpdate({ watchedEpisode: null });
      return;
    }
    if (next === current && item.watchedEpisode !== null) return;
    onUpdate({ watchedEpisode: next });
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onClose(); }} />

<div class="dt-overlay">
  <button type="button" class="dt-overlay-backdrop" aria-label="关闭详情" onclick={onClose}></button>
  <div class="dt-drawer" role="dialog" aria-modal="true" aria-label={item.title}>
    <button type="button" class="dt-drawer-close" aria-label="关闭" onclick={onClose}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
    </button>

    <div class="dt-detail-head">
      <div class="dt-detail-cover">
        {#if item.coverSrc}
          <img src={item.coverSrc} alt={item.title} />
        {:else}
          <div class="dt-cover-placeholder" style="background: {placeholder.background}">{placeholder.initial}</div>
        {/if}
      </div>
      <div class="dt-detail-titles">
        <h2 class="dt-detail-title">{item.title}</h2>
        {#if item.originalTitle}
          <div class="dt-detail-original">{item.originalTitle}</div>
        {/if}
        {#if year || item.episode || item.time || item.doubanScore !== null}
          <div class="dt-detail-facts">
            <span class="dt-fact dt-fact-category">{CATEGORY_LABELS[item.category]}</span>
            {#if year}<span class="dt-fact">{year}</span>{/if}
            {#if item.episode}<span class="dt-fact">共 {item.episode} 集</span>{/if}
            {#if item.time}<span class="dt-fact">{item.time}</span>{/if}
            {#if item.doubanScore !== null}<span class="dt-fact dt-fact-score">豆瓣 {item.doubanScore}</span>{/if}
          </div>
        {/if}
        {#if item.genres.length > 0 || item.countries.length > 0}
          <div class="dt-detail-tags">
            {#each item.genres as g (g)}<span class="dt-tag">{g}</span>{/each}
            {#each item.countries as c (c)}<span class="dt-tag dt-tag-muted">{c}</span>{/each}
          </div>
        {/if}
      </div>
    </div>

    {#if item.author.length > 0 || item.director.length > 0 || item.actor.length > 0}
      <dl class="dt-detail-credits">
        {#if item.author.length > 0}
          <div class="dt-credit"><dt>作者</dt><dd>{item.author.join("、")}</dd></div>
        {/if}
        {#if item.director.length > 0}
          <div class="dt-credit"><dt>导演</dt><dd>{item.director.slice(0, 6).join("、")}</dd></div>
        {/if}
        {#if item.actor.length > 0}
          <div class="dt-credit"><dt>主演</dt><dd>{item.actor.slice(0, 6).join("、")}</dd></div>
        {/if}
      </dl>
    {/if}

    <section class="dt-field">
      <div class="dt-field-label">状态</div>
      <div class="dt-seg">
        {#each states as s (s)}
          <button
            type="button"
            class="dt-seg-btn {item.state === s ? 'active' : ''}"
            aria-pressed={item.state === s}
            onclick={() => onUpdate({ state: s })}
          >{STATE_LABELS[s]}</button>
        {/each}
      </div>
    </section>

    <section class="dt-field">
      <div class="dt-field-label">时间</div>
      <div class="dt-date-grid">
        <div class="dt-date-row">
          <label class="dt-date-label" for="dt-start-date">开始追</label>
          <div class="dt-date-control">
            <input
              id="dt-start-date"
              class="dt-date-input"
              type="date"
              value={item.startDate ?? ""}
              onchange={(e) => onUpdate({ startDate: e.currentTarget.value || null })}
            />
            {#if item.startDate}
              <button type="button" class="dt-link-btn" onclick={() => onUpdate({ startDate: null })}>清除</button>
            {/if}
          </div>
        </div>
        <div class="dt-date-row">
          <label class="dt-date-label" for="dt-finish-date">看完</label>
          <div class="dt-date-control">
            <input
              id="dt-finish-date"
              class="dt-date-input"
              type="date"
              value={item.finishDate ?? ""}
              onchange={(e) => onUpdate({ finishDate: e.currentTarget.value || null })}
            />
            {#if item.finishDate}
              <button type="button" class="dt-link-btn" onclick={() => onUpdate({ finishDate: null })}>清除</button>
            {/if}
          </div>
        </div>
      </div>
      <div class="dt-date-row">
        <span class="dt-date-label">添加日期</span>
        <span class="dt-date-value">{item.addedDate ?? "未知"}</span>
      </div>
      {#if item.collectionDate}
        <div class="dt-hint">豆瓣标记：{item.collectionDate}</div>
      {/if}
    </section>

    {#if showProgress}
      <section class="dt-field">
        <div class="dt-field-label">看到第几集</div>
        <div class="dt-progress">
          <button type="button" class="dt-step-btn" aria-label="减少一集" onclick={() => stepProgress(-1)}>−</button>
          <input
            class="dt-progress-input"
            type="number"
            min="1"
            step="1"
            placeholder="未记录"
            aria-label="看到第几集"
            value={item.watchedEpisode ?? ""}
            onchange={(e) => setProgressFromInput(e.currentTarget.value)}
          />
          <button type="button" class="dt-step-btn" aria-label="增加一集" onclick={() => stepProgress(1)}>＋</button>
          {#if item.episode}
            <span class="dt-progress-total">/ 共 {item.episode} 集</span>
          {/if}
        </div>
      </section>
    {/if}

    <section class="dt-field">
      <div class="dt-field-label">我的评分</div>
      <Stars value={item.myRating} editable size="lg" onRate={(v) => onUpdate({ myRating: v })} />
    </section>

    {#if item.desc}
      <section class="dt-field">
        <div class="dt-field-label">简介</div>
        <p class="dt-desc">{item.desc}</p>
      </section>
    {/if}

    {#if confirmingDelete}
      <div class="dt-confirm" role="alertdialog" aria-label="确认删除">
        <div class="dt-confirm-text">确定删除「{item.title}」这篇笔记吗？文件会移到回收站，可从回收站恢复。</div>
        <div class="dt-confirm-actions">
          <button type="button" class="dt-btn" onclick={() => (confirmingDelete = false)}>取消</button>
          <button
            type="button"
            class="dt-btn dt-btn-danger-solid"
            onclick={() => {
              confirmingDelete = false;
              onDelete();
            }}
          >确认删除</button>
        </div>
      </div>
    {/if}

    <div class="dt-detail-actions">
      <button type="button" class="dt-btn dt-btn-primary" onclick={onOpenNote}>打开笔记</button>
      <button type="button" class="dt-btn" onclick={onOpenUrl} disabled={!item.url}>在豆瓣打开</button>
      <button
        type="button"
        class="dt-btn dt-btn-danger"
        disabled={confirmingDelete}
        onclick={() => (confirmingDelete = true)}
      >删除笔记</button>
    </div>
  </div>
</div>
