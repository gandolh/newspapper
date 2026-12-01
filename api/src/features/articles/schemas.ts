import { z } from "zod";
import { queryInteger, queryString } from "../../lib/schemas.js";

export const articleSchema = z.object({
  id: z.number(),
  sourceId: z.string().nullable(),
  sourceName: z.string(),
  guid: z.string(),
  title: z.string(),
  url: z.string().nullable(),
  body: z.string(),
  publishedAt: z.string(),
  savedAt: z.string(),
  note: z.string(),
});

export const articleSummaryListSchema = z.array(
  z.object({
    id: z.number(),
    sourceId: z.string().nullable(),
    sourceName: z.string(),
    guid: z.string(),
    title: z.string(),
    url: z.string().nullable(),
    publishedAt: z.string(),
    savedAt: z.string(),
    note: z.string(),
    excerpt: z.string(),
  }),
);

export const articleQuerySchema = z.object({
  sourceId: queryString,
  search: queryString,
  limit: queryInteger("limit must be an integer"),
  offset: queryInteger("offset must be an integer"),
});

const title = "title is required";
const optionalText = (field: string) => z.string({ error: `${field} must be a string` }).optional();

export const articleInputSchema = z.object(
  {
    title: z.string({ error: title }).min(1, title),
    note: optionalText("note"),
    sourceId: z.string({ error: "sourceId must be a string" }).nullable().optional(),
    sourceName: optionalText("sourceName"),
    guid: optionalText("guid"),
    url: z.string({ error: "url must be a string" }).nullable().optional(),
    body: optionalText("body"),
    publishedAt: optionalText("publishedAt"),
  },
  { error: title },
);

export const articleParamsSchema = z.object({ id: z.string() });

const note = "note must be a string";
export const notePatchSchema = z.object({ note: z.string({ error: note }) }, { error: note });

export const okSchema = z.object({ ok: z.literal(true) });
