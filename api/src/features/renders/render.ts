import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { FastifyReply } from "fastify";
import { existsSync } from "node:fs";
import {
  findPost,
  latestRender,
  recordRender,
  removeOldRenders,
  removeRenderFolder,
  sourceHash,
  loadTheme,
  parseOrThrow,
  compileDocument,
  renderTemplate,
  renderSlides,
  resolveImageUrls,
  zipRun,
  uploadsBaseUrl,
  findUploadByRef,
  uploadFiles,
  parseUploadRef,
  elementChildren,
  walk,
  type WzdDocument,
  todayLocal,
  outputRoot,
  whileBeingMade,
  whileInUse,
} from "@newspapper/core";
import { db } from "../../lib/db.js";
import { renderParamsSchema } from "./schemas.js";
import { sseHeaders, sseWrite, sseDone, sseError } from "../../plugins/sse.js";

const outputPrefix = outputRoot();

export interface RenderRoutesOptions {
  port: number;
}

function formatCaption(head: Record<string, string>): string | undefined {
  const caption = head["caption"];
  if (!caption) return undefined;
  const hashtags = head["hashtags"];
  return hashtags ? `${caption}\n\n${hashtags}` : caption;
}

const PICTURES_NAMED = 5;

function isHere(ref: string): boolean {
  const upload = findUploadByRef(db(), ref);
  return upload !== undefined && existsSync(uploadFiles(upload).served);
}

function missingPictures(doc: WzdDocument): string[] {
  const slides = doc.bodyElement ? elementChildren(doc.bodyElement).filter((el) => el.type === "Slide") : [];
  return slides.flatMap((slide, i) => {
    const refs = new Set<string>();
    walk(slide, (node) => {
      const ref = node.kind === "element" && node.type === "Image" ? parseUploadRef(node.props["src"]) : null;
      if (ref) refs.add(ref);
    });
    return [...refs]
      .filter((ref) => !isHere(ref))
      .map((ref) => `Slide ${i + 1} uses a picture that isn't here: ${ref}.`);
  });
}

function missingPicturesMessage(missing: string[]): string {
  const more = missing.length - PICTURES_NAMED;
  const named = missing.slice(0, PICTURES_NAMED);
  if (more > 0) named.push(`And ${more} more.`);
  return `${named.join(" ")} Choose ${missing.length > 1 ? "them" : "it"} again, then render.`;
}

const lastTurnOfPost = new Map<number, Promise<void>>();

function inTurn(postId: number, render: () => Promise<void>): Promise<void> {
  const turn = (lastTurnOfPost.get(postId) ?? Promise.resolve()).then(render);
  const ended: Promise<void> = turn
    .catch(() => undefined)
    .then(() => {
      if (lastTurnOfPost.get(postId) === ended) lastTurnOfPost.delete(postId);
    });
  lastTurnOfPost.set(postId, ended);
  return turn;
}

function removeOlderRenders(reply: FastifyReply, postId: number): void {
  try {
    for (const { render, reason } of removeOldRenders(db(), postId)) {
      const { id: renderId, outputDir: folder } = render;
      reply.log.warn({ err: reason, renderId, folder }, "render: an older render can't be removed");
    }
  } catch (err) {
    reply.log.error({ err }, "render: the older renders weren't looked at");
  }
}

function removeFolderOfDeletedPost(reply: FastifyReply, postId: number, folder: string): void {
  try {
    if (!findPost(db(), postId)) removeRenderFolder(db(), folder);
  } catch (err) {
    reply.log.warn({ err, folder }, "render: the folder of a deleted post can't be removed");
  }
}

async function renderPost(reply: FastifyReply, id: number, port: number): Promise<void> {
  const post = findPost(db(), id);
  if (!post) {
    sseError(reply, "Post not found");
    return;
  }

  let theme;
  try {
    theme = loadTheme(post.theme);
  } catch (err) {
    reply.log.error({ err }, "render: the theme did not load");
    sseError(reply, `Theme not found: "${post.theme}"`);
    return;
  }

  let head: Record<string, string>;
  let slides;
  let doc: WzdDocument;
  try {
    doc = parseOrThrow(post.markup);
    head = doc.head;
    slides = compileDocument(doc, theme);
  } catch (err) {
    sseError(reply, `Could not compile this post: ${(err as Error).message}`);
    return;
  }

  if (slides.length === 0) {
    sseError(reply, "This post has no slides.");
    return;
  }

  let folder: string | undefined;
  try {
    const missing = missingPictures(doc);
    if (missing.length > 0) {
      sseError(reply, missingPicturesMessage(missing));
      return;
    }

    const total = slides.length;
    const fontBaseUrl = `http://localhost:${port}/assets/fonts`;
    const uploadBase = uploadsBaseUrl();
    const htmlList = slides.map((root, i) =>
      renderTemplate(resolveImageUrls(root, uploadBase), {}, theme, {
        index: i + 1,
        total,
        fontBaseUrl,
      }),
    );

    const date = head["date"] || todayLocal();
    const caption = formatCaption(head);

    const { made, render } = await whileBeingMade(async (hold) => {
      const run = await renderSlides(htmlList, {
        date,
        slidesJson: { title: post.title, theme: post.theme, head },
        caption,
        db: db(),
        onFolder: (dir) => {
          folder = dir;
          hold(dir);
        },
        onProgress: (done, doneTotal) => {
          sseWrite(reply, "progress", { done, total: doneTotal });
        },
      });
      const row = recordRender(db(), {
        postId: post.id,
        outputDir: run.dir,
        slideCount: total,
        sourceHash: sourceHash(post),
      });
      return { made: run.files, render: row };
    });

    const files = made.filter((f) => f.endsWith(".jpg")).map((f) => `/output${f.slice(outputPrefix.length)}`);

    const { id: renderId, postId, slideCount, optimized, createdAt } = render;
    sseDone(reply, { post, render: { id: renderId, postId, slideCount, optimized, createdAt }, files });
    removeOlderRenders(reply, post.id);
  } catch (err) {
    reply.log.error({ err }, "render failed");
    const timedOut = err instanceof Error && err.name === "RenderTimeoutError";
    sseError(reply, timedOut ? err.message : "The slides couldn't be made. The server's log says why.");
    if (folder) removeFolderOfDeletedPost(reply, post.id, folder);
  }
}
export const renderRoutes: FastifyPluginAsyncZod<RenderRoutesOptions> = async (fastify, { port }) => {
  fastify.post("/api/posts/:id/render", { schema: { params: renderParamsSchema } }, async (req, reply) => {
    sseHeaders(reply);
    const id = Number(req.params.id);
    await inTurn(id, () => renderPost(reply, id, port));
  });

  fastify.get("/api/posts/:id/export.zip", { schema: { params: renderParamsSchema } }, async (req, reply) => {
    const { id } = req.params;
    const post = findPost(db(), Number(id));
    if (!post) return reply.status(404).send({ error: "Post not found" });

    const render = latestRender(db(), post.id);
    if (!render) {
      return reply.status(404).send({ error: "Post has not been rendered yet" });
    }
    if (!existsSync(render.outputDir)) {
      return reply.status(404).send({ error: "Output directory no longer exists" });
    }

    const buf = await whileInUse(render.id, () => zipRun(render.outputDir));
    reply.header("Content-Type", "application/zip");
    reply.header("Content-Disposition", `attachment; filename="newspapper-post-${post.id}.zip"`);
    return reply.send(buf);
  });
};
