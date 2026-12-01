import { z } from "zod";

export const settingsSchema = z.object({ defaultTheme: z.string() });

export const settingsPatchSchema = z.object(
  {
    defaultTheme: z.string({ error: (issue) => `Unknown theme: "${String(issue.input)}"` }).optional(),
  },
  { error: "body must be an object" },
);
