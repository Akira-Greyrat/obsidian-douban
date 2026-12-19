import { Plugin } from "obsidian";
import { TeleplayView, VIEW_TYPE_TELEPLAY } from "./ui/view";
import { DEFAULT_SETTINGS, DoubanTrackerSettingTab, type DoubanTrackerSettings } from "./settings";
import { normalizeFavoriteGroups } from "./data/favorites";

export default class DoubanTrackerPlugin extends Plugin {
  declare settings: DoubanTrackerSettings;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerView(VIEW_TYPE_TELEPLAY, (leaf) => new TeleplayView(leaf, this));
    this.addRibbonIcon("clapperboard", "追番追剧", () => void this.activateTeleplayView());
    this.addCommand({
      id: "open-teleplay-board",
      name: "打开追番追剧面板",
      callback: () => void this.activateTeleplayView(),
    });
    this.addSettingTab(new DoubanTrackerSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<DoubanTrackerSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data ?? {});
    this.settings.favorites = normalizeFavoriteGroups(data?.favorites);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async activateTeleplayView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_TELEPLAY);
    if (existing.length > 0) {
      await this.app.workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({ type: VIEW_TYPE_TELEPLAY, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
}
