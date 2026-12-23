export type SlideBlock =
  | { type: "title"; variant: "title-main"; text: string; kicker?: string }
  | { type: "title"; variant: "title-statement" | "title-question"; text: string }
  | { type: "body"; variant: "body-text"; heading: string; body: string }
  | { type: "body"; variant: "body-list"; heading: string; items: string[] }
  | {
      type: "body";
      variant: "body-comparison";
      heading: string;
      left: { label: string; body: string };
      right: { label: string; body: string };
    }
  | {
      type: "quote";
      variant: "quote-classic" | "quote-pullout" | "quote-reaction";
      quote: string;
      attribution: string;
    };

export interface PostPayload {
  date: string;
  title: string;
  theme: string;
  slides: SlideBlock[];
  caption?: string;
  hashtags?: string[];
}

export interface Article {
  id: number;
  sourceId: string | null;
  sourceName: string;
  guid: string;
  title: string;
  url: string | null;
  publishedAt: string;
  body: string;
  savedAt: string;
  note: string;
}

export interface ScrapedArticle {
  sourceId: string;
  sourceName: string;
  guid: string;
  title: string;
  url: string;
  body: string;
  publishedAt: string;
  matchCount: number;
}

export type PostStatus = "draft" | "published";

export interface PostHead {
  title: string;
  description: string;
  keywords: string[];
  date?: string;
  caption?: string;
  hashtags?: string[];
}

export interface Post {
  id: number;
  title: string;
  description: string;
  markup: string;
  version: string;
  theme: string;
  status: PostStatus;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface Keyword {
  id: number;
  name: string;
  postCount: number;
}

export interface User {
  subject: string;
  username: string;
}

export interface Upload {
  id: number;
  filename: string;
  storedPath: string;
  normalizedPath: string | null;
  mime: string;
  width: number | null;
  height: number | null;
  bytes: number;
  createdAt: string;
}

export interface RenderRecord {
  id: number;
  postId: number;
  outputDir: string;
  slideCount: number;
  optimized: boolean;
  sourceHash: string | null;
  createdAt: string;
}

/** @deprecated v2 payload post. Schema v3 stores markup; removed with the wizard routes. */
export interface PostRow {
  id: number;
  date: string;
  title: string;
  theme: string;
  payload: PostPayload;
  status: "draft" | "rendered";
  outputDir: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TStyle = Record<string, string | number>;

export type TNode =
  | { kind: "box"; style?: TStyle; children?: TNode[] }
  | { kind: "text"; style?: TStyle; text: string }
  | { kind: "repeat"; source: string; style?: TStyle; children: TNode[] };

export interface SourceConfig {
  id: string;
  name: string;
  rss: string;
  enabled: boolean;
  category?: string | null;
}

export interface Source extends SourceConfig {
  category: string | null;
  lastFetchedAt: string | null;
  lastError: string | null;
}

export interface Settings {
  defaultTheme: string;
}

export type PostSummary = Omit<Post, "markup" | "version">;

export type ArticleSummary = Omit<Article, "body"> & { excerpt: string };

export interface FeedItemSummary {
  id: number;
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  author: string | null;
  publishedAt: string | null;
  sortAt: string;
  read: boolean;
  saved: boolean;
  excerpt: string;
}

export interface FeedItem extends Omit<FeedItemSummary, "excerpt"> {
  guid: string;
  contentHtml: string;
  contentText: string;
  fetchedAt: string;
  readAt: string | null;
  articleId: number | null;
}

export interface FeedItemPage {
  items: FeedItemSummary[];
  nextCursor: string | null;
}

export interface ReaderCounts {
  unread: number;
  all: number;
  unreadBySource: Record<string, number>;
}
