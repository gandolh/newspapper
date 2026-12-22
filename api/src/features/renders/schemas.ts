import { z } from "zod";

export const renderSummaryListSchema = z.array(
  z.object({
    id: z.number(),
    postId: z.number(),
    slideCount: z.number(),
    optimized: z.boolean(),
    current: z.boolean(),
    createdAt: z.string(),
    files: z.array(z.string()),
    thumb: z.string().nullable(),
  }),
);

const postId = "postId must be an integer";
export const renderQuerySchema = z.object({
  postId: z.coerce.number<unknown>({ error: postId }).int({ error: postId }).optional(),
});

export const renderParamsSchema = z.object({ id: z.string() });
