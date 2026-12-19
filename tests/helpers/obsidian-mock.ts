export class TFile {
  path: string;
  basename: string;
  name: string;
  extension: string;

  constructor(path: string) {
    this.path = path;
    const parts = path.split("/");
    this.name = parts[parts.length - 1] ?? path;
    const dot = this.name.lastIndexOf(".");
    this.basename = dot > 0 ? this.name.slice(0, dot) : this.name;
    this.extension = dot > 0 ? this.name.slice(dot + 1) : "";
  }
}

export class App {}
export class Notice {
  constructor(public message: string) {}
}
export class Plugin {}
export class ItemView {}
export class PluginSettingTab {}
export class Setting {}

export async function requestUrl(): Promise<never> {
  throw new Error("requestUrl is not available in unit tests");
}
