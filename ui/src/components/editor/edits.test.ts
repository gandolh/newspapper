import { describe, it, expect } from "vitest";
import {
  format,
  isElement,
  isFormatted,
  lintSource,
  parse,
  resolveBindings,
  walk,
  WZD_SAMPLES,
} from "@newspapper/core/wizard";
import {
  applyDrop,
  duplicateNode,
  insertComponent,
  makeElement,
  moveNode,
  nudgeNode,
  removeNode,
  sanitizeAttrValue,
  sanitizeText,
  setHeadField,
  setProp,
  setTextContent,
  starterElement,
} from "./edits.js";
import { bodyPath, elementAtPath, samePath, slidePaths } from "./paths.js";
import { blockPathOf, dropZones, type DragSubject, type DropZone } from "./preview/slots.js";
import { textOf } from "./props.js";
import { STARTER_TITLE, starterDocument } from "./starter.js";

const DOC = starterDocument("2026-08-31");

function doc(source: string) {
  return parse(source).doc;
}

function firstSlide(source: string): readonly number[] {
  return slidePaths(doc(source))[0];
}

describe("the starter document", () => {
  it("is canonical and lints clean", () => {
    expect(isFormatted(DOC)).toBe(true);
    expect(lintSource(DOC)).toEqual([]);
  });

  it("prints the post title on slide 1 and follows a rename", () => {
    const heading = [...firstSlide(DOC), 1];
    const shown = (source: string): string => {
      const parsed = doc(source);
      return resolveBindings(textOf(elementAtPath(parsed, heading)!), parsed.head);
    };
    expect(shown(DOC)).toBe(STARTER_TITLE);
    expect(shown(setHeadField(DOC, "title", "Renamed"))).toBe("Renamed");
  });
});

describe("setHeadField on the title and the caption", () => {
  it("writes the new title into the source", () => {
    expect(setHeadField(DOC, "title", "New")).toContain("<title>New</title>");
  });

  it("writes the caption", () => {
    expect(setHeadField(DOC, "caption", "Fresh words")).toContain("<caption>Fresh words</caption>");
  });
});

describe("setProp", () => {
  it("writes a prop and leaves the source formatter-canonical", () => {
    const heading = [...firstSlide(DOC), 1];
    const next = setProp(DOC, heading, "align", "center");
    expect(isFormatted(next)).toBe(true);
    expect(elementAtPath(doc(next), heading)?.props).toMatchObject({
      size: "xl",
      align: "center",
    });
  });

  it("inserts a new prop in catalogue order", () => {
    const kicker = [...firstSlide(DOC), 0];
    const next = setProp(setProp(DOC, kicker, "emphasis", "strong"), kicker, "size", "sm");
    const el = elementAtPath(doc(next), kicker);
    expect(el?.attributes.map((a) => a.name)).toEqual(["size", "emphasis"]);
  });

  it("removes a prop when the value is empty", () => {
    const heading = [...firstSlide(DOC), 1];
    const next = setProp(DOC, heading, "size", "");
    expect(elementAtPath(doc(next), heading)?.props["size"]).toBeUndefined();
    expect(isFormatted(next)).toBe(true);
  });

  it("leaves unparseable source alone", () => {
    const broken = "<head><title>x</head>";
    expect(setProp(broken, [0], "align", "center")).toBe(broken);
  });
});

describe("setTextContent", () => {
  it("replaces the text and flattens what a person cannot type", () => {
    const heading = [...firstSlide(DOC), 1];
    const next = setTextContent(DOC, heading, "  a <b>  bold   claim  ");
    const el = elementAtPath(doc(next), heading);
    expect(el?.children).toHaveLength(1);
    expect(el?.children[0]).toMatchObject({ kind: "text", value: "a b> bold claim" });
    expect(isFormatted(next)).toBe(true);
  });

  it("empties an element rather than leaving whitespace behind", () => {
    const heading = [...firstSlide(DOC), 1];
    const next = setTextContent(DOC, heading, "   ");
    expect(elementAtPath(doc(next), heading)?.children).toEqual([]);
    expect(next).toContain('<Heading size="xl" />');
  });
});

describe("insertComponent", () => {
  it("drops into the slot between existing children", () => {
    const slide = firstSlide(DOC);
    const next = insertComponent(DOC, slide, 1, "Divider");
    const children = elementAtPath(doc(next), slide)?.children.filter((c) => c.kind === "element");
    expect(children?.map((c) => (c as { type: string }).type)).toEqual(["Kicker", "Divider", "Heading", "Text"]);
    expect(isFormatted(next)).toBe(true);
  });

  it("clamps an out-of-range slot to the end", () => {
    const slide = firstSlide(DOC);
    const next = insertComponent(DOC, slide, 99, "PageCounter");
    const children = elementAtPath(doc(next), slide)?.children.filter((c) => c.kind === "element");
    expect((children?.[children.length - 1] as { type: string }).type).toBe("PageCounter");
  });

  it("adds a slide that lints clean", () => {
    const body = bodyPath(doc(DOC));
    expect(body).not.toBeNull();
    const next = insertComponent(DOC, body ?? [], 0, "Slide");
    expect(lintSource(next)).toEqual([]);
    expect(slidePaths(doc(next))).toHaveLength(3);
  });

  it("starts every catalogue component in a state the linter accepts", () => {
    const slide = firstSlide(DOC);
    for (const name of [
      "Stack",
      "Row",
      "List",
      "Quote",
      "Stat",
      "Kicker",
      "Source",
      "Divider",
      "Spacer",
      "PageCounter",
      "Heading",
      "Text",
    ]) {
      const next = insertComponent(DOC, slide, 0, name);
      expect(lintSource(next), name).toEqual([]);
      expect(isFormatted(next), name).toBe(true);
    }
  });
});

describe("removeNode / duplicateNode / moveNode", () => {
  it("removes a node", () => {
    const slide = firstSlide(DOC);
    const next = removeNode(DOC, [...slide, 0]);
    expect(next).not.toContain("<Kicker>");
    expect(isFormatted(next)).toBe(true);
  });

  it("duplicates a node in place", () => {
    const slide = firstSlide(DOC);
    const next = duplicateNode(DOC, [...slide, 0]);
    expect(next.match(/<Kicker>/g)).toHaveLength(2);
  });

  it("moves a node into another slide", () => {
    const [first, second] = slidePaths(doc(DOC));
    const next = moveNode(DOC, [...first, 0], second, 0);
    const target = elementAtPath(doc(next), second);
    expect((target?.children.filter((c) => c.kind === "element")[0] as { type: string }).type).toBe("Kicker");
    expect(elementAtPath(doc(next), first)?.children.filter((c) => c.kind === "element")).toHaveLength(2);
  });

  it("refuses to move a node into itself", () => {
    const slide = firstSlide(DOC);
    expect(moveNode(DOC, slide, [...slide, 0], 0)).toBe(DOC);
    expect(moveNode(DOC, slide, slide, 0)).toBe(DOC);
  });

  it("is a no-op when the slot is where the node already is", () => {
    const slide = firstSlide(DOC);
    expect(moveNode(DOC, [...slide, 1], slide, 1)).toBe(DOC);
    expect(moveNode(DOC, [...slide, 1], slide, 2)).toBe(DOC);
  });

  it("nudges a node one slot in each direction", () => {
    const slide = firstSlide(DOC);
    const up = nudgeNode(DOC, [...slide, 1], -1);
    const names = (source: string) =>
      elementAtPath(doc(source), slide)
        ?.children.filter((c) => c.kind === "element")
        .map((c) => (c as { type: string }).type);
    expect(names(up)).toEqual(["Heading", "Kicker", "Text"]);
    expect(names(nudgeNode(up, [...slide, 0], 1))).toEqual(["Kicker", "Heading", "Text"]);
  });
});

describe("setHeadField", () => {
  it("updates an existing field", () => {
    const next = setHeadField(DOC, "title", "A better title");
    expect(parse(next).doc.head["title"]).toBe("A better title");
    expect(isFormatted(next)).toBe(true);
  });

  it("inserts a missing field in canonical head order", () => {
    const stripped = setHeadField(DOC, "keywords", "");
    expect(parse(stripped).doc.head["keywords"]).toBeUndefined();
    const restored = setHeadField(stripped, "keywords", "budget, tax");
    const order = parse(restored)
      .doc.headElement?.children.filter((c) => c.kind === "element")
      .map((c) => (c as { type: string }).type);
    expect(order).toEqual(["title", "description", "keywords", "date", "caption", "hashtags"]);
  });

  it("creates <head> when the document has none", () => {
    const next = setHeadField("<body>\n  <Slide>\n    <Heading>Hi</Heading>\n  </Slide>\n</body>\n", "title", "Hi");
    expect(parse(next).doc.head["title"]).toBe("Hi");
    expect(isFormatted(next)).toBe(true);
  });
});

describe("sanitizers", () => {
  it("drops what the language cannot represent", () => {
    expect(sanitizeText("a\nb  c")).toBe("a b c");
    expect(sanitizeText("a <b")).toBe("a b");
    expect(sanitizeAttrValue(`he said "no"`)).toBe(`he said "no"`);
    expect(sanitizeAttrValue(`it's a "quote"`)).toBe(`it's a 'quote'`);
  });
});

describe("every edit over every sample leaves canonical source", () => {
  it("holds for a prop write on each sample's first slide", () => {
    for (const sample of WZD_SAMPLES) {
      const paths = slidePaths(doc(sample.source));
      if (!paths.length) continue;
      const next = setProp(sample.source, paths[0], "align", "center");
      expect(isFormatted(next), sample.name).toBe(true);
    }
  });
});

describe("makeElement / starterElement", () => {
  it("keeps props and attributes in step", () => {
    const el = makeElement("Heading", { size: "lg" });
    expect(el.props).toEqual({ size: "lg" });
    expect(el.attributes.map((a) => [a.name, a.value])).toEqual([["size", "lg"]]);
  });

  it("marks void components self-closing", () => {
    expect(starterElement("Divider").selfClosing).toBe(true);
    expect(starterElement("Heading").selfClosing).toBe(false);
  });
});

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
  const zones = dropZones(parsed, slidePaths(parsed)[0], drag, everyElement(source));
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
    const second = slidePaths(parsed)[1];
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
