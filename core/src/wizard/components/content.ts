import type { TNode } from "../../types.js";
import { isElement } from "../ast.js";
import { parseUploadRef, UPLOADS_URL_PREFIX } from "../../uploads/ref.js";
import {
  alignOf,
  boxNode,
  contentOf,
  emphasisOf,
  sizeOf,
  textAlign,
  textNode,
  type WzdComponentRenderer,
  type WzdRenderContext,
} from "./context.js";
import {
  WZD_CAPTION_COLOR,
  WZD_CAPTION_TYPOGRAPHY,
  WZD_FRACTION_BY_SIZE,
  WZD_IMAGE_ASPECT,
  WZD_LIST_GAP_BY_SIZE,
  WZD_SPACING_BY_SIZE,
  WZD_TEXT_COLORS,
  colorToken,
  roundedToken,
  spacingToken,
  typographyToken,
} from "./style.js";

function words(el: Parameters<WzdComponentRenderer>[0], ctx: WzdRenderContext, text: string): TNode {
  return textNode(text, {
    typography: typographyToken(el.type, sizeOf(el)),
    color: colorToken(WZD_TEXT_COLORS[emphasisOf(el)]),
    textAlign: textAlign(alignOf(el, ctx)),
  });
}

export const Heading: WzdComponentRenderer = (el, ctx) => words(el, ctx, contentOf(el, ctx));

export const Text: WzdComponentRenderer = (el, ctx) => words(el, ctx, contentOf(el, ctx));

export const List: WzdComponentRenderer = (el, ctx) => {
  const size = sizeOf(el);
  const align = alignOf(el, ctx);
  const inner: WzdRenderContext = { ...ctx, align, size };
  return boxNode(
    {
      display: "flex",
      flexDirection: "column",
      gap: spacingToken(WZD_LIST_GAP_BY_SIZE[size]),
      textAlign: textAlign(align),
    },
    ctx.renderChildren(el.children.filter(isElement), inner),
  );
};

const BULLET = "•";

export const Item: WzdComponentRenderer = (el, ctx) => {
  const typography = typographyToken("Item", ctx.size);
  const color = colorToken(WZD_TEXT_COLORS[emphasisOf(el)]);
  return boxNode(
    {
      display: "flex",
      flexDirection: "row",
      gap: spacingToken(WZD_SPACING_BY_SIZE["sm"]),
      textAlign: textAlign(ctx.align),
    },
    [
      textNode(BULLET, { typography, color: colorToken(WZD_CAPTION_COLOR) }),
      textNode(contentOf(el, ctx), { typography, color, flex: 1 }),
    ],
  );
};

export const Quote: WzdComponentRenderer = (el, ctx) => {
  const align = alignOf(el, ctx);
  const children: TNode[] = [
    textNode(contentOf(el, ctx), {
      typography: typographyToken("Quote", sizeOf(el)),
      color: colorToken(WZD_TEXT_COLORS[emphasisOf(el)]),
      textAlign: textAlign(align),
    }),
  ];
  const by = el.props["by"];
  if (by) {
    children.push(
      textNode(`— ${by}`, {
        typography: WZD_CAPTION_TYPOGRAPHY,
        color: colorToken(WZD_CAPTION_COLOR),
        textAlign: textAlign(align),
      }),
    );
  }
  return boxNode(
    {
      display: "flex",
      flexDirection: "column",
      gap: spacingToken(WZD_SPACING_BY_SIZE["sm"]),
      textAlign: textAlign(align),
    },
    children,
  );
};

export const Stat: WzdComponentRenderer = (el, ctx) => {
  const align = alignOf(el, ctx);
  const children: TNode[] = [
    textNode(contentOf(el, ctx), {
      typography: typographyToken("Stat", sizeOf(el)),
      color: colorToken(WZD_TEXT_COLORS[emphasisOf(el)]),
      textAlign: textAlign(align),
    }),
  ];
  const label = el.props["label"];
  if (label) {
    children.push(
      textNode(label, {
        typography: WZD_CAPTION_TYPOGRAPHY,
        color: colorToken(WZD_CAPTION_COLOR),
        textTransform: "uppercase",
        textAlign: textAlign(align),
      }),
    );
  }
  return boxNode(
    {
      display: "flex",
      flexDirection: "column",
      gap: spacingToken(WZD_SPACING_BY_SIZE["xs"]),
      textAlign: textAlign(align),
    },
    children,
  );
};

/** `src` names an upload; anything else draws nothing, as the render does. */
export function imageUrl(src: string, baseUrl: string): string | null {
  if (!parseUploadRef(src)) return null;
  const prefix = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const written = src.trim();
  const name = written.startsWith(`${UPLOADS_URL_PREFIX}/`) ? written.slice(UPLOADS_URL_PREFIX.length + 1) : written;
  return `url('${prefix}/${name}')`;
}

export const Image: WzdComponentRenderer = (el, ctx) => {
  const src = el.props["src"];
  if (!src) return null;
  const align = alignOf(el, ctx);
  const picture = imageUrl(src, ctx.uploadBaseUrl);
  return boxNode(
    {
      width: WZD_FRACTION_BY_SIZE[sizeOf(el)],
      aspectRatio: WZD_IMAGE_ASPECT,
      borderRadius: roundedToken("md"),
      overflow: "hidden",
      backgroundColor: colorToken("surface-container"),
      ...(picture ? { backgroundImage: picture } : {}),
      backgroundSize: "cover",
      backgroundPosition: "center",
      marginLeft: align === "left" ? "0" : "auto",
      marginRight: align === "right" ? "0" : "auto",
    },
    [],
  );
};
