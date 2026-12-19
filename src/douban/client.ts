import { requestUrl } from "obsidian";
import type { DoubanSearchResult, DoubanSubjectDetail } from "../types";
import { mapRexxarBook, mapRexxarSubject, parseRexxarSearch, parseSearchResults } from "./parse";

const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function buildHeaders(cookie: string): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": MOBILE_UA,
    Referer: "https://m.douban.com/",
    Origin: "https://m.douban.com",
    "Accept-Language": "zh-CN,zh;q=0.9",
  };
  const c = cookie.trim();
  if (c) headers.Cookie = c;
  return headers;
}

export async function searchDouban(query: string, cookie: string): Promise<DoubanSearchResult[]> {
  const headers = buildHeaders(cookie);
  let primaryError: unknown = null;

  // Primary: mobile search (covers titles the suggest endpoint misses, e.g. 「超时空」).
  try {
    const url = `https://m.douban.com/rexxar/api/v2/search?q=${encodeURIComponent(query)}&type=movie&for_mobile=1`;
    const resp = await requestUrl({ url, headers, throw: false });
    if (resp.status >= 200 && resp.status < 300) {
      const results = parseRexxarSearch(JSON.parse(resp.text));
      if (results.length > 0) return results;
    } else {
      primaryError = new Error(`HTTP ${resp.status}`);
    }
  } catch (e) {
    primaryError = e;
  }

  // Fallback: subject_suggest JSON endpoint.
  try {
    const url = `https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(query)}`;
    const resp = await requestUrl({ url, headers, throw: false });
    if (resp.status < 200 || resp.status >= 300) throw new Error(`HTTP ${resp.status}`);
    return parseSearchResults(JSON.parse(resp.text));
  } catch (e) {
    throw new Error("搜索豆瓣失败，请稍后再试", { cause: primaryError ?? e });
  }
}

export async function fetchSubjectDetail(doubanId: string, cookie: string): Promise<DoubanSubjectDetail> {
  const id = doubanId.trim();
  if (!/^\d+$/.test(id)) throw new Error("豆瓣条目 ID 不正确");
  for (const kind of ["tv", "movie", "book"] as const) {
    const url = `https://m.douban.com/rexxar/api/v2/${kind}/${id}?for_mobile=1`;
    try {
      const resp = await requestUrl({ url, headers: buildHeaders(cookie), throw: false });
      if (resp.status < 200 || resp.status >= 300) continue;
      const json: unknown = JSON.parse(resp.text);
      return kind === "book" ? mapRexxarBook(json) : mapRexxarSubject(json);
    } catch {
      // try the next subject kind
    }
  }
  throw new Error("未找到该豆瓣条目，或豆瓣接口暂时不可用");
}

export async function downloadImage(url: string, cookie: string): Promise<{ data: ArrayBuffer; ext: string }> {
  const resp = await requestUrl({ url, headers: buildHeaders(cookie), throw: false });
  if (resp.status < 200 || resp.status >= 300) throw new Error(`图片下载失败（${resp.status}）`);
  const data = resp.arrayBuffer;
  if (!data || data.byteLength === 0) throw new Error("图片下载失败：内容为空");
  let ext = "jpg";
  try {
    const m = /\.(jpe?g|png|webp|gif|avif)$/.exec(new URL(url).pathname.toLowerCase());
    if (m) ext = m[1] === "jpeg" ? "jpg" : m[1];
  } catch {
    // keep default extension
  }
  return { data, ext };
}
