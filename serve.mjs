/** Builds the site and serves it at http://localhost:8080, again after each change. */
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { watch } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const root = import.meta.dirname;
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".xml": "application/xml" };
const rebuild = () => spawnSync(process.execPath, ["build.mjs"], { cwd: root, stdio: "inherit" });

rebuild();
let timer;
watch(root, { recursive: true }, (_, file) => {
  if (/^(dist|node_modules|\.git)\b/.test(file ?? "")) return;
  clearTimeout(timer);
  timer = setTimeout(rebuild, 100);
});

const read = path => readFile(join(root, "dist", path)).catch(() => undefined);
createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const path = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
  const file = await read(path);
  const type = file ? (types[extname(path)] ?? "text/plain") : "text/html";
  response.writeHead(file ? 200 : 404, { "Content-Type": `${type}; charset=utf-8` });
  response.end(file ?? (await read("404.html")) ?? "The build failed. The terminal says why.");
}).listen(Number(process.env.PORT ?? 8080), "localhost", function () {
  console.log(`http://localhost:${this.address().port}`);
});
