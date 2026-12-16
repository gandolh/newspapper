import { describe, it, expect } from "vitest";
import { parse, walk, isElement } from "@newspapper/core/wizard";
import { blockPathOf, canContain, dropZones, slotsForSubtree, type DragSubject, type DropZone } from "./slots.js";
import { slidePaths } from "../editor/paths.js";
import { starterDocument } from "../editor/starter.js";

const SOURCE = starterDocument("2026-08-31");
const DOC = parse(SOURCE).doc;

function allRendered(): Set<number> {
  const out = new Set<number>();
  walk(DOC, (node) => {
    if (isElement(node)) out.add(node.loc.start.offset);
  });
  return out;
}

describe("canContain", () => {
  it("follows the catalogue rather than restating it", () => {
    expect(canContain("Slide", "Heading")).toBe(true);
    expect(canContain("Slide", "Slide")).toBe(false);
    expect(canContain("List", "Item")).toBe(true);
    expect(canContain("List", "Heading")).toBe(false);
    expect(canContain("Item", "Text")).toBe(false);
    expect(canContain("Heading", "Text")).toBe(false);
    expect(canContain("Stack", "Image")).toBe(true);
    expect(canContain("Nope", "Text")).toBe(false);
  });
});

describe("slotsForSubtree", () => {
  const rendered = allRendered();
  const first = slidePaths(DOC)[0]!;
  const second = slidePaths(DOC)[1]!;

  it("has no slots when nothing is being dragged", () => {
    expect(slotsForSubtree(DOC, first, null, rendered)).toEqual([]);
  });

  it("offers a slot on each side of every child", () => {
    const slots = slotsForSubtree(DOC, first, "Text", rendered);
    expect(slots).toHaveLength(6);
    expect(slots.map((s) => s.index)).toEqual([0, 1, 1, 2, 2, 3]);
    expect(new Set(slots.map((s) => s.parentPath.join()))).toEqual(new Set([first.join()]));
  });

  it("offers only the containers that accept the dragged component", () => {
    const slots = slotsForSubtree(DOC, second, "Item", rendered);
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) {
      expect(DOC.children).toBeTruthy();
      expect(slot.parentPath.length).toBeGreaterThan(second.length);
    }
  });

  it("nests: a List inside a Slide yields slots at two depths", () => {
    const slots = slotsForSubtree(DOC, second, "Text", rendered);
    const depths = new Set(slots.map((s) => s.depth));
    expect(depths.size).toBe(1);
    const itemSlots = slotsForSubtree(DOC, second, "Item", rendered);
    expect(new Set(itemSlots.map((s) => s.depth))).toEqual(new Set([1]));
  });

  it("sorts innermost last so a nested slot paints over its parent", () => {
    const slots = slotsForSubtree(DOC, [], "Text", rendered);
    const depths = slots.map((s) => s.depth);
    expect([...depths].sort((a, b) => a - b)).toEqual(depths);
  });

  it("gives an empty container one slot covering it", () => {
    const empty = parse(
      "<head>\n  <title>x</title>\n</head>\n\n<body>\n  <Slide>\n    <Stack />\n  </Slide>\n</body>\n",
    );
    const seen = new Set<number>();
    walk(empty.doc, (node) => {
      if (isElement(node)) seen.add(node.loc.start.offset);
    });
    const stackSlots = slotsForSubtree(empty.doc, slidePaths(empty.doc)[0]!, "Text", seen).filter(
      (s) => s.side === "inside",
    );
    expect(stackSlots).toHaveLength(1);
    expect(stackSlots[0]!.index).toBe(0);
  });

  it("skips a container the compiler did not render", () => {
    expect(slotsForSubtree(DOC, first, "Text", new Set())).toEqual([]);
  });
});

describe("dropZones", () => {
  const page = (slide: string): string =>
    `<head>\n  <title>Zones</title>\n</head>\n\n<body>\n  <Slide>\n${slide}\n  </Slide>\n</body>\n`;

  function zonesFor(source: string, drag: DragSubject | null) {
    const parsed = parse(source).doc;
    const seen = new Set<number>();
    walk(parsed, (node) => {
      if (isElement(node)) seen.add(node.loc.start.offset);
    });
    return dropZones(parsed, slidePaths(parsed)[0]!, drag, seen);
  }

  const on = (zones: DropZone[], path: readonly number[]) =>
    zones
      .filter((z) => blockPathOf(z.slot).join() === path.join())
      .map((z) => `${z.edge}:${z.slot.wrap ?? z.slot.side}`)
      .sort();

  const SLIDE = [1, 0];

  it("gives a block in a column four edges: inserts on top and bottom, Row wraps on the sides", () => {
    const zones = zonesFor(page("    <Heading>A</Heading>\n    <Text>B</Text>"), { component: "Text", path: null });
    expect(on(zones, [...SLIDE, 0])).toEqual(["bottom:after", "left:Row", "right:Row", "top:before"]);
    expect(zones.every((z) => z.bands === "edges")).toBe(true);
  });

  it("gives a Row cell inserts on its sides and Stack wraps on top and bottom", () => {
    const zones = zonesFor(page("    <Row>\n      <Text>A</Text>\n      <Text>B</Text>\n    </Row>"), {
      component: "Text",
      path: null,
    });
    expect(on(zones, [...SLIDE, 0, 1])).toEqual(["bottom:Stack", "left:before", "right:after", "top:Stack"]);
  });

  it("offers no side zones on the cells of a three-cell Row, and keeps their wraps", () => {
    const zones = zonesFor(
      page("    <Row>\n      <Text>A</Text>\n      <Text>B</Text>\n      <Text>C</Text>\n    </Row>"),
      { component: "Text", path: null },
    );
    for (const cell of [0, 1, 2]) {
      expect(on(zones, [...SLIDE, 0, cell])).toEqual(["bottom:Stack", "top:Stack"]);
    }
  });

  const FULL_ROW = page(
    "    <Heading>H</Heading>\n    <Row>\n      <Text>A</Text>\n      <Text>B</Text>\n      <Stack>\n        <Text>C</Text>\n      </Stack>\n    </Row>",
  );
  const ROW = [...SLIDE, 1];

  it("lets a cell move to a new place inside its own full Row", () => {
    const zones = zonesFor(FULL_ROW, { component: "Text", path: [...ROW, 0] });
    expect(on(zones, [...ROW, 1])).toEqual(["bottom:Stack", "left:before", "right:after", "top:Stack"]);
    expect(on(zones, [...ROW, 2])).toEqual(["bottom:Stack", "left:before", "right:after", "top:Stack"]);
    expect(on(zones, [...ROW, 0])).toEqual(["all:held"]);
  });

  it("keeps a full Row closed to a block from outside it, from the palette or from deeper inside it", () => {
    const fromOutside = zonesFor(FULL_ROW, { component: "Heading", path: [...SLIDE, 0] });
    const fromPalette = zonesFor(FULL_ROW, { component: "Text", path: null });
    const fromInside = zonesFor(FULL_ROW, { component: "Text", path: [...ROW, 2, 0] });
    for (const zones of [fromOutside, fromPalette]) {
      for (const cell of [0, 1, 2]) expect(on(zones, [...ROW, cell])).toEqual(["bottom:Stack", "top:Stack"]);
    }
    for (const cell of [0, 1]) expect(on(fromInside, [...ROW, cell])).toEqual(["bottom:Stack", "top:Stack"]);
  });

  it("gives a dragged Item only the before and after halves of list items", () => {
    const zones = zonesFor(
      page("    <Heading>A</Heading>\n    <List>\n      <Item>One</Item>\n      <Item>Two</Item>\n    </List>"),
      { component: "Item", path: null },
    );
    expect(zones.length).toBe(4);
    for (const zone of zones) {
      expect(zone.slot.parentPath).toEqual([...SLIDE, 1]);
      expect(zone.bands).toBe("halves");
      expect(["top", "bottom"]).toContain(zone.edge);
      expect(zone.slot.wrap).toBeUndefined();
    }
  });

  it("treats the List as the block when anything else is dragged over an item", () => {
    const zones = zonesFor(page("    <List>\n      <Item>One</Item>\n      <Item>Two</Item>\n    </List>"), {
      component: "Text",
      path: null,
    });
    expect(zones.every((z) => blockPathOf(z.slot).length === SLIDE.length + 1)).toBe(true);
    expect(on(zones, [...SLIDE, 0])).toEqual(["bottom:after", "left:Row", "right:Row", "top:before"]);
  });

  it("offers no zone on a dragged block or inside its subtree, and holds its box", () => {
    const own = [...SLIDE, 1];
    const zones = zonesFor(
      page("    <Heading>A</Heading>\n    <Row>\n      <Text>B</Text>\n      <Text>C</Text>\n    </Row>"),
      {
        component: "Row",
        path: own,
      },
    );
    const inside = zones.filter((z) => {
      const block = blockPathOf(z.slot);
      return own.every((n, i) => block[i] === n) && z.slot.side !== "held";
    });
    expect(inside).toEqual([]);
    const held = zones.filter((z) => z.slot.side === "held");
    expect(held).toHaveLength(1);
    expect(blockPathOf(held[0]!.slot)).toEqual(own);
    expect(on(zones, [...SLIDE, 0]).length).toBe(4);
  });

  it("keeps an empty container's inside zone deeper than its own edges", () => {
    const zones = zonesFor(page("    <Stack />"), { component: "Text", path: null });
    const inside = zones.find((z) => z.slot.side === "inside");
    const edges = zones.filter((z) => z.slot.side !== "inside");
    if (!inside) throw new Error("no inside zone");
    expect(inside.edge).toBe("all");
    expect(edges.length).toBe(4);
    expect(edges.every((z) => z.slot.depth < inside.slot.depth)).toBe(true);
  });

  it("offers nothing when nothing is dragged", () => {
    expect(zonesFor(page("    <Heading>A</Heading>"), null)).toEqual([]);
  });
});
