<script lang="ts">
  import type DoubanTrackerPlugin from "../main";
  let { plugin }: { plugin: DoubanTrackerPlugin } = $props();
</script>

<div class="dt-app">
  追番追剧面板（建设中）{plugin.manifest.version}
</div>
