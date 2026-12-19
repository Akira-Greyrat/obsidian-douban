import { App, PluginSettingTab, Setting } from "obsidian";
import type DoubanTrackerPlugin from "./main";
import { normalizeVaultDir } from "./data/paths";
import { STATE_LABELS } from "./data/status";
import type { FavoriteGroups } from "./data/favorites";
import type { TeleplayState } from "./types";

export interface DoubanTrackerSettings {
  notesDir: string;
  movieDir: string;
  bookDir: string;
  assetsDir: string;
  cookie: string;
  defaultState: TeleplayState;
  favorites: FavoriteGroups;
}

export const DEFAULT_SETTINGS: DoubanTrackerSettings = {
  notesDir: "500-Template/teleplay",
  movieDir: "500-Template/movie",
  bookDir: "500-Template/book",
  assetsDir: "500-Template/assets",
  cookie: "",
  defaultState: "wish",
  favorites: { actors: [], directors: [], authors: [] },
};

const STATE_ORDER: TeleplayState[] = ["wish", "do", "collect"];

export class DoubanTrackerSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: DoubanTrackerPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("douban-tracker-settings");

    this.addDirSetting(containerEl, "剧集 / 动漫目录", "剧集和动漫笔记所在的库内目录。", "notesDir", DEFAULT_SETTINGS.notesDir);
    this.addDirSetting(containerEl, "电影目录", "电影笔记所在的库内目录。", "movieDir", DEFAULT_SETTINGS.movieDir);
    this.addDirSetting(containerEl, "书籍目录", "书籍笔记所在的库内目录。", "bookDir", DEFAULT_SETTINGS.bookDir);
    this.addDirSetting(containerEl, "封面资源目录", "封面图片所在的库内目录，导入新条目时封面会保存到这里。", "assetsDir", DEFAULT_SETTINGS.assetsDir);

    const cookieCard = containerEl.createDiv({ cls: "dt-setting-card dt-setting-cookie-card" });
    cookieCard.createDiv({ cls: "dt-setting-name", text: "豆瓣 Cookie" });
    cookieCard.createDiv({
      cls: "dt-setting-desc",
      text: "可选；仅当豆瓣接口要求验证时填写，只保存在本机插件数据里。",
    });
    const cookieInput = cookieCard.createEl("textarea", { cls: "dt-setting-textarea" });
    cookieInput.placeholder = "留空即可";
    cookieInput.value = this.plugin.settings.cookie;
    cookieInput.rows = 3;
    cookieInput.spellcheck = false;
    cookieInput.style.setProperty("height", "84px", "important");
    cookieInput.style.setProperty("min-height", "84px", "important");
    cookieInput.style.setProperty("max-height", "220px", "important");
    cookieInput.addEventListener("input", async () => {
      this.plugin.settings.cookie = cookieInput.value.trim();
      await this.plugin.saveSettings();
    });

    const stateSetting = new Setting(containerEl)
      .setName("默认状态")
      .setDesc("从豆瓣导入新条目时使用的状态。")
      .setClass("dt-setting-row dt-setting-seg-row");

    const group = stateSetting.controlEl.createDiv({
      cls: "dt-settings-seg",
      attr: { role: "group", "aria-label": "默认状态" },
    });
    const buttons = new Map<TeleplayState, HTMLButtonElement>();
    const syncButtons = (): void => {
      for (const [key, btn] of buttons) {
        const active = this.plugin.settings.defaultState === key;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", String(active));
      }
    };
    for (const state of STATE_ORDER) {
      const button = group.createEl("button", {
        cls: "dt-settings-seg-btn",
        text: STATE_LABELS[state],
        attr: { type: "button" },
      });
      button.addEventListener("click", async () => {
        this.plugin.settings.defaultState = state;
        await this.plugin.saveSettings();
        syncButtons();
      });
      buttons.set(state, button);
    }
    syncButtons();
  }

  private addDirSetting(
    containerEl: HTMLElement,
    name: string,
    desc: string,
    key: "notesDir" | "movieDir" | "bookDir" | "assetsDir",
    placeholder: string,
  ): void {
    new Setting(containerEl)
      .setName(name)
      .setDesc(desc)
      .setClass("dt-setting-row")
      .addText((text) => {
        text
          .setPlaceholder(placeholder)
          .setValue(this.plugin.settings[key])
          .onChange(async (value) => {
            const dir = normalizeVaultDir(value);
            if (!dir) return;
            this.plugin.settings[key] = dir;
            await this.plugin.saveSettings();
          });
        text.inputEl.addClass("dt-setting-input");
      });
  }
}
