<script lang="ts">
  let {
    value = null,
    max = 5,
    editable = false,
    size = "md",
    onRate,
  }: {
    value?: number | null;
    max?: number;
    editable?: boolean;
    size?: "sm" | "md" | "lg";
    onRate?: (v: number | null) => void;
  } = $props();

  const stars = $derived(Array.from({ length: max }, (_, i) => i + 1));
</script>

{#if editable}
  <div class="dt-stars dt-stars-{size} dt-stars-editable" role="group" aria-label="评分">
    {#each stars as n (n)}
      <button
        type="button"
        class="dt-star-btn {value !== null && n <= value ? 'filled' : ''}"
        aria-label="{n} 星"
        aria-pressed={value === n}
        onclick={() => onRate?.(value === n ? null : n)}
      >★</button>
    {/each}
  </div>
{:else if value !== null && value > 0}
  <span class="dt-stars dt-stars-{size}" aria-label="{value} 星">
    <span class="dt-stars-filled" aria-hidden="true">{"★".repeat(Math.min(max, value))}</span>
  </span>
{/if}
