import { format, normalizeSource, parse } from "@newspapper/core/wizard";

export const MAX_IMPORT_BYTES = 256 * 1024;

export interface ImportableFile {
  name: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface ImportDeps {
  defaultTheme(): Promise<string>;
  createPost(markup: string, theme: string): Promise<{ id: number }>;
}

export type ImportResult = { ok: true; id: number } | { ok: false; message: string };

function refuse(name: string, reason: string): ImportResult {
  return { ok: false, message: `${name} ${reason}` };
}

export async function importWzd(file: ImportableFile, deps: ImportDeps): Promise<ImportResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return refuse(file.name, `is too large. A post is a few KB and the limit is ${MAX_IMPORT_BYTES / 1024} KB.`);
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return refuse(file.name, "is not UTF-8 text.");
  }

  const source = normalizeSource(text);
  if (!parse(source).doc.bodyElement) {
    return refuse(file.name, "is not a Newspapper post. It has no <body>.");
  }

  try {
    const theme = await deps.defaultTheme();
    const post = await deps.createPost(format(source), theme);
    return { ok: true, id: post.id };
  } catch (err) {
    return refuse(file.name, `could not be saved. ${(err as Error).message}`);
  }
}
