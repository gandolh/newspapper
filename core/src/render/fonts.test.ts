import { describe, it, expect, afterAll } from "vitest";
import { createServer, type Server } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import type { AddressInfo } from "node:net";

import { renderTemplate } from "../templates/interpreter.js";
import type { Theme, TNode } from "../types.js";
import { htmlToJpeg } from "./screenshot.js";
import { probeChromium } from "./test-support/chromium.js";
import { FONT_DIR, localFontPath } from "./fonts.js";

const chromium = await probeChromium("fonts.test", "that rendered slides are set in Inter");

afterAll(() => chromium.close());

const servers: Server[] = [];

afterAll(() => {
  for (const s of servers) s.close();
});

interface FontOrigin {
  baseUrl: string;
  /** Every font path the render browser actually asked this origin for. */
  hits: string[];
}

async function startFontOrigin(): Promise<FontOrigin> {
  const hits: string[] = [];
  const server = createServer((req, res) => {
    const name = (req.url ?? "").split("/").pop() ?? "";
    hits.push(name);
    const file = `${FONT_DIR}/${name}`;
    if (!/^[A-Za-z0-9._-]+$/.test(name) || !existsSync(file)) {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.setHeader("Content-Type", "font/ttf");
    res.end(readFileSync(file));
  });
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return { baseUrl: `http://localhost:${port}/assets/fonts`, hits };
}

const FACE = "Inter";

const FACE_NAME = FACE.replace(/^['"]|['"]$/g, "");

const ABSENT_NAME = "NoSuchFaceOnThisMachine";

function themeWithFamily(fontFamily: string): Theme {
  return {
    name: "font-guard",
    colors: { surface: "#ffffff", "on-surface": "#000000" },
    typography: {
      display: {
        fontFamily,
        fontSize: "96px",
        fontWeight: "800",
        lineHeight: "1.1",
        letterSpacing: "-0.04em",
      },
      "body-md": {
        fontFamily,
        fontSize: "48px",
        fontWeight: "400",
        lineHeight: "1.4",
      },
    },
    rounded: { md: "0.75rem" },
    spacing: { md: "24px" },
    shapes: { borderRadius: "0.5rem", borderWidth: "2px" },
  };
}

const slide: TNode = {
  kind: "box",
  style: {
    width: "1080px",
    height: "1080px",
    background: "$color.surface",
    padding: "$spacing.md",
    display: "flex",
    flexDirection: "column",
    gap: "$spacing.md",
  },
  children: [
    {
      kind: "text",
      style: { typography: "display", color: "$color.on-surface" },
      text: "Handgloves 0123",
    },
    {
      kind: "text",
      style: { typography: "body-md", color: "$color.on-surface" },
      text: "The quick brown fox jumps over the lazy dog.",
    },
  ],
};

function slideHtml(fontBaseUrl: string): string {
  return renderTemplate(slide, {}, themeWithFamily(FACE), { index: 1, total: 1, fontBaseUrl });
}

function assertCannotLoadInter(html: string): void {
  if (/@font-face/i.test(html)) {
    throw new Error("the no-Inter control still defines an @font-face — it can load a face, so it is not a control");
  }
  const at = html.toLowerCase().indexOf(FACE_NAME.toLowerCase());
  if (at !== -1) {
    const around = html.slice(Math.max(0, at - 60), at + 60);
    throw new Error(
      `the no-Inter control names "${FACE_NAME}" at offset ${at} — it could be set in ` +
        `${FACE_NAME}, so it is not a control. Context: …${around}…`,
    );
  }
}

function noInterHtml(fontBaseUrl: string): string {
  const control = slideHtml(fontBaseUrl)
    .replace(/@font-face\{[^}]*\}/g, "")
    .replace(new RegExp(`\\b${FACE_NAME}\\b`, "gi"), ABSENT_NAME);
  assertCannotLoadInter(control);
  return control;
}

function inlineFamilies(html: string): string[] {
  const body = html.slice(html.indexOf("</style>"));
  return [...body.matchAll(/font-family:([^;"]*)/g)].map((m) => (m[1] ?? "").trim());
}

describe("the no-Inter control", () => {
  it("defines no font face and never names Inter", () => {
    const control = noInterHtml("/assets/fonts");
    expect(control, "the control still defines a face it could be drawn in").not.toMatch(/@font-face/i);
    expect(control.toLowerCase(), "the control names the face somewhere — it is not a no-Inter document").not.toContain(
      FACE_NAME.toLowerCase(),
    );
  });

  it("keeps the slide, and the subject's fallback tail, so the two fall back alike", () => {
    const subject = inlineFamilies(slideHtml("/assets/fonts"));
    const control = inlineFamilies(noInterHtml("/assets/fonts"));

    expect(subject.length, "the slide declares no inline font-family at all").toBeGreaterThan(0);
    expect(
      control,
      "control and subject declare different font stacks — a pixel difference " +
        "between them would not be attributable to the face alone",
    ).toEqual(subject.map((f) => f.replace(FACE_NAME, ABSENT_NAME)));

    for (const family of control) {
      expect(family.endsWith(",sans-serif"), `control declares "${family}"`).toBe(true);
    }
    expect(noInterHtml("/assets/fonts")).toContain("Handgloves 0123");
  });

  it("the subject, unlike the control, does define the face and ask for it", () => {
    const subject = slideHtml("/assets/fonts");
    expect(subject, "the interpreter stopped emitting @font-face").toMatch(/@font-face/);
    expect(subject).toContain("Inter-Regular.ttf");
  });
});

describe("rendered slides are set in Inter", () => {
  it("a rendered slide does not match the same slide with no Inter in it", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const origin = await startFontOrigin();
    const html = slideHtml(origin.baseUrl);

    const inter = await htmlToJpeg(html);
    const interAgain = await htmlToJpeg(html);
    const control = await htmlToJpeg(noInterHtml(origin.baseUrl));

    expect(
      inter.equals(interAgain),
      "two renders of the same slide differ — the comparison below is noise, not signal",
    ).toBe(true);

    expect(
      inter.equals(control),
      "the rendered slide is pixel-identical to a document that does not contain " +
        "Inter at all: Inter did not load and the render fell back to the default sans",
    ).toBe(false);
  }, 60_000);

  it("renders Inter without reaching the HTTP font origin at all", async (ctx) => {
    if (!chromium.orSkip((note) => ctx.skip(note))) return;

    const origin = await startFontOrigin();
    await htmlToJpeg(slideHtml(origin.baseUrl));

    expect(
      origin.hits,
      "the render browser fetched fonts over HTTP — the render must not depend " +
        "on the API being up, or on its CORS policy",
    ).toEqual([]);
  }, 60_000);
});

describe("localFontPath", () => {
  it("resolves every weight the interpreter injects", () => {
    for (const name of ["Regular", "Medium", "SemiBold", "Bold", "ExtraBold", "Black"]) {
      const file = localFontPath(`http://localhost:3001/assets/fonts/Inter-${name}.ttf`);
      expect(file, `Inter-${name}.ttf is missing from ${FONT_DIR}`).toBeTruthy();
      expect(existsSync(file as string)).toBe(true);
    }
  });

  it("refuses path traversal and unknown files", () => {
    expect(localFontPath("http://localhost:3001/assets/fonts/../../package.json")).toBeNull();
    expect(localFontPath("http://localhost:3001/assets/fonts/%2e%2e%2fpackage.json")).toBeNull();
    expect(localFontPath("http://localhost:3001/assets/fonts/Nope-Regular.ttf")).toBeNull();
    expect(localFontPath("not a url")).toBeNull();
  });
});
