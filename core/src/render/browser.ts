import { chromium, type Browser } from "playwright";

let _browser: Browser | null = null;
let _launching: Promise<Browser> | null = null;

/**
 * How long the browser stays up with no render using it. Chromium is 100-300 MB
 * resident on a box with no spare memory, and renders come in bursts (a post is
 * written by hand, then rendered a few times), so it goes after two quiet
 * minutes. The next render pays a 1-2 s launch.
 */
export const IDLE_CLOSE_MS = 120_000;

let _users = 0;
let _idleTimer: ReturnType<typeof setTimeout> | null = null;

function cancelIdleTimer(): void {
  if (_idleTimer) clearTimeout(_idleTimer);
  _idleTimer = null;
}

/**
 * Run `fn` with the shared browser. While any `fn` runs the browser is in use
 * and is never closed; when the last one finishes the idle timer starts, and a
 * new call cancels it. `idleMs` is for tests.
 */
export async function useBrowser<T>(fn: (browser: Browser) => Promise<T>, idleMs = IDLE_CLOSE_MS): Promise<T> {
  cancelIdleTimer();
  _users++;
  try {
    return await fn(await getBrowser());
  } finally {
    _users--;
    if (_users === 0) {
      cancelIdleTimer();
      _idleTimer = setTimeout(() => {
        _idleTimer = null;
        if (_users === 0) void closeBrowser().catch(() => undefined);
      }, idleMs);
      _idleTimer.unref();
    }
  }
}

export async function getBrowser(): Promise<Browser> {
  if (_browser && _browser.isConnected()) {
    return _browser;
  }
  if (_launching) return _launching;
  _launching = chromium
    .launch({ headless: true })
    .then((browser) => {
      _browser = browser;
      return browser;
    })
    .finally(() => {
      _launching = null;
    });
  return _launching;
}

export async function closeBrowser(): Promise<void> {
  cancelIdleTimer();
  if (_launching) await _launching.catch(() => undefined);
  if (_browser) {
    const b = _browser;
    _browser = null;
    await b.close();
  }
}
