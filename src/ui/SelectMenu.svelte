<script lang="ts">
  let {
    value,
    options,
    label,
    onchange,
    width = "auto",
    align = "left",
  }: {
    value: string;
    options: { value: string; label: string }[];
    label: string;
    onchange: (value: string) => void;
    width?: string;
    align?: "left" | "right";
  } = $props();

  let open = $state(false);
  let root: HTMLDivElement | undefined = $state();

  const selectedLabel = $derived(options.find((o) => o.value === value)?.label ?? "");

  function toggle(): void {
    open = !open;
  }

  function choose(next: string): void {
    onChange(next);
    open = false;
  }

  function onChange(next: string): void {
    onchange(next);
  }

  function onWindowPointerDown(event: PointerEvent): void {
    if (!open) return;
    if (root && !root.contains(event.target as Node)) open = false;
  }
</script>

<svelte:window onpointerdown={onWindowPointerDown} />

<div class="dt-select-menu" bind:this={root} style="width: {width}">
  <button
    type="button"
    class="dt-select-trigger"
    aria-label={label}
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={toggle}
    onkeydown={(e) => {
      if (e.key === "Escape" && open) {
        e.stopPropagation();
        open = false;
      }
    }}
  >
    <span class="dt-select-label">{selectedLabel}</span>
    <svg class="dt-select-chevron" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>

  {#if open}
    <ul class="dt-select-menu-list {align === 'right' ? 'right' : ''}" role="listbox" aria-label={label}>
      {#each options as opt (opt.value)}
        <li>
          <button
            type="button"
            class="dt-select-option {opt.value === value ? 'selected' : ''}"
            role="option"
            aria-selected={opt.value === value}
            onclick={() => choose(opt.value)}
          >
            <span class="dt-select-option-label">{opt.label}</span>
            {#if opt.value === value}
              <svg class="dt-select-check" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
