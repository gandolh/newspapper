import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import {
  createPost,
  findPost,
  listKeywords,
  listRenders,
  listThemes,
  parse,
  PostChangedError,
  queryPostSummaries,
  removeDeletedRenders,
  removePost,
  setPostStatus,
  updatePost,
  type Post,
  type PostInput,
} from "@newspapper/core";
import { db } from "../../lib/db.js";
import { errorSchema } from "../../lib/schemas.js";
import {
  deletedSchema,
  keywordNamesSchema,
  postChangedSchema,
  postCreateSchema,
  postInputSchema,
  postParamsSchema,
  postQuerySchema,
  postSchema,
  postSummaryListSchema,
  statusInputSchema,
} from "./schemas.js";

function deriveInput(markup: string, theme?: string): PostInput {
  const { head } = parse(markup).doc;
  const keywords = (head["keywords"] ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return {
    title: head["title"]?.trim() || "Untitled post",
    description: head["description"] ?? "",
    markup,
    theme,
    keywords,
  };
}

function themeOf(theme: string | null | undefined): string | undefined {
  const trimmed = theme?.trim();
  return trimmed === "" ? undefined : trimmed;
}

function changedPost(error: unknown): { error: string; post: Post } {
  if (error instanceof PostChangedError) return { error: error.message, post: error.post };
  throw error;
}

function unknownTheme(theme: string | undefined): boolean {
  return theme !== undefined && !listThemes().includes(theme);
}

export const postsRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    "/api/posts",
    { schema: { querystring: postQuerySchema, response: { 200: postSummaryListSchema } } },
    async (req, reply) => {
      const query = req.query;
      const status = query.status === "draft" || query.status === "published" ? query.status : undefined;
      return reply.send(
        queryPostSummaries(db(), {
          status,
          keyword: query.keyword,
          search: query.search,
          limit: query.limit,
          offset: query.offset,
        }),
      );
    },
  );

  fastify.get("/api/keywords", { schema: { response: { 200: keywordNamesSchema } } }, async (_req, reply) => {
    const used = listKeywords(db()).filter((k) => k.postCount > 0);
    return reply.send(used.map((k) => k.name).sort((a, b) => a.localeCompare(b)));
  });

  fastify.post(
    "/api/posts",
    { schema: { body: postCreateSchema, response: { 201: postSchema, 400: errorSchema, 409: postChangedSchema } } },
    async (req, reply) => {
      const theme = themeOf(req.body.theme);
      if (unknownTheme(theme)) {
        return reply.status(400).send({ error: `Unknown theme: "${theme}"` });
      }
      const { markup, key, basedOn } = req.body;
      let post: Post;
      try {
        post = createPost(db(), deriveInput(markup, theme), key, basedOn);
      } catch (error) {
        return reply.status(409).send(changedPost(error));
      }
      return reply.status(201).send(post);
    },
  );

  fastify.get(
    "/api/posts/:id",
    { schema: { params: postParamsSchema, response: { 200: postSchema, 404: errorSchema } } },
    async (req, reply) => {
      const id = Number(req.params.id);
      const post = Number.isInteger(id) ? findPost(db(), id) : undefined;
      if (!post) return reply.status(404).send({ error: "Post not found" });
      return reply.send(post);
    },
  );

  fastify.put(
    "/api/posts/:id",
    {
      schema: {
        params: postParamsSchema,
        body: postInputSchema,
        response: { 200: postSchema, 400: errorSchema, 404: errorSchema, 409: postChangedSchema },
      },
    },
    async (req, reply) => {
      const id = Number(req.params.id);
      const theme = themeOf(req.body.theme);
      if (unknownTheme(theme)) {
        return reply.status(400).send({ error: `Unknown theme: "${theme}"` });
      }
      const existing = Number.isInteger(id) ? findPost(db(), id) : undefined;
      if (!existing) return reply.status(404).send({ error: "Post not found" });

      const { markup, basedOn } = req.body;
      let updated: Post | undefined;
      try {
        updated = updatePost(db(), id, deriveInput(markup, theme ?? existing.theme), basedOn);
      } catch (error) {
        return reply.status(409).send(changedPost(error));
      }
      if (!updated) return reply.status(404).send({ error: "Post not found" });
      return reply.send(updated);
    },
  );

  fastify.put(
    "/api/posts/:id/status",
    {
      schema: {
        params: postParamsSchema,
        body: statusInputSchema,
        response: { 200: postSchema, 400: errorSchema, 404: errorSchema },
      },
    },
    async (req, reply) => {
      const id = Number(req.params.id);
      const updated = Number.isInteger(id) ? setPostStatus(db(), id, req.body.status) : undefined;
      if (!updated) return reply.status(404).send({ error: "Post not found" });
      return reply.send(updated);
    },
  );

  fastify.delete(
    "/api/posts/:id",
    { schema: { params: postParamsSchema, response: { 200: deletedSchema, 404: errorSchema } } },
    async (req, reply) => {
      const id = Number(req.params.id);
      const renders = Number.isInteger(id) ? listRenders(db(), id) : [];
      const deleted = Number.isInteger(id) ? removePost(db(), id) : undefined;
      if (!deleted) return reply.status(404).send({ error: "Post not found" });
      if (deleted.status === "draft") {
        removeDeletedRenders(db(), renders, ({ render, reason }) => {
          const { id: renderId, outputDir: folder } = render;
          reply.log.warn({ err: reason, renderId, folder }, "delete: a render of the deleted post can't be removed");
        });
      }
      return reply.send({ id, deleted: true });
    },
  );
};
