import { describe, expect, it, vi } from "vitest";
import { WZD_SAMPLES, format } from "@newspapper/core/wizard";
import { importWzd, type ImportableFile } from "./importWzd";

function fileOf(name: string, content: string | Uint8Array): ImportableFile {
  const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  };
}

function depsOf() {
  const createPost = vi.fn(async () => ({ id: 7 }));
  return { createPost, deps: { defaultTheme: async () => "warm-industrial-2", createPost } };
}

const sample = WZD_SAMPLES[0].source;

describe("importWzd", () => {
  it("posts formatted markup with the default theme and returns the id", async () => {
    const { deps, createPost } = depsOf();
    const result = await importWzd(fileOf("a.wzd", sample), deps);
    expect(result).toEqual({ ok: true, id: 7 });
    expect(createPost).toHaveBeenCalledWith(format(sample), "warm-industrial-2");
  });

  it("still posts a file with lint errors", async () => {
    const { deps, createPost } = depsOf();
    const source = "<body><Slide><Heading bogus=\"1\">Hi</Heading></Slide></body>";
    expect(await importWzd(fileOf("lint.wzd", source), deps)).toEqual({ ok: true, id: 7 });
    expect(createPost).toHaveBeenCalledTimes(1);
  });

  it("refuses a 300 KB file", async () => {
    const { deps, createPost } = depsOf();
    const result = await importWzd(fileOf("big.wzd", sample + " ".repeat(300 * 1024)), deps);
    expect(result).toMatchObject({ ok: false });
    expect(result.ok === false && result.message).toContain("big.wzd is too large");
    expect(createPost).not.toHaveBeenCalled();
  });

  it("refuses a file with no body", async () => {
    const { deps, createPost } = depsOf();
    const result = await importWzd(fileOf("notes.txt", "just some notes"), deps);
    expect(result).toEqual({ ok: false, message: "notes.txt is not a Newspapper post. It has no <body>." });
    expect(createPost).not.toHaveBeenCalled();
  });

  it("refuses invalid UTF-8", async () => {
    const { deps, createPost } = depsOf();
    const result = await importWzd(fileOf("bad.wzd", new Uint8Array([0x3c, 0xff, 0xfe, 0x80])), deps);
    expect(result).toEqual({ ok: false, message: "bad.wzd is not UTF-8 text." });
    expect(createPost).not.toHaveBeenCalled();
  });

  it("turns CRLF and a BOM into LF without the BOM", async () => {
    const { deps, createPost } = depsOf();
    await importWzd(fileOf("crlf.wzd", "﻿" + sample.replace(/\n/g, "\r\n")), deps);
    const markup = (createPost.mock.calls[0] as unknown as [string, string])[0];
    expect(markup).not.toContain("\r");
    expect(markup.startsWith("﻿")).toBe(false);
  });

  it("reports an API failure as a refusal", async () => {
    const deps = {
      defaultTheme: async () => "x",
      createPost: async () => {
        throw new Error("Unknown theme");
      },
    };
    const result = await importWzd(fileOf("a.wzd", sample), deps);
    expect(result).toEqual({ ok: false, message: "a.wzd could not be saved. Unknown theme" });
  });
});
