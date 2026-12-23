import { describe, expect, it } from "vitest";
import { stripHtml } from "./body.js";

describe("stripHtml", () => {
  it("drops script and style blocks", () => {
    const out = stripHtml("<style>x{color:red}</style><p>Hello</p><script>alert(1)</script>");
    expect(out).toBe("Hello");
  });

  it("decodes common HTML entities", () => {
    expect(stripHtml("<p>Tom &amp; Jerry &#39;quoted&#39;</p>")).toBe("Tom & Jerry 'quoted'");
  });

  it("collapses whitespace", () => {
    expect(stripHtml("<p>a\n\n\nb     c</p>")).toBe("a b c");
  });

  it("strips comments", () => {
    expect(stripHtml("<!-- bad --><p>good</p>")).toBe("good");
  });
});

describe("stripHtml and character codes", () => {
  it.each([
    ["wait&hellip;", "wait…"],
    ["&icirc;n", "în"],
    ["&#x219;i", "și"],
    ["&#128512;", "😀"],
    ["&amp;lt;", "&lt;"],
  ])("reads %s as %s", (html, text) => {
    expect(stripHtml(`<p>${html}</p>`)).toBe(text);
  });

  it("keeps a less-than sign that starts no tag", () => {
    expect(stripHtml("<p>5 < 7 and 9 > 3</p>")).toBe("5 < 7 and 9 > 3");
  });

  it.each(["<", "<a", "<!--", "<script>"])("takes a time that grows with the length of repeated %s", (piece) => {
    const html = piece.repeat(Math.ceil((256 * 1024) / piece.length));
    const started = performance.now();
    stripHtml(html);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
