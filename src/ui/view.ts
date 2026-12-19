import { ItemView, type WorkspaceLeaf } from "obsidian";
import { mount, unmount } from "svelte";
import App from "./App.svelte";
import type DoubanTrackerPlugin from "../main";

export const VIEW_TYPE_TELEPLAY = "douban-teleplay-view";

export class TeleplayView extends ItemView {
  private component: ReturnType<typeof mount> | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: DoubanTrackerPlugin) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE_TELEPLAY;
  }

  getDisplayText(): string {
    return "追番追剧";
  }

  getIcon(): string {
    return "clapperboard";
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("douban-tracker-view");
    this.component = mount(App, { target: this.contentEl, props: { plugin: this.plugin } });
  }

  async onClose(): Promise<void> {
    if (this.component) {
      unmount(this.component);
      this.component = null;
    }
  }
}
