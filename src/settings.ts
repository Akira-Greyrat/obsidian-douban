import { App, PluginSettingTab, Setting } from "obsidian";
import type DoubanTrackerPlugin from "./main";
import { normalizeVaultDir } from "./data/paths";
import { STATE_LABELS } from "./data/status";
import type { TeleplayState } from "./types";

export interface DoubanTrackerSettings {
  notesDir: string;
  movieDir: string;
  bookDir: string;
  assetsDir: string;
  cookie: string;
  defaultState: TeleplayState;
}

export const DEFAULT_SETTINGS: DoubanTrackerSettings = {
  notesDir: "500-Template/teleplay",
  movieDir: "500-Template/movie",
  bookDir: "500-Template/book",
  assetsDir: "500-Template/assets",
  cookie: "",
  defaultState: "wish",
};

export class DoubanTrackerSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: DoubanTrackerPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("剧集 / 动漫目录")
      .setDesc("剧集和动漫笔记所在的库内目录。")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.notesDir)
          .setValue(this.plugin.settings.notesDir)
          .onChange(async (value) => {
            const dir = normalizeVaultDir(value);
            if (!dir) return;
            this.plugin.settings.notesDir = dir;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("电影目录")
      .setDesc("电影笔记所在的库内目录。")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.movieDir)
          .setValue(this.plugin.settings.movieDir)
          .onChange(async (value) => {
            const dir = normalizeVaultDir(value);
            if (!dir) return;
            this.plugin.settings.movieDir = dir;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("书籍目录")
      .setDesc("书籍笔记所在的库内目录。")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.bookDir)
          .setValue(this.plugin.settings.bookDir)
          .onChange(async (value) => {
            const dir = normalizeVaultDir(value);
            if (!dir) return;
            this.plugin.settings.bookDir = dir;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("封面资源目录")
      .setDesc("封面图片所在的库内目录，导入新条目时封面会保存到这里。")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.assetsDir)
          .setValue(this.plugin.settings.assetsDir)
          .onChange(async (value) => {
            const dir = normalizeVaultDir(value);
            if (!dir) return;
            this.plugin.settings.assetsDir = dir;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("豆瓣 Cookie")
      .setDesc("可选；仅当豆瓣接口要求验证时填写，只保存在本机插件数据里。")
      .addTextArea((area) =>
        area
          .setPlaceholder("留空即可")
          .setValue(this.plugin.settings.cookie)
          .onChange(async (value) => {
            this.plugin.settings.cookie = value.trim();
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("默认状态")
      .setDesc("从豆瓣导入新条目时使用的状态。")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(STATE_LABELS)
          .setValue(this.plugin.settings.defaultState)
          .onChange(async (value) => {
            this.plugin.settings.defaultState = value as TeleplayState;
            await this.plugin.saveSettings();
          }),
      );
  }
}
