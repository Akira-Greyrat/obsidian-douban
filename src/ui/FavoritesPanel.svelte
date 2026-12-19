<script lang="ts">
  import { tick } from "svelte";
  import { Menu } from "obsidian";
  import {
    FAVORITE_ROLES,
    ROLE_LABELS,
    addFavoriteGroup,
    addFavoriteMember,
    countFavoritesByRole,
    filterFavoriteMembers,
    moveFavoriteMember,
    removeFavoriteGroup,
    removeFavoriteMember,
    renameFavoriteGroup,
    type FavoriteData,
    type FavoriteGroup,
    type FavoriteMember,
    type FavoriteRole,
  } from "../data/favorites";
  import { todayIso } from "../data/status";
  import SelectMenu from "./SelectMenu.svelte";

  let {
    favorites,
    onchange,
    onClose,
  }: {
    favorites: FavoriteData;
    onchange: (next: FavoriteData) => void;
    onClose: () => void;
  } = $props();

  let query = $state("");
  let roleFilter = $state<FavoriteRole | "all">("all");
  let collapsed = $state<Record<string, boolean>>({});
  let memberName = $state("");
  let memberRole = $state<FavoriteRole>("actors");
  let memberGroupId = $state("");
  let addError = $state("");
  let newGroupOpen = $state(false);
  let newGroupDraft = $state("");
  let newGroupError = $state("");
  let pendingMoveId = $state<string | null>(null);
  let newGroupInput: HTMLInputElement | undefined = $state();
  let renamingId = $state<string | null>(null);
  let renameDraft = $state("");

  const roleCounts = $derived(countFavoritesByRole(favorites));
  const filtered = $derived(filterFavoriteMembers(favorites.members, { query, role: roleFilter }));
  const groupsView = $derived(
    favorites.groups.map((group) => ({
      group,
      members: filtered.filter((m) => m.groupId === group.id),
    })),
  );
  const effectiveGroupId = $derived(
    favorites.groups.some((g) => g.id === memberGroupId) ? memberGroupId : (favorites.groups[0]?.id ?? ""),
  );
  const memberGroupOptions = $derived(favorites.groups.map((g) => ({ value: g.id, label: g.name })));
  const roleOptions = FAVORITE_ROLES.map((r) => ({ value: r.key, label: r.label }));

  function emit(next: FavoriteData): void {
    if (next !== favorites) onchange(next);
  }

  function addMember(): void {
    const trimmed = memberName.trim();
    if (!trimmed) {
      addError = "请输入姓名";
      return;
    }
    const next = addFavoriteMember(favorites, {
      name: trimmed,
      role: memberRole,
      groupId: effectiveGroupId,
      addedDate: todayIso(),
    });
    if (next === favorites) {
      addError = `已有同名${ROLE_LABELS[memberRole]}`;
      return;
    }
    addError = "";
    memberName = "";
    emit(next);
  }

  function toggleGroup(id: string): void {
    collapsed = { ...collapsed, [id]: !collapsed[id] };
  }

  async function startNewGroup(pendingMove: string | null = null): Promise<void> {
    newGroupOpen = true;
    newGroupDraft = "";
    newGroupError = "";
    pendingMoveId = pendingMove;
    await tick();
    newGroupInput?.focus();
  }

  function submitNewGroup(): void {
    const trimmed = newGroupDraft.trim();
    if (!trimmed) {
      newGroupError = "请输入分组名称";
      return;
    }
    const next = addFavoriteGroup(favorites, trimmed);
    if (next === favorites) {
      newGroupError = "分组已存在";
      return;
    }
    let result = next;
    if (pendingMoveId) {
      const created = next.groups[next.groups.length - 1];
      result = moveFavoriteMember(next, pendingMoveId, created.id);
    }
    newGroupOpen = false;
    newGroupDraft = "";
    newGroupError = "";
    pendingMoveId = null;
    emit(result);
  }

  function cancelNewGroup(): void {
    newGroupOpen = false;
    newGroupDraft = "";
    newGroupError = "";
    pendingMoveId = null;
  }

  function startRename(group: FavoriteGroup): void {
    renamingId = group.id;
    renameDraft = group.name;
  }

  function commitRename(): void {
    if (!renamingId) return;
    const id = renamingId;
    renamingId = null;
    emit(renameFavoriteGroup(favorites, id, renameDraft));
  }

  function openGroupMenu(event: MouseEvent, group: FavoriteGroup): void {
    event.preventDefault();
    event.stopPropagation();
    const menu = new Menu();
    menu.addItem((item) =>
      item
        .setTitle("添加分组")
        .setIcon("folder-plus")
        .onClick(() => void startNewGroup(null)),
    );
    menu.addItem((item) => item.setTitle("重命名分组").setIcon("pencil").onClick(() => startRename(group)));
    menu.addItem((item) =>
      item
        .setTitle("删除分组")
        .setIcon("trash-2")
        .setDisabled(favorites.groups.length <= 1)
        .onClick(() => emit(removeFavoriteGroup(favorites, group.id))),
    );
    menu.showAtMouseEvent(event);
  }

  function openMemberMenu(event: MouseEvent, member: FavoriteMember): void {
    event.preventDefault();
    event.stopPropagation();
    const menu = new Menu();
    for (const g of favorites.groups) {
      const current = g.id === member.groupId;
      menu.addItem((item) =>
        item
          .setTitle(`移动到「${g.name}」`)
          .setIcon(current ? "check" : "folder")
          .setDisabled(current)
          .onClick(() => emit(moveFavoriteMember(favorites, member.id, g.id))),
      );
    }
    menu.addSeparator();
    menu.addItem((item) =>
      item
        .setTitle("新建分组并移入…")
        .setIcon("folder-plus")
        .onClick(() => void startNewGroup(member.id)),
    );
    menu.addSeparator();
    menu.addItem((item) =>
      item
        .setTitle("移除成员")
        .setIcon("trash-2")
        .onClick(() => emit(removeFavoriteMember(favorites, member.id))),
    );
    menu.showAtMouseEvent(event);
  }

  function focusSelect(node: HTMLInputElement): void {
    node.focus();
    node.select();
  }

  function onWindowKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    if (newGroupOpen) {
      cancelNewGroup();
    } else if (renamingId) {
      renamingId = null;
    } else {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div class="dt-modal-overlay">
  <button type="button" class="dt-modal-backdrop" aria-label="关闭喜欢列表" onclick={onClose}></button>
  <div class="dt-modal dt-fav-modal" role="dialog" aria-modal="true" aria-label="喜欢的人">
    <div class="dt-modal-head">
      <div class="dt-fav-heading">
        <h2 class="dt-modal-title">喜欢的人</h2>
        <span class="dt-fav-total">共 {roleCounts.all} 位</span>
      </div>
      <button type="button" class="dt-modal-close" aria-label="关闭" onclick={onClose}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <div class="dt-fav-toolbar">
      <label class="dt-fav-search">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8" />
          <path d="M16 16l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <input
          type="text"
          placeholder="搜索姓名…"
          aria-label="搜索喜欢的演员、导演、作家"
          value={query}
          oninput={(e) => (query = e.currentTarget.value)}
        />
      </label>

      <div class="dt-fav-roles" role="tablist" aria-label="按角色筛选">
        <button
          type="button"
          role="tab"
          class="dt-fav-role-tab {roleFilter === 'all' ? 'active' : ''}"
          aria-selected={roleFilter === "all"}
          onclick={() => (roleFilter = "all")}
        >全部<span class="dt-count">{roleCounts.all}</span></button>
        {#each FAVORITE_ROLES as role (role.key)}
          <button
            type="button"
            role="tab"
            class="dt-fav-role-tab {roleFilter === role.key ? 'active' : ''}"
            aria-selected={roleFilter === role.key}
            onclick={() => (roleFilter = role.key)}
          >{role.label}<span class="dt-count">{roleCounts[role.key]}</span></button>
        {/each}
      </div>

      <button
        type="button"
        class="dt-fav-newgroup-btn"
        title="添加分组"
        aria-label="添加分组"
        onclick={() => void startNewGroup(null)}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <form
      class="dt-fav-addbar"
      onsubmit={(e) => {
        e.preventDefault();
        addMember();
      }}
    >
      <input
        class="dt-fav-input"
        type="text"
        placeholder="添加姓名…"
        aria-label="添加姓名"
        value={memberName}
        oninput={(e) => {
          memberName = e.currentTarget.value;
          addError = "";
        }}
      />
      <SelectMenu
        label="角色"
        width="92px"
        value={memberRole}
        options={roleOptions}
        onchange={(v) => {
          memberRole = v as FavoriteRole;
          addError = "";
        }}
      />
      <SelectMenu
        label="分组"
        width="120px"
        value={effectiveGroupId}
        options={memberGroupOptions}
        onchange={(v) => (memberGroupId = v)}
      />
      <button type="submit" class="dt-fav-add-btn" disabled={!memberName.trim()}>添加</button>
    </form>
    {#if addError}
      <div class="dt-fav-error">{addError}</div>
    {/if}

    {#if newGroupOpen}
      <form
        class="dt-fav-newgroup"
        onsubmit={(e) => {
          e.preventDefault();
          submitNewGroup();
        }}
      >
        <span class="dt-fav-newgroup-label">{pendingMoveId ? "新建分组并移入" : "新建分组"}</span>
        <input
          bind:this={newGroupInput}
          class="dt-fav-input"
          type="text"
          placeholder="分组名称…"
          aria-label="分组名称"
          value={newGroupDraft}
          oninput={(e) => {
            newGroupDraft = e.currentTarget.value;
            newGroupError = "";
          }}
        />
        <button type="submit" class="dt-fav-add-btn">确定</button>
        <button type="button" class="dt-fav-cancel-btn" onclick={cancelNewGroup}>取消</button>
      </form>
      {#if newGroupError}
        <div class="dt-fav-error">{newGroupError}</div>
      {/if}
    {/if}

    <div class="dt-fav-list">
      {#if favorites.members.length === 0}
        <div class="dt-fav-empty">还没有记录，先在上方添加一位吧。</div>
      {:else if filtered.length === 0}
        <div class="dt-fav-empty">没有找到匹配的成员。</div>
      {:else}
        {#each groupsView as row (row.group.id)}
          <section class="dt-fav-group">
            <div class="dt-fav-group-head" role="group" oncontextmenu={(e) => openGroupMenu(e, row.group)}>
              <button
                type="button"
                class="dt-fav-caret {collapsed[row.group.id] ? '' : 'open'}"
                aria-label={collapsed[row.group.id] ? "展开分组" : "折叠分组"}
                aria-expanded={!collapsed[row.group.id]}
                onclick={() => toggleGroup(row.group.id)}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
              {#if renamingId === row.group.id}
                <input
                  class="dt-fav-rename-input"
                  type="text"
                  aria-label="分组名称"
                  {@attach focusSelect}
                  value={renameDraft}
                  oninput={(e) => (renameDraft = e.currentTarget.value)}
                  onblur={commitRename}
                  onkeydown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === "Escape") {
                      e.stopPropagation();
                      renamingId = null;
                    }
                  }}
                />
              {:else}
                <span class="dt-fav-group-name">{row.group.name}</span>
              {/if}
              <span class="dt-fav-group-count">{row.members.length}</span>
              <button
                type="button"
                class="dt-fav-group-more"
                title="分组操作"
                aria-label="分组操作"
                onclick={(e) => openGroupMenu(e, row.group)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.6" fill="currentColor" />
                  <circle cx="12" cy="12" r="1.6" fill="currentColor" />
                  <circle cx="19" cy="12" r="1.6" fill="currentColor" />
                </svg>
              </button>
            </div>

            {#if !collapsed[row.group.id]}
              {#if row.members.length === 0}
                <div class="dt-fav-group-empty">
                  {favorites.members.some((m) => m.groupId === row.group.id) ? "该分组下没有匹配的成员" : "暂无成员"}
                </div>
              {:else}
                <ul class="dt-fav-members">
                  {#each row.members as member (member.id)}
                    <li class="dt-fav-member" oncontextmenu={(e) => openMemberMenu(e, member)}>
                      <span class="dt-fav-member-name">{member.name}</span>
                      <span class="dt-fav-member-date">
                        {member.addedDate ? `添加于 ${member.addedDate}` : "添加日期未知"}
                      </span>
                      <span class="dt-fav-member-role">{ROLE_LABELS[member.role]}</span>
                      <button
                        type="button"
                        class="dt-fav-member-remove"
                        aria-label="移除 {member.name}"
                        title="移除"
                        onclick={() => emit(removeFavoriteMember(favorites, member.id))}
                      >
                        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                        </svg>
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
            {/if}
          </section>
        {/each}
      {/if}
    </div>

    <div class="dt-fav-footnote">右键分组可添加、重命名或删除分组；右键成员可移动到其他分组。</div>
  </div>
</div>
