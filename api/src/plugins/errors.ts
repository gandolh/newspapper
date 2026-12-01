import { hasZodFastifySchemaValidationErrors, ResponseSerializationError } from "@fastify/type-provider-zod";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";

const errorHandling: FastifyPluginAsync = async (fastify) => {
  fastify.setErrorHandler((err: Error & { statusCode?: number }, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(err)) {
      const [first] = err.validation;
      void reply.status(400).send({ error: first?.message ?? "The request is not valid." });
      return;
    }
    const status = err.statusCode ?? 500;
    if (err instanceof ResponseSerializationError) {
      request.log.error(
        { err, issues: err.cause.issues },
        `${err.method} ${err.url}: the reply doesn't match its schema`,
      );
    } else {
      request.log.error(err);
    }
    void reply.status(status).send({ error: status >= 500 ? "Internal Server Error" : err.message });
  });
};

export const errors = fp(errorHandling, { name: "errors" });
