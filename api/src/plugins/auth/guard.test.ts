import { describe, it, expect } from "vitest";
import { isGuardedPath } from "./guard.js";

describe("isGuardedPath", () => {
  it("guards the API, the render output and uploads", () => {
    expect(isGuardedPath("/api/posts")).toBe(true);
    expect(isGuardedPath("/output/*")).toBe(true);
    expect(isGuardedPath("/uploads/:ref")).toBe(true);
  });

  it("leaves health, the UI and the fonts public", () => {
    expect(isGuardedPath("/api/health")).toBe(false);
    expect(isGuardedPath("/assets/fonts/*")).toBe(false);
    expect(isGuardedPath("/index.html")).toBe(false);
    expect(isGuardedPath("/posts")).toBe(false);
  });

  it("guards an unmatched /api/ URL too, so a 404 does not leak which paths exist", () => {
    expect(isGuardedPath("/api/nothing-here?x=1")).toBe(true);
  });
});
