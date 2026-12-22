import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import { OutputDirMissingError, publishPost, StaleRenderError } from "@newspapper/core/publish";
import { db } from "../../lib/db.js";
import { errorSchema } from "../../lib/schemas.js";
import { postParamsSchema, publishResultSchema } from "./schemas.js";

export const publishRoutes: FastifyPluginAsyncZod = async (fastify) => {
  const schema = {
    params: postParamsSchema,
    response: { 200: publishResultSchema, 404: errorSchema, 409: errorSchema },
  };
  fastify.post("/api/posts/:id/publish", { schema }, async (req, reply) => {
    const { id } = req.params;
    try {
      const result = await publishPost(db(), Number(id));
      return reply.send(result);
    } catch (err) {
      if (err instanceof OutputDirMissingError) {
        return reply.status(404).send({ error: err.message });
      }
      if (err instanceof StaleRenderError) {
        return reply.status(409).send({ error: err.message });
      }
      // global handler, which keeps its message out of the response.
      const message = (err as Error).message;
      if (/^Post \d+ not found$/.test(message)) return reply.status(404).send({ error: message });
      if (/^Post \d+ has not been rendered yet$/.test(message)) {
        return reply.status(409).send({ error: message });
      }
      throw err;
    }
  });
};
