<script lang="ts">
  import {
    FAVORITE_ROLES,
    addFavorite,
    removeFavorite,
    type FavoriteGroupKey,
    type FavoriteGroups,
  } from "../data/favorites";

  let {
    favorites,
    onchange,
    onClose,
  }: {
    favorites: FavoriteGroups;
    onchange: (next: FavoriteGroups) => void;
    onClose: () => void;
  } = $props();

  let drafts = $state<Record<FavoriteGroupKey, string>>({ actors: "", directors: "", authors: "" });

  function add(key: FavoriteGroupKey): void {
    const next = addFavorite(favorites, key, drafts[key]);
    if (next === favorites) return;
    drafts[key] = "";
    onchange(next);
  }

  function remove(key: FavoriteGroupKey, name: string): void {
    const next = removeFavorite(favorites, key, name);
    if (next !== favorites) onchange(next);
  }
</script>

<svelte:window onkeydown={(e) => { if (e.key === "Escape") onClose(); }} />

<div class="dt-modal-overlay">
  <button type="button" class="dt-modal-backdrop" aria-label="关闭喜欢列表" onclick={onClose}></button>
  <div class="dt-modal dt-fav-modal" role="dialog" aria-modal="true" aria-label="喜欢的演员、导演、作家">
    <div class="dt-modal-head">
      <h2 class="dt-modal-title">喜欢的人</h2>
      <button type="button" class="dt-modal-close" aria-label="关闭" onclick={onClose}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <p class="dt-fav-hint">记下你喜欢的演员、导演和作家，保存在本机插件数据中。</p>

    <div class="dt-fav-groups">
      {#each FAVORITE_ROLES as role (role.key)}
        <section class="dt-fav-group">
          <div class="dt-fav-group-title">
            {role.label}<span class="dt-count">{favorites[role.key].length}</span>
          </div>

          {#if favorites[role.key].length > 0}
            <div class="dt-fav-chips">
              {#each favorites[role.key] as name (name)}
                <span class="dt-fav-chip">
                  {name}
                  <button
                    type="button"
                    class="dt-fav-chip-remove"
                    aria-label="移除 {name}"
                    onclick={() => remove(role.key, name)}
                  >
                    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
                    </svg>
                  </button>
                </span>
              {/each}
            </div>
          {/if}

          <form
            class="dt-fav-add"
            onsubmit={(e) => {
              e.preventDefault();
              add(role.key);
            }}
          >
            <input
              class="dt-fav-input"
              type="text"
              placeholder="添加{role.label}姓名…"
              aria-label="添加{role.label}"
              value={drafts[role.key]}
              oninput={(e) => (drafts = { ...drafts, [role.key]: e.currentTarget.value })}
            />
            <button type="submit" class="dt-fav-add-btn" disabled={!drafts[role.key].trim()}>添加</button>
          </form>
        </section>
      {/each}
    </div>
  </div>
</div>
