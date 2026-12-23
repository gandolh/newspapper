import { z } from "zod";
import { errorSchema, queryInteger, queryString } from "../../lib/schemas.js";

const postFields = {
  id: z.number(),
  title: z.string(),
  description: z.string(),
  theme: z.string(),
  status: z.enum(["draft", "published"]),
  keywords: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
};

export const postSchema = z.object({ ...postFields, markup: z.string(), version: z.string() });

export const postChangedSchema = errorSchema.extend({ post: postSchema });

export const postSummaryListSchema = z.array(z.object(postFields));

export const keywordNamesSchema = z.array(z.string());

export const postQuerySchema = z.object({
  status: queryString,
  keyword: queryString,
  search: queryString,
  limit: queryInteger("limit must be an integer"),
  offset: queryInteger("offset must be an integer"),
});

export const postParamsSchema = z.object({ id: z.string() });

const markup = "markup is required and must be a string";

export const postInputSchema = z.object(
  {
    markup: z.string({ error: markup }),
    theme: z.string({ error: "theme must be a string" }).nullish(),
    basedOn: z.string({ error: "basedOn must be a string or null" }).nullish(),
  },
  { error: markup },
);

export const postCreateSchema = postInputSchema.extend({
  key: z.uuid({ error: "key must be a UUID" }).optional(),
});

const status = "status must be 'draft'. To publish a post, use Publish";
export const statusInputSchema = z.object({ status: z.literal("draft", { error: status }) }, { error: status });

export const deletedSchema = z.object({ id: z.number(), deleted: z.literal(true) });

export const publishResultSchema = z.object({
  post: postSchema,
  render: z.object({
    id: z.number(),
    postId: z.number(),
    slideCount: z.number(),
    optimized: z.boolean(),
    createdAt: z.string(),
  }),
  reencoded: z.number(),
});
