import { z } from "zod";

export const errorSchema = z.object({ error: z.string() });

export const queryString = z.string({ error: "Each query parameter may be given once" }).optional();

export function queryInteger(message: string) {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number<unknown>({ error: message }).int({ error: message }).optional(),
  );
}

const positiveId = "id must be a positive integer";
export const positiveIdParams = z.object({
  id: z.coerce.number<string>({ error: positiveId }).int({ error: positiveId }).positive({ error: positiveId }),
});
