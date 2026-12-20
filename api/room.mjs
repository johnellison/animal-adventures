import { get, put, del, list, BlobPreconditionFailedError } from "@vercel/blob";
import { RoomError, update, lifetime } from "../server/rooms.mjs";

async function conditional(change) {
  try {
    await change();
    return true;
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) return false;
    throw error;
  }
}
const store = {
  async read(path) {
    // Large scorecards can be compressed in transit. Read the original
    // representation so its ETag can be used for conditional writes.
    const data = await get(path, {
      access: "private",
      useCache: false,
      headers: { "Accept-Encoding": "identity" },
    });
    if (!data || data.statusCode !== 200) return null;
    return {
      room: await new Response(data.stream).json(),
      etag: data.blob.etag,
    };
  },
  save(path, value, etag) {
    return conditional(() =>
      put(path, JSON.stringify(value), {
        access: "private",
        addRandomSuffix: false,
        contentType: "application/json",
        ...(etag
          ? { ifMatch: etag, allowOverwrite: true }
          : { allowOverwrite: false }),
      }),
    );
  },
  remove(path, etag) {
    return conditional(() => del(path, { ifMatch: etag }));
  },
};
async function cleanup() {
  let cursor;
  do {
    const result = await list({ prefix: "races/", cursor, limit: 500 });
    const old = result.blobs.filter(
      (b) => Date.now() - b.uploadedAt.getTime() > lifetime,
    );
    if (old.length) await del(old.map((b) => b.url));
    cursor = result.cursor;
  } while (cursor);
}
export default async function handler(req, res) {
  const received = Date.now();
  res.setHeader("Cache-Control", "private, no-store");
  function reply(status, value) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ...value, received, now: Date.now() }));
  }
  try {
    if (
      req.method === "GET" &&
      process.env.CRON_SECRET &&
      req.headers.authorization === "Bearer " + process.env.CRON_SECRET
    ) {
      await cleanup();
      return reply(200, { ok: true });
    }
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      !req.headers.origin ||
      new URL(req.headers.origin).host !== req.headers.host
    )
      return reply(403, { error: "Open Wild Atlas to play." });
    let raw = "";
    for await (const part of req) {
      raw += part;
      if (raw.length > 512) return reply(413, { error: "Invalid request." });
    }
    const payload = JSON.parse(raw);
    if (!payload || typeof payload !== "object")
      return reply(400, { error: "Invalid race." });
    return reply(200, await update(store, payload, received));
  } catch (error) {
    if (error instanceof RoomError) return reply(400, { error: error.message });
    if (error instanceof SyntaxError)
      return reply(400, { error: "Invalid race." });
    return reply(503, { error: "Race service unavailable. Please retry." });
  }
}
