import { createReadStream, statSync } from "node:fs";
import type { FastifyPluginAsyncZod } from "@fastify/type-provider-zod";
import type { FastifyReply } from "fastify";
import multipart from "@fastify/multipart";
import {
  MAX_UPLOAD_BYTES,
  UploadRejected,
  deleteUpload,
  findUpload,
  findUploadByRef,
  listUploads,
  saveUpload,
  uploadFiles,
  uploadOriginalPath,
  uploadPublicPath,
  uploadRef,
} from "@newspapper/core";
import type { Upload } from "@newspapper/core";
import { db } from "../../lib/db.js";
import { errorSchema } from "../../lib/schemas.js";
import {
  deletedSchema,
  refParamsSchema,
  storedUploadSchema,
  uploadErrorSchema,
  uploadListSchema,
  uploadParamsSchema,
  uploadQuerySchema,
  uploadSchema,
} from "./schemas.js";

const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";

interface UploadResponse {
  id: number;
  ref: string;
  filename: string;
  mime: string;
  width: number | null;
  height: number | null;
  bytes: number;
  createdAt: string;
  src: string;
  url: string;
  originalUrl: string;
}

function toUploadResponse(upload: Upload): UploadResponse {
  const ref = uploadRef(upload);
  return {
    id: upload.id,
    ref,
    filename: upload.filename,
    mime: upload.mime,
    width: upload.width,
    height: upload.height,
    bytes: upload.bytes,
    createdAt: upload.createdAt,
    src: ref,
    url: uploadPublicPath(ref),
    originalUrl: uploadOriginalPath(ref),
  };
}

function rejectionStatus(status: number): 400 | 413 | 415 {
  return status === 413 || status === 415 ? status : 400;
}

function isFileTooLarge(err: unknown): boolean {
  return (err as { code?: string })?.code === "FST_REQ_FILE_TOO_LARGE";
}

function sendFile(reply: FastifyReply, path: string, mime: string) {
  let size: number;
  try {
    size = statSync(path).size;
  } catch {
    return reply.status(404).send({ error: "Upload file is missing from the store." });
  }
  return reply
    .header("Content-Length", String(size))
    .header("Cache-Control", IMMUTABLE_CACHE)
    .header("X-Content-Type-Options", "nosniff")
    .type(mime)
    .send(createReadStream(path));
}

export const uploadsRoutes: FastifyPluginAsyncZod = async (fastify) => {
  await fastify.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 8, parts: 12, headerPairs: 200 },
  });

  const postSchema = {
    response: { 201: storedUploadSchema, 400: uploadErrorSchema, 413: uploadErrorSchema, 415: uploadErrorSchema },
  };
  fastify.post("/api/uploads", { schema: postSchema }, async (req, reply) => {
    if (!req.isMultipart()) {
      return reply.status(415).send({ error: "Expected multipart/form-data with a single file part." });
    }

    let data: Buffer;
    let filename: string;
    try {
      const part = await req.file();
      if (!part) return reply.status(400).send({ error: "No file part was provided." });
      filename = part.filename ?? "upload";
      data = await part.toBuffer();
    } catch (err) {
      if (isFileTooLarge(err)) {
        return reply.status(413).send({
          error: `That file is larger than the ${MAX_UPLOAD_BYTES} byte (10 MB) limit.`,
          code: "file_too_large",
        });
      }
      throw err;
    }

    try {
      const stored = await saveUpload(db(), { filename, data });
      return reply.status(201).send({ ...toUploadResponse(stored.upload), original: stored.original });
    } catch (err) {
      if (err instanceof UploadRejected) {
        return reply.status(rejectionStatus(err.statusCode)).send({ error: err.message, code: err.code });
      }
      throw err;
    }
  });

  fastify.get(
    "/api/uploads",
    { schema: { querystring: uploadQuerySchema, response: { 200: uploadListSchema } } },
    async (req, reply) => {
      const { limit, offset } = req.query;
      return reply.send(listUploads(db(), { limit, offset }).map(toUploadResponse));
    },
  );

  fastify.get(
    "/api/uploads/:id",
    { schema: { params: uploadParamsSchema, response: { 200: uploadSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const upload = findUpload(db(), id);
      if (!upload) return reply.status(404).send({ error: `Upload ${id} not found` });
      return reply.send(toUploadResponse(upload));
    },
  );

  fastify.delete(
    "/api/uploads/:id",
    { schema: { params: uploadParamsSchema, response: { 200: deletedSchema, 404: errorSchema } } },
    async (req, reply) => {
      const { id } = req.params;
      const removed = deleteUpload(db(), id);
      if (!removed) return reply.status(404).send({ error: `Upload ${id} not found` });
      return reply.send({ id, deleted: true });
    },
  );

  fastify.get("/uploads/:ref", { schema: { params: refParamsSchema } }, async (req, reply) => {
    const { ref } = req.params;
    const upload = ref ? findUploadByRef(db(), ref) : undefined;
    if (!upload) return reply.status(404).send({ error: "Upload not found" });
    return sendFile(reply, uploadFiles(upload).served, upload.mime);
  });

  fastify.get("/uploads/:ref/original", { schema: { params: refParamsSchema } }, async (req, reply) => {
    const { ref } = req.params;
    const upload = ref ? findUploadByRef(db(), ref) : undefined;
    if (!upload) return reply.status(404).send({ error: "Upload not found" });
    return sendFile(reply, uploadFiles(upload).original, upload.mime);
  });
};
