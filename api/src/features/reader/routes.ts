import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import {
  listFeedItems,
  getFeedItem,
  setFeedItemRead,
  markFeedItemsRead,
  getReaderCounts,
  saveFeedItemToLibrary,
  refreshSources,
  getSource,
  InvalidCursorError,
} from "@newspapper/core";
import type { RefreshOptions } from "@newspapper/core";
import { sseHeaders, sseWrite, sseDone, sseError } from "../../plugins/sse.js";
import { db } from "../../lib/db.js";
import { errorSchema, positiveIdParams } from "../../lib/schemas.js";
import { articleSchema } from "../articles/index.js";
import {
  feedItemPageSchema,
  feedItemSchema,
  itemQuerySchema,
  markedSchema,
  markReadSchema,
  readerCountsSchema,
  readPatchSchema,
  readStateSchema,
  refreshSchema,
  saveItemSchema,
} from "./schemas.js";

export interface ReaderRoutesOptions {
  refresh?: Pick<RefreshOptions, "deps" | "now"> | undefined;
}

export const readerRoutes: FastifyPluginAsyncZod<ReaderRoutesOptions> = async (fastify, opts) => {
  fastify.get(
    "/api/reader/items",
    { schema: { querystring: itemQuerySchema, response: { 200: feedItemPageSchema, 400: errorSchema } } },
    async (req, reply) => {
      const { scope, sourceId, category, q, cursor, limit } = req.query;
      try {
        const page = listFeedItems(db(), {
          scope: scope || undefined,
          sourceId: sourceId || undefined,
          category,
          q: q || undefined,
          cursor: cursor || null,
          limit,
        });
        return reply.send(page);
      } catch (err) {
        if (err instanceof InvalidCursorError) {
          return reply.status(400).send({ error: err.message });
        }
        throw err;
      }
    },
  );

  fastify.get(
    "/api/reader/items/:id",
    { schema: { params: positiveIdParams, response: { 200: feedItemSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const item = getFeedItem(db(), id);
      if (!item) return reply.status(404).send({ error: `Item ${id} not found` });
      return reply.send(item);
    },
  );

  fastify.patch(
    "/api/reader/items/:id",
    {
      schema: {
        params: positiveIdParams,
        body: readPatchSchema,
        response: { 200: readStateSchema, 404: errorSchema },
      },
    },
    async (req, reply) => {
      const { id } = req.params;
      const { read } = req.body;
      if (!setFeedItemRead(db(), id, read)) {
        return reply.status(404).send({ error: `Item ${id} not found` });
      }
      return reply.send({ id, read });
    },
  );

  fastify.post(
    "/api/reader/mark-read",
    { schema: { body: markReadSchema, response: { 200: markedSchema } } },
    async (req, reply) => {
      const { upToId, sourceId, category } = req.body;
      const marked = markFeedItemsRead(db(), { upToId, sourceId, category });
      return reply.send({ marked });
    },
  );

  fastify.get("/api/reader/counts", { schema: { response: { 200: readerCountsSchema } } }, async (_req, reply) => {
    return reply.send(getReaderCounts(db()));
  });

  fastify.post(
    "/api/reader/items/:id/save",
    {
      schema: {
        params: positiveIdParams,
        body: saveItemSchema,
        response: { 201: articleSchema, 404: errorSchema },
      },
    },
    async (req, reply) => {
      const { id } = req.params;
      const article = saveFeedItemToLibrary(db(), id, { note: req.body?.note });
      if (!article) return reply.status(404).send({ error: `Item ${id} not found` });
      return reply.status(201).send(article);
    },
  );

  fastify.post("/api/reader/refresh", { schema: { body: refreshSchema } }, async (req, reply) => {
    sseHeaders(reply);

    const sourceId = req.body?.sourceId;
    if (sourceId && !getSource(sourceId, db())) {
      sseError(reply, `Source "${sourceId}" not found`);
      return;
    }

    try {
      const result = await refreshSources(db(), {
        ...opts.refresh,
        sourceId: sourceId || undefined,
        onProgress: (e) => sseWrite(reply, "progress", e),
      });
      sseDone(reply, { newCount: result.newCount, errors: result.errors });
    } catch (err) {
      req.log.error(err);
      sseError(reply, "Refresh failed");
    }
  });
};
