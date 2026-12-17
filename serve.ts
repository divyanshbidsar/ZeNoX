// Serves the built Zephyrus Writer website on http://localhost:8080
// Run with: bun serve.ts   (Bun is already installed on the laptop)
// No install step, no internet needed — everything is in this folder.
import { file } from "bun";
import { join } from "node:path";

const ROOT = import.meta.dir;
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".txt": "text/plain; charset=utf-8",
};

Bun.serve({
  port: Number(process.env.PORT ?? 8080),
  hostname: "localhost",
  async fetch(req) {
    const url = new URL(req.url);
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    const f = file(join(ROOT, path));
    if (await f.exists()) {
      const ext = path.slice(path.lastIndexOf("."));
      const headers = new Headers({
        "content-type": MIME[ext] ?? "application/octet-stream",
        "content-length": String(f.size),
        "accept-ranges": "bytes",
        "cache-control": "no-store",
      });
      const range = req.headers.get("range");
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || (!match[1] && !match[2])) {
          return new Response(null, {
            status: 416,
            headers: { "content-range": `bytes */${f.size}` },
          });
        }
        const suffix = !match[1];
        const start = suffix
          ? Math.max(0, f.size - Number(match[2]))
          : Number(match[1]);
        const end = suffix
          ? f.size - 1
          : Math.min(f.size - 1, match[2] ? Number(match[2]) : f.size - 1);
        if (start >= f.size || end < start) {
          return new Response(null, {
            status: 416,
            headers: { "content-range": `bytes */${f.size}` },
          });
        }
        headers.set("content-range", `bytes ${start}-${end}/${f.size}`);
        headers.set("content-length", String(end - start + 1));
        return new Response(req.method === "HEAD" ? null : f.slice(start, end + 1), {
          status: 206,
          headers,
        });
      }
      return new Response(req.method === "HEAD" ? null : f, { headers });
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Zephyrus Writer website is running at http://localhost:${process.env.PORT ?? 8080}`);
console.log("Press Ctrl+C in this window to stop it.");
