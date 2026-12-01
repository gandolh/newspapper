import { z } from "zod";

export const themeListSchema = z.array(z.object({ name: z.string(), tokens: z.looseObject({}).nullable() }));
