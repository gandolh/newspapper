import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { findArticle, listArticleSummaries, removeArticle, saveArticle, updateArticleNote } from "@newspapper/core";
import { db } from "../../lib/db.js";
import { errorSchema, positiveIdParams } from "../../lib/schemas.js";
import {
  articleInputSchema,
  articleParamsSchema,
  articleQuerySchema,
  articleSchema,
  articleSummaryListSchema,
  notePatchSchema,
  okSchema,
} from "./schemas.js";

export const articlesRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    "/api/articles",
    { schema: { querystring: articleQuerySchema, response: { 200: articleSummaryListSchema } } },
    async (req, reply) => {
      const query = req.query;
      const articles = listArticleSummaries(db(), {
        sourceId: query.sourceId || undefined,
        search: query.search || undefined,
        limit: query.limit,
        offset: query.offset,
      });
      return reply.send(articles);
    },
  );

  fastify.post(
    "/api/articles",
    { schema: { body: articleInputSchema, response: { 201: articleSchema } } },
    async (req, reply) => {
      const body = req.body;
      const sourceName = body.sourceName ?? (body.sourceId ? "" : "Manual");
      const article = saveArticle(db(), { ...body, sourceName });
      return reply.status(201).send(article);
    },
  );

  fastify.get(
    "/api/articles/:id",
    { schema: { params: positiveIdParams, response: { 200: articleSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const article = findArticle(db(), id);
      if (!article) return reply.status(404).send({ error: `Article ${id} not found` });
      return reply.send(article);
    },
  );

  fastify.patch(
    "/api/articles/:id",
    {
      schema: {
        params: positiveIdParams,
        body: notePatchSchema,
        response: { 200: articleSchema, 404: errorSchema },
      },
    },
    async (req, reply) => {
      const { id } = req.params;
      const article = updateArticleNote(db(), id, req.body.note);
      if (!article) return reply.status(404).send({ error: `Article ${id} not found` });
      return reply.send(article);
    },
  );

  fastify.delete(
    "/api/articles/:id",
    { schema: { params: articleParamsSchema, response: { 200: okSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const removed = removeArticle(db(), Number(id));
      if (!removed) return reply.status(404).send({ error: `Article ${id} not found` });
      return reply.send({ ok: true });
    },
  );
};
