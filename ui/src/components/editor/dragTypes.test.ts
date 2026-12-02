import { describe, it, expect } from "vitest";
import { edgeAt, zoneAt, zoneKey, type MeasuredZone } from "./dragTypes.js";
import type { SlotDescriptor } from "./preview/slots.js";

function slot(depth: number, index = 0): SlotDescriptor {
  return {
    parentPath: [1, 0],
    index,
    containerOffset: 0,
    childOffset: null,
    side: "before",
    depth,
  };
}

function zone(key: string, depth: number, box: [number, number, number, number]): MeasuredZone {
  const [left, top, width, height] = box;
  return {
    key,
    slot: slot(depth),
    client: { left, top, width, height },
    local: { left, top, width, height },
    edge: "top",
  };
}

describe("zoneAt", () => {
  const outer = zone("outer", 0, [0, 0, 100, 100]);
  const inner = zone("inner", 2, [40, 40, 20, 20]);

  it("finds nothing when the pointer is outside every zone", () => {
    expect(zoneAt([outer, inner], 500, 500)).toBeNull();
    expect(zoneAt([], 10, 10)).toBeNull();
  });

  it("picks the only zone under the pointer", () => {
    expect(zoneAt([outer, inner], 10, 10)?.key).toBe("outer");
  });

  it("lets the innermost zone win the overlap, whatever the order", () => {
    expect(zoneAt([outer, inner], 50, 50)?.key).toBe("inner");
    expect(zoneAt([inner, outer], 50, 50)?.key).toBe("inner");
  });

  it("includes the edges of a zone", () => {
    expect(zoneAt([outer], 0, 0)?.key).toBe("outer");
    expect(zoneAt([outer], 100, 100)?.key).toBe("outer");
    expect(zoneAt([outer], 101, 100)).toBeNull();
  });
});

describe("zoneKey", () => {
  it("is unique per slide, container, slot and edge", () => {
    const keys = new Set([
      zoneKey("1.0", slot(0, 0), "top"),
      zoneKey("1.0", slot(0, 0), "bottom"),
      zoneKey("1.0", slot(0, 1), "top"),
      zoneKey("1.1", slot(0, 0), "top"),
    ]);
    expect(keys.size).toBe(4);
  });
});

describe("edgeAt", () => {
  const box = { left: 0, top: 0, width: 400, height: 100 };

  it("splits a box into side bands of a quarter and a top and bottom half between them", () => {
    expect(edgeAt(box, 50, 50)).toBe("left");
    expect(edgeAt(box, 350, 50)).toBe("right");
    expect(edgeAt(box, 200, 20)).toBe("top");
    expect(edgeAt(box, 200, 80)).toBe("bottom");
  });

  it("keeps a side band at least 12 pixels wide on a narrow box", () => {
    const narrow = { left: 100, top: 0, width: 40, height: 40 };
    expect(edgeAt(narrow, 111, 5)).toBe("left");
    expect(edgeAt(narrow, 129, 5)).toBe("right");
    expect(edgeAt(narrow, 120, 5)).toBe("top");
  });

  it("splits only into halves for a list item", () => {
    expect(edgeAt(box, 10, 20, "halves")).toBe("top");
    expect(edgeAt(box, 390, 80, "halves")).toBe("bottom");
  });
});

describe("zoneAt on banded zones", () => {
  function banded(key: string, depth: number, edge: MeasuredZone["edge"], box: [number, number, number, number]) {
    return { ...zone(key, depth, box), edge, bands: "edges" as const };
  }

  const row = [
    banded("row-left", 0, "left", [0, 0, 300, 100]),
    banded("row-right", 0, "right", [0, 0, 300, 100]),
    banded("row-top", 0, "top", [0, 0, 300, 100]),
  ];
  const cell = [banded("cell-top", 1, "top", [0, 0, 100, 100]), banded("cell-bottom", 1, "bottom", [0, 0, 100, 100])];

  it("picks the zone whose edge the pointer is on", () => {
    expect(zoneAt(row, 10, 50)?.key).toBe("row-left");
    expect(zoneAt(row, 290, 50)?.key).toBe("row-right");
    expect(zoneAt(row, 150, 10)?.key).toBe("row-top");
    expect(zoneAt(row, 150, 90)).toBeNull();
  });

  it("lets the deepest block hold its box: a cell with no side zone does not fall through to the Row", () => {
    expect(zoneAt([...row, ...cell], 10, 50)).toBeNull();
    expect(zoneAt([...cell, ...row], 50, 20)?.key).toBe("cell-top");
    expect(zoneAt([...row, ...cell], 200, 50)).toBeNull();
    expect(zoneAt([...row, ...cell], 290, 50)?.key).toBe("row-right");
  });
});
