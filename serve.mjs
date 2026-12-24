/** Serves the site at http://localhost:8080, and builds it again for each page you open. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const root = import.meta.dirname;
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".xml": "application/xml" };
const build = () => spawnSync(process.execPath, ["build.mjs"], { cwd: root, stdio: "inherit" }).status === 0;
const read = path => {
  try {
    return readFileSync(join(root, "dist", path));
  } catch {
    return undefined;
  }
};

createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const isPage = pathname.endsWith("/");
  if (isPage && !build()) return response.writeHead(500).end("The build failed. The terminal says why.");
  const path = isPage ? `${pathname}index.html` : pathname;
  const file = read(path);
  const type = file ? (types[extname(path)] ?? "text/plain") : "text/html";
  response.writeHead(file ? 200 : 404, { "Content-Type": `${type}; charset=utf-8` });
  response.end(file ?? read("404.html"));
}).listen(Number(process.env.PORT ?? 8080), "localhost", function () {
  console.log(`http://localhost:${this.address().port}`);
});
