import { describe, expect, it } from "vitest";
import {
  WZD_COMPONENT_NAMES,
  WZD_HEAD_FIELDS,
  WZD_LINT_DEFAULTS,
  WZD_PROP_SCALES,
  WZD_RENDERABLE_NAMES,
  lintSource,
} from "@newspapper/core/wizard";
import { exampleSource, firstRequest, retryRequest, systemPrompt } from "./prompt.js";

describe("systemPrompt", () => {
  const prompt = systemPrompt();

  it("names every renderable component", () => {
    for (const name of WZD_RENDERABLE_NAMES) expect(prompt, name).toContain(`<${name}>:`);
  });

  it("names every catalogue entry, the declaring tags included", () => {
    for (const name of WZD_COMPONENT_NAMES) expect(prompt, name).toContain(`<${name}>`);
  });

  it("names every head field and marks the title required", () => {
    for (const field of WZD_HEAD_FIELDS) expect(prompt, field).toContain(`- <${field}>`);
    expect(prompt).toContain("- <title> (required):");
  });

  it("lists each scale's values and the slide limit", () => {
    for (const values of Object.values(WZD_PROP_SCALES)) expect(prompt).toContain(values.join(" | "));
    expect(prompt).toContain(`at most ${WZD_LINT_DEFAULTS.maxSlides} slides`);
  });

  it("carries a sample that parses and lints clean", () => {
    expect(prompt).toContain(exampleSource().trimEnd());
    expect(lintSource(exampleSource())).toEqual([]);
  });

  it("asks for the document alone", () => {
    expect(prompt).toContain("Reply with the document only, from <head> to </body>.");
  });
});

describe("firstRequest", () => {
  it("asks for the topic, the slide count and today's date", () => {
    const request = firstRequest({ topic: "Night trams", today: "2026-12-03", slides: 4 });
    expect(request).toContain("Write a post about: Night trams");
    expect(request).toContain("Use exactly 4 slides.");
    expect(request).toContain("Today's date is 2026-12-03.");
  });

  it("puts the source text in a delimited block", () => {
    const request = firstRequest({
      topic: "t",
      today: "2026-12-03",
      source: { name: "notes.txt", text: "Line one.\n" },
    });
    expect(request).toMatch(/=== SOURCE TEXT START ===\nLine one\.\n=== SOURCE TEXT END ===$/);
    expect(request).toContain("notes.txt");
  });
});

describe("retryRequest", () => {
  it("carries the original request, the previous document and its findings as line:column rule message", () => {
    const previous =
      "<head>\n  <title>T</title>\n</head>\n\n<body>\n  <Slide>\n    <Banner>Hi</Banner>\n  </Slide>\n</body>\n";
    const findings = lintSource(previous);
    const request = retryRequest("the original", previous, findings);
    expect(request.startsWith("the original\n")).toBe(true);
    expect(request).toContain(previous.trimEnd());
    expect(request).toContain("7:6 unknown-component Unknown component <Banner>. It is not in the catalogue.");
  });
});
