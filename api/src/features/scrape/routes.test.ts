import { describe, expect, it } from "vitest";
import { useSignedInApp } from "../../testing/signedInApp.js";

const { inject } = useSignedInApp();

describe("POST /api/scrape", () => {
  it("errors over SSE when no keywords are given", async () => {
    const res = await inject({ method: "POST", url: "/api/scrape", payload: {} });
    expect(res.body).toContain("event: error");
  });
});
