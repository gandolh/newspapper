import { z } from "zod";

const sourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  rss: z.string(),
  enabled: z.boolean(),
  category: z.string().nullable(),
  lastFetchedAt: z.string().nullable(),
  lastError: z.string().nullable(),
});

export const sourceListSchema = z.array(sourceSchema);

export const sourceParamsSchema = z.object({ id: z.string() });

const required = "id, name, and rss are required";
const category = z.string({ error: "category must be a string" }).nullable().optional();
const enabled = z.boolean({ error: "enabled must be true or false" }).optional();

export const sourceInputSchema = z.object(
  {
    id: z
      .string({ error: required })
      .min(1, required)
      .regex(/^[a-z0-9-]*$/, "id takes lower case letters, digits and dashes"),
    name: z.string({ error: required }).min(1, required),
    rss: z.string({ error: required }).min(1, required),
    enabled,
    category,
  },
  { error: required },
);

export const sourcePatchSchema = z
  .object(
    {
      name: z.string({ error: "name must be a string" }).optional(),
      rss: z.string({ error: "rss must be a string" }).optional(),
      enabled,
      category,
    },
    { error: "body must be an object" },
  )
  .nullish();

export const pingSchema = z.object({
  ok: z.boolean(),
  itemCount: z.number().optional(),
  error: z.string().optional(),
  latencyMs: z.number(),
});
