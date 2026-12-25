import { startReaderSchedule } from "@newspapper/core";
import type { RefreshOptions } from "@newspapper/core";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import Fastify, { type FastifyRequest, type FastifyServerOptions } from "fastify";
import cors from "@fastify/cors";
import { articlesRoutes } from "./features/articles/index.js";
import { health } from "./features/health/index.js";
import { postsRoutes, publishRoutes } from "./features/posts/index.js";
import { readerRoutes } from "./features/reader/index.js";
import { renderRoutes, rendersRoutes } from "./features/renders/index.js";
import { scrapeRoutes } from "./features/scrape/index.js";
import { settingsRoutes } from "./features/settings/index.js";
import { sourcesRoutes } from "./features/sources/index.js";
import { themesRoutes } from "./features/themes/index.js";
import { uploadsRoutes } from "./features/uploads/index.js";
import { db } from "./lib/db.js";
import { withoutQuery } from "./lib/log.js";
import { auth, createAppAccounts, wardClientFrom } from "./plugins/auth/index.js";
import { errors } from "./plugins/errors.js";
import { sse } from "./plugins/sse.js";
import { staticFiles } from "./plugins/static.js";
import type { WardClient } from "../vendor/ward/ward-auth.js";
import type { Config } from "./config.js";

type ServerOptions = Pick<
  FastifyServerOptions,
  "logger" | "trustProxy" | "connectionTimeout" | "requestTimeout" | "keepAliveTimeout"
>;

export interface BuildAppOptions {
  server?: ServerOptions;
  wardClient?: WardClient | null;
  readerRefreshMinutes?: number;
  readerRefresh?: Pick<RefreshOptions, "deps" | "now">;
}

function loggedRequest(request: FastifyRequest) {
  return {
    method: request.method,
    url: withoutQuery(request.url),
    version: request.headers["accept-version"]?.toString(),
    host: request.host,
    remoteAddress: request.ip,
    remotePort: request.socket.remotePort,
  };
}

function loggerSettings(logger: ServerOptions["logger"]): ServerOptions["logger"] {
  if (logger === undefined || logger === false) return false;
  const given = logger === true ? {} : logger;
  return { ...given, serializers: { ...given.serializers, req: loggedRequest } };
}

export async function buildApp(config: Config, options: BuildAppOptions = {}) {
  const fastify = Fastify({ ...options.server, logger: loggerSettings(options.server?.logger) });
  fastify.setValidatorCompiler(validatorCompiler);
  fastify.setSerializerCompiler(serializerCompiler);

  await fastify.register(errors);
  await fastify.register(sse);
  await fastify.register(cors, {
    origin: ["http://localhost:4321", "http://127.0.0.1:4321"],
    credentials: true,
  });

  const accounts = createAppAccounts(db());
  const wardClient =
    options.wardClient === undefined ? await wardClientFrom(config.auth.ward) : (options.wardClient ?? undefined);
  await fastify.register(auth, {
    accounts,
    wardClient,
    paths: config.auth.paths,
    publicOrigin: config.auth.publicOrigin,
    trustedProxies: config.trustedProxies,
  });

  await fastify.register(staticFiles);

  await fastify.register(health);
  await fastify.register(scrapeRoutes);
  await fastify.register(articlesRoutes);
  await fastify.register(postsRoutes);
  await fastify.register(renderRoutes, { port: config.port });
  await fastify.register(rendersRoutes);
  await fastify.register(publishRoutes);
  await fastify.register(themesRoutes);
  await fastify.register(sourcesRoutes);
  await fastify.register(settingsRoutes);
  await fastify.register(uploadsRoutes);
  await fastify.register(readerRoutes, { refresh: options.readerRefresh });

  const schedule = startReaderSchedule(() => db(), {
    intervalMinutes: options.readerRefreshMinutes ?? 0,
    refresh: options.readerRefresh,
    onResult: ({ newCount, errors, purged }) =>
      fastify.log.info({ newCount, failedSources: errors.length, purged }, "reader refresh"),
  });
  fastify.addHook("onClose", async () => {
    await schedule.stop();
  });

  return fastify;
}
