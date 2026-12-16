import { describe, it, expect } from "vitest";
import { format, isElement, lintSource, parse, walk } from "@newspapper/core/wizard";
import { applyDrop } from "./drop.js";
import { elementAtPath, samePath, slidePaths } from "../editor/paths.js";
import { blockPathOf, dropZones, type DragSubject, type DropZone } from "./slots.js";

function doc(source: string) {
  return parse(source).doc;
}

function page(slide: string): string {
  const body = slide
    .trim()
    .split("\n")
    .map((line) => (line ? `    ${line}` : ""))
    .join("\n");
  return `<head>\n  <title>Drops</title>\n</head>\n\n<body>\n  <Slide>\n${body}\n  </Slide>\n</body>\n`;
}

function everyElement(source: string): Set<number> {
  const out = new Set<number>();
  walk(doc(source), (node) => {
    if (isElement(node)) out.add(node.loc.start.offset);
  });
  return out;
}

function zoneOn(source: string, drag: DragSubject, block: readonly number[], edge: string): DropZone {
  const parsed = doc(source);
  const zones = dropZones(parsed, slidePaths(parsed)[0]!, drag, everyElement(source));
  const found = zones.find((z) => samePath(blockPathOf(z.slot), block) && z.edge === edge);
  if (!found) throw new Error(`no ${edge} zone on ${block.join(".")}`);
  return found;
}

function dropNew(source: string, component: string, block: readonly number[], edge: string) {
  const zone = zoneOn(source, { component, path: null }, block, edge);
  return applyDrop(source, zone.slot, { kind: "new", component });
}

function dropMove(source: string, from: readonly number[], block: readonly number[], edge: string) {
  const type = elementAtPath(doc(source), from)?.type ?? "";
  const zone = zoneOn(source, { component: type, path: from }, block, edge);
  return applyDrop(source, zone.slot, { kind: "move", path: from });
}

function expectCanonical(result: { source: string; select: readonly number[] | null }, type: string): void {
  expect(format(result.source)).toBe(result.source);
  expect(lintSource(result.source)).toEqual([]);
  expect(elementAtPath(doc(result.source), result.select)?.type).toBe(type);
}

const SLIDE = [1, 0];

describe("applyDrop: a drop on a block's side splits it into columns", () => {
  const HEADED = page("<Heading>Two columns</Heading>\n<Text>Body copy.</Text>");

  it("right of a Heading in a Slide wraps both in a Row, heading first", () => {
    const result = dropNew(HEADED, "Text", [...SLIDE, 0], "right");
    expect(result.source).toBe(
      page(
        "<Row>\n  <Heading>Two columns</Heading>\n  <Text>A paragraph of body copy.</Text>\n</Row>\n<Text>Body copy.</Text>",
      ),
    );
    expect(result.select).toEqual([...SLIDE, 0, 1]);
    expectCanonical(result, "Text");
  });

  it("left of it puts the new block first", () => {
    const result = dropNew(HEADED, "Text", [...SLIDE, 0], "left");
    expect(result.source).toBe(
      page(
        "<Row>\n  <Text>A paragraph of body copy.</Text>\n  <Heading>Two columns</Heading>\n</Row>\n<Text>Body copy.</Text>",
      ),
    );
    expect(result.select).toEqual([...SLIDE, 0, 0]);
    expectCanonical(result, "Text");
  });

  it("top and bottom of a block in a Slide insert before and after it, as before", () => {
    const top = dropNew(HEADED, "Kicker", [...SLIDE, 0], "top");
    expect(top.source).toBe(page("<Kicker>Kicker</Kicker>\n<Heading>Two columns</Heading>\n<Text>Body copy.</Text>"));
    expectCanonical(top, "Kicker");
    const bottom = dropNew(HEADED, "Divider", [...SLIDE, 0], "bottom");
    expect(bottom.source).toBe(page("<Heading>Two columns</Heading>\n<Divider />\n<Text>Body copy.</Text>"));
    expectCanonical(bottom, "Divider");
  });
});

describe("applyDrop: a drop on a cell's top or bottom stacks it", () => {
  const ROW = page("<Row>\n  <Text>Left</Text>\n  <Text>Right</Text>\n</Row>");

  it("bottom of a Text in a Row cell wraps the cell in a Stack", () => {
    const result = dropNew(ROW, "Heading", [...SLIDE, 0, 0], "bottom");
    expect(result.source).toBe(
      page(
        "<Row>\n  <Stack>\n    <Text>Left</Text>\n    <Heading>A heading</Heading>\n  </Stack>\n  <Text>Right</Text>\n</Row>",
      ),
    );
    expect(result.select).toEqual([...SLIDE, 0, 0, 1]);
    expectCanonical(result, "Heading");
  });

  it("right of a Row cell inserts into the Row", () => {
    const result = dropNew(ROW, "Stat", [...SLIDE, 0, 0], "right");
    expect(result.source).toBe(
      page('<Row>\n  <Text>Left</Text>\n  <Stat label="What it counts">42</Stat>\n  <Text>Right</Text>\n</Row>'),
    );
    expect(result.select).toEqual([...SLIDE, 0, 1]);
    expectCanonical(result, "Stat");
  });
});

describe("applyDrop: a cell moves inside its own full Row", () => {
  const FULL = page("<Row>\n  <Text>A</Text>\n  <Text>B</Text>\n  <Text>C</Text>\n</Row>");

  it("right of the last cell moves the first cell to the end, and the Row keeps three columns", () => {
    const result = dropMove(FULL, [...SLIDE, 0, 0], [...SLIDE, 0, 2], "right");
    expect(result.source).toBe(page("<Row>\n  <Text>B</Text>\n  <Text>C</Text>\n  <Text>A</Text>\n</Row>"));
    expect(result.select).toEqual([...SLIDE, 0, 2]);
    expectCanonical(result, "Text");
  });

  it("offers no side insert to a new block", () => {
    expect(() => dropNew(FULL, "Text", [...SLIDE, 0, 2], "right")).toThrow("no right zone");
  });
});

describe("applyDrop: a container emptied by a move tidies up", () => {
  const OUT = (row: string) => page(`<Heading>Top</Heading>\n${row}`);

  it("moving one of two cells out of a propless Row leaves the other cell in the Row's place", () => {
    const source = OUT("<Row>\n  <Text>Left</Text>\n  <Text>Right</Text>\n</Row>");
    const result = dropMove(source, [...SLIDE, 1, 0], [...SLIDE, 0], "bottom");
    expect(result.source).toBe(page("<Heading>Top</Heading>\n<Text>Left</Text>\n<Text>Right</Text>"));
    expect(result.select).toEqual([...SLIDE, 1]);
    expectCanonical(result, "Text");
  });

  it("keeps a Row that carries a prop", () => {
    const source = OUT('<Row size="lg">\n  <Text>Left</Text>\n  <Text>Right</Text>\n</Row>');
    const result = dropMove(source, [...SLIDE, 1, 0], [...SLIDE, 0], "bottom");
    expect(result.source).toBe(
      page('<Heading>Top</Heading>\n<Text>Left</Text>\n<Row size="lg">\n  <Text>Right</Text>\n</Row>'),
    );
    expectCanonical(result, "Text");
  });

  it("removes a propless Stack the move leaves empty", () => {
    const source = OUT("<Stack>\n  <Text>Alone</Text>\n</Stack>");
    const result = dropMove(source, [...SLIDE, 1, 0], [...SLIDE, 0], "top");
    expect(result.source).toBe(page("<Text>Alone</Text>\n<Heading>Top</Heading>"));
    expectCanonical(result, "Text");
  });

  it("wraps first and tidies second: a cell dropped under its sibling stacks them in the Row's place", () => {
    const source = page("<Row>\n  <Text>Left</Text>\n  <Text>Right</Text>\n</Row>");
    const result = dropMove(source, [...SLIDE, 0, 0], [...SLIDE, 0, 1], "bottom");
    expect(result.source).toBe(page("<Stack>\n  <Text>Right</Text>\n  <Text>Left</Text>\n</Stack>"));
    expect(result.select).toEqual([...SLIDE, 0, 1]);
    expectCanonical(result, "Text");
  });

  it("never unwraps or removes a Slide", () => {
    const source = `<head>\n  <title>Drops</title>\n</head>\n\n<body>\n  <Slide>\n    <Heading>One</Heading>\n    <Text>Two</Text>\n  </Slide>\n\n  <Slide>\n    <Heading>Three</Heading>\n  </Slide>\n</body>\n`;
    const parsed = doc(source);
    const second = slidePaths(parsed)[1]!;
    const from = [...SLIDE, 1];
    const zone = dropZones(parsed, second, { component: "Text", path: from }, everyElement(source)).find(
      (z) => samePath(blockPathOf(z.slot), [...second, 0]) && z.edge === "bottom",
    );
    if (!zone) throw new Error("no bottom zone on the second slide's heading");
    const result = applyDrop(source, zone.slot, { kind: "move", path: from });
    expect(slidePaths(doc(result.source))).toHaveLength(2);
    expect(result.source).toContain("<Slide>\n    <Heading>One</Heading>\n  </Slide>");
    expectCanonical(result, "Text");
  });

  it("never lifts an Item out of a List it leaves with one item", () => {
    const source = page(
      "<List>\n  <Item>One</Item>\n  <Item>Two</Item>\n</List>\n<List>\n  <Item>Three</Item>\n</List>",
    );
    const result = dropMove(source, [...SLIDE, 0, 0], [...SLIDE, 1, 0], "bottom");
    expect(result.source).toBe(
      page("<List>\n  <Item>Two</Item>\n</List>\n<List>\n  <Item>Three</Item>\n  <Item>One</Item>\n</List>"),
    );
    expectCanonical(result, "Item");
  });
});

describe("applyDrop: refusals and the blank line", () => {
  const ROW = page("<Heading>Top</Heading>\n<Row>\n  <Text>Left</Text>\n  <Text>Right</Text>\n</Row>");

  it("refuses a drop into the moved block's own subtree", () => {
    const into = applyDrop(
      ROW,
      { parentPath: [...SLIDE, 1], index: 0, side: "before" },
      { kind: "move", path: [...SLIDE, 1] },
    );
    expect(into).toEqual({ source: ROW, select: [...SLIDE, 1] });
    const wrapSelf = applyDrop(
      ROW,
      { parentPath: SLIDE, index: 1, side: "before", wrap: "Row" },
      { kind: "move", path: [...SLIDE, 1] },
    );
    expect(wrapSelf.source).toBe(ROW);
  });

  it("leaves the source alone for the held zone and for a move to where the block already is", () => {
    const held = applyDrop(ROW, { parentPath: SLIDE, index: 0, side: "held" }, { kind: "move", path: [...SLIDE, 0] });
    expect(held).toEqual({ source: ROW, select: [...SLIDE, 0] });
    const same = applyDrop(ROW, { parentPath: SLIDE, index: 1, side: "before" }, { kind: "move", path: [...SLIDE, 0] });
    expect(same.source).toBe(ROW);
  });

  it("gives the wrapper the wrapped block's blank line and keeps the new pair tight", () => {
    const spaced = page("<Heading>Top</Heading>\n\n<Text>Spaced</Text>");
    const result = dropNew(spaced, "Kicker", [...SLIDE, 1], "right");
    expect(result.source).toBe(
      page("<Heading>Top</Heading>\n\n<Row>\n  <Text>Spaced</Text>\n  <Kicker>Kicker</Kicker>\n</Row>"),
    );
    expectCanonical(result, "Kicker");
  });

  it("drops a new Image with the src it is given", () => {
    const zone = zoneOn(ROW, { component: "Image", path: null }, [...SLIDE, 0], "left");
    const result = applyDrop(ROW, zone.slot, { kind: "new", component: "Image" }, { src: "up-1" });
    expect(result.source).toContain('<Row>\n      <Image src="up-1" />\n      <Heading>Top</Heading>\n    </Row>');
    expectCanonical(result, "Image");
  });
});
