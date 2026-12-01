import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

describe(".env loading", () => {
  it("populates process.env from a .env in the working directory", async () => {
    const dir = mkdtempSync(join(tmpdir(), "newspapper-dotenv-"));
    const cwd = process.cwd();
    const probe = "NEWSPAPPER_DOTENV_PROBE";
    delete process.env[probe];

    try {
      writeFileSync(join(dir, ".env"), `${probe}=loaded\n`);
      process.chdir(dir);

      await import("./config.js");

      expect(process.env[probe]).toBe("loaded");
    } finally {
      process.chdir(cwd);
      delete process.env[probe];
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("is imported by the core barrel, which is how the api gets it", () => {
    const barrel = readFileSync(fileURLToPath(new URL("../index.ts", import.meta.url)), "utf8");
    expect(barrel).toMatch(/^import "\.\/util\/config\.js";$/m);
  });
});
