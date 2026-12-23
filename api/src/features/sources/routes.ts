import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { listSources, addSource, updateSource, removeSource, pingSource } from "@newspapper/core";
import { db } from "../../lib/db.js";
import { errorSchema } from "../../lib/schemas.js";
import { pingSchema, sourceInputSchema, sourceListSchema, sourceParamsSchema, sourcePatchSchema } from "./schemas.js";

const TAKEN = /already (exists|in your list)/;

export const sourcesRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get("/api/sources", { schema: { response: { 200: sourceListSchema } } }, async (_req, reply) => {
    return reply.send(listSources(db()));
  });

  fastify.post(
    "/api/sources",
    { schema: { body: sourceInputSchema, response: { 201: sourceListSchema, 409: errorSchema } } },
    async (req, reply) => {
      const body = req.body;
      try {
        const all = addSource(
          {
            id: body.id,
            name: body.name,
            rss: body.rss,
            enabled: body.enabled ?? true,
            category: body.category ?? null,
          },
          db(),
        );
        return reply.status(201).send(all);
      } catch (err) {
        if (TAKEN.test((err as Error).message)) {
          return reply.status(409).send({ error: (err as Error).message });
        }
        throw err;
      }
    },
  );

  fastify.put(
    "/api/sources/:id",
    {
      schema: {
        params: sourceParamsSchema,
        body: sourcePatchSchema,
        response: { 200: sourceListSchema, 404: errorSchema, 409: errorSchema },
      },
    },
    async (req, reply) => {
      const { id } = req.params;
      try {
        const all = updateSource(id, req.body ?? {}, db());
        return reply.send(all);
      } catch (err) {
        if (TAKEN.test((err as Error).message)) {
          return reply.status(409).send({ error: (err as Error).message });
        }
        if ((err as Error).message.includes("not found")) {
          return reply.status(404).send({ error: (err as Error).message });
        }
        throw err;
      }
    },
  );

  fastify.delete(
    "/api/sources/:id",
    { schema: { params: sourceParamsSchema, response: { 200: sourceListSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      try {
        const all = removeSource(id, db());
        return reply.send(all);
      } catch (err) {
        if ((err as Error).message.includes("not found")) {
          return reply.status(404).send({ error: (err as Error).message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    "/api/sources/:id/ping",
    { schema: { params: sourceParamsSchema, response: { 200: pingSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const all = listSources(db());
      const src = all.find((s) => s.id === id);
      if (!src) return reply.status(404).send({ error: `Source "${id}" not found` });
      const result = await pingSource(src);
      return reply.send(result);
    },
  );
};
