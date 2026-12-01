import "./util/config.js";

export * from "./types.js";

export * from "./storage/index.js";

export { fetchBody, stripHtml } from "./scrape/body.js";
export { fetchFeed, fetchFeedConditional } from "./scrape/rss.js";
export type { RssItem, FeedFetchOptions, FeedFetchResult } from "./scrape/rss.js";
export { searchArticles, pingSource } from "./scrape/index.js";
export type { SearchOptions, SearchResult, ScrapedArticle, ScrapeProgressEvent, PingResult } from "./scrape/index.js";

export * from "./reader/index.js";

export { log } from "./util/logger.js";
export {
  ensureDir,
  ensureParent,
  todayLocal,
  nextOutputDir,
  repoRoot,
  outputRoot,
  uploadsRoot as uploadsRootDir,
  dbPath,
  sourcesSeedPath,
  fontsDir,
  designSystemsDir,
  uiDistDir,
} from "./util/paths.js";

export * from "./render/index.js";

export { loadTheme, listThemes } from "./themes/index.js";

export * from "./wizard/index.js";

export { renderTemplate, resolveStyle, validateSlideData } from "./templates/interpreter.js";

export * from "./uploads/index.js";
