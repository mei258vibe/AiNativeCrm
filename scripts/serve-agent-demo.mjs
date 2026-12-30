import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";

const root = fileURLToPath(new URL("../examples/chat-first-demo/dist/", import.meta.url));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
};
// Use an ephemeral loopback port when the default port is already taken.
const requested = process.argv[2] ?? "3008";
if (!/^\d{1,5}$/.test(requested) || Number(requested) > 65535 || process.argv.length > 3) {
  console.error("Usage: node scripts/serve-agent-demo.mjs [0-65535]");
  process.exit(1);
}
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(resolve(root) + sep)) {
      res.writeHead(403).end();
      return;
    }
    const body = await readFile(file);
    res
      .writeHead(200, {
        "content-type": (types[extname(file)] ?? "application/octet-stream") + "; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      })
      .end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

function listen(port) {
  server.once("error", (error) => {
    if (error.code === "EADDRINUSE" && process.argv[2] === undefined && port !== 0) {
      console.warn("默认端口 3008 已占用，正在选择空闲端口。");
      listen(0);
      return;
    }
    console.error("无法启动演示服务", error.message);
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1");
}
server.once("listening", () => {
  console.info("Agent demo: http://127.0.0.1:" + server.address().port + "/#/app/ai/workbench");
});
listen(Number(requested));
