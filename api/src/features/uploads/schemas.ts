import { parseUploadRef } from "@newspapper/core";
import { z } from "zod";

const uploadFields = {
  id: z.number(),
  ref: z.string(),
  filename: z.string(),
  mime: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  bytes: z.number(),
  createdAt: z.string(),
  src: z.string(),
  url: z.string(),
  originalUrl: z.string(),
};

export const uploadSchema = z.object(uploadFields);
export const uploadListSchema = z.array(uploadSchema);

export const storedUploadSchema = z.object({
  ...uploadFields,
  original: z.object({ width: z.number(), height: z.number(), bytes: z.number() }),
});

export const uploadErrorSchema = z.object({ error: z.string(), code: z.string().optional() });

function lenientCount(fallback: number, max: number) {
  return z.coerce
    .number<unknown>()
    .int()
    .min(0)
    .catch(fallback)
    .transform((n) => Math.min(n, max));
}

export const uploadQuerySchema = z.object({
  limit: lenientCount(100, 500),
  offset: lenientCount(0, Number.MAX_SAFE_INTEGER),
});

const id = "id must be an integer";
export const uploadParamsSchema = z.object({ id: z.coerce.number<string>({ error: id }).int({ error: id }) });

export const refParamsSchema = z.object({ ref: z.string().transform(parseUploadRef) });

export const deletedSchema = z.object({ id: z.number(), deleted: z.literal(true) });
