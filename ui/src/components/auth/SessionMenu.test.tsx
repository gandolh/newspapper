// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SessionMenu } from "./SessionMenu";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.unstubAllGlobals();
});

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

const signOut = () => [...container!.querySelectorAll("button")].find((b) => b.textContent.trim() === "Sign out");

describe("Sign out", () => {
  it("says so in the corner when it fails", async () => {
    vi.stubGlobal("fetch", async (input: unknown) => {
      if (String(input).endsWith("/logout")) return json({ error: "internal" }, 500);
      return json(
        {
          user: { id: "tester-1", username: "tester", role: "editor", hasPassword: true },
          session: { origin: "local", expiresAt: 4_102_444_800_000 },
          ward: { enabled: false, linked: false },
        },
        200,
      );
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root!.render(<SessionMenu />));
    await until(() => signOut() !== undefined);

    await act(async () => signOut()!.click());
    await until(() => document.body.textContent.includes("Couldn't sign out"));

    expect(document.body.textContent).toContain("Couldn't sign out. You are still signed in.");
  });
});
