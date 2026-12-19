export type TeleplayState = "wish" | "do" | "collect";

export interface TeleplayItem {
  path: string;
  basename: string;
  title: string;
  originalTitle: string | null;
  aliases: string[];
  doubanId: string | null;
  url: string | null;
  state: TeleplayState | null;
  startDate: string | null;
  finishDate: string | null;
  myRating: number | null;
  doubanScore: number | null;
  episode: number | null;
  datePublished: string | null;
  genres: string[];
  countries: string[];
  time: string | null;
  desc: string | null;
  director: string[];
  actor: string[];
  collectionDate: string | null;
  createTime: string | null;
  coverSrc: string | null;
}

export interface TeleplayPatch {
  state?: TeleplayState;
  startDate?: string | null;
  finishDate?: string | null;
  myRating?: number | null;
}

export interface DoubanSearchResult {
  id: string;
  title: string;
  subtitle: string | null;
  year: string | null;
  episode: string | null;
  poster: string | null;
  url: string;
}

export interface DoubanSubjectDetail {
  doubanId: string;
  type: "tv" | "movie";
  title: string;
  originalTitle: string | null;
  year: string | null;
  score: number | null;
  genres: string[];
  datePublished: string | null;
  director: string[];
  actor: string[];
  aliases: string[];
  countries: string[];
  languages: string[];
  durations: string[];
  episodeCount: number | null;
  desc: string | null;
  url: string;
  posterUrl: string | null;
}
