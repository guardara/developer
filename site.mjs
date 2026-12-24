/**
 * The page shell, code blocks and Markdown of Guardara's developer sites.
 *
 * guardara/api and guardara/developer hold the same copy of this file and of theme/. Change both.
 */
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import go from "highlight.js/lib/languages/go";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import python from "highlight.js/lib/languages/python";
import yaml from "highlight.js/lib/languages/yaml";
import { Marked } from "marked";

for (const [name, grammar] of Object.entries({ bash, go, javascript, json, python, yaml })) {
  hljs.registerLanguage(name, grammar);
}

/** The sites link to each other. Set these to look at both on your own machine. */
export const DEVELOPER = process.env.DEVELOPER_URL ?? "https://developer.guardara.ai";
export const API = process.env.API_URL ?? "https://api.guardara.ai";
const APP = "https://www.guardara.ai";
const GITHUB = "https://github.com/guardara";

const TOP = [
  ["Docs", `${DEVELOPER}/quickstart/`],
  ["Guides", `${DEVELOPER}/guides/`],
  ["SDKs", `${DEVELOPER}/sdks/`],
  ["API reference", `${API}/`],
];

const FOOTER = [
  ["Build", [
    ["Quickstart", `${DEVELOPER}/quickstart/`],
    ["API reference", `${API}/`],
    ["SDKs", `${DEVELOPER}/sdks/`],
    ["MCP server", `${DEVELOPER}/mcp/`],
    ["Scanning in CI", `${DEVELOPER}/ci/`],
  ]],
  ["Help", [
    ["Product documentation", `${APP}/public`],
    ["Install Guardara Sensor", `${APP}/public/guardara-node`],
    ["GitHub", GITHUB],
    ["info@guardara.ai", "mailto:info@guardara.ai"],
  ]],
  ["Guardara AI", [
    ["Home", APP],
    ["Security", `${APP}/public/security`],
    ["Privacy", `${APP}/privacy`],
    ["Terms", `${APP}/terms`],
  ]],
];

const LANGUAGES = { curl: ["cURL", "bash"], python: ["Python", "python"], javascript: ["JavaScript", "javascript"], go: ["Go", "go"] };
const TITLES = { sh: "Terminal", bash: "Terminal", python: "Python", js: "JavaScript", javascript: "JavaScript", go: "Go", json: "JSON", yaml: "YAML", text: "" };

export const escape = text =>
  String(text).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const slug = text =>
  text.toLowerCase().replace(/&[a-z]+;|<[^>]+>/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

const pre = (source, language) =>
  `<pre tabindex="0"><code>${hljs.getLanguage(language) ? hljs.highlight(source, { language }).value : escape(source)}</code></pre>`;

const COPY = `<button class="copy" type="button">Copy</button>`;

/** A block of code with its title and a button to copy it. One line on its own needs no title. */
export function code(source, language, title) {
  const text = source.trimEnd();
  return title === undefined && !text.includes("\n")
    ? `<div class="code line">${pre(text, language)}${COPY}</div>`
    : `<div class="code"><div class="code-bar"><span>${escape(title ?? TITLES[language] ?? "")}</span>${COPY}</div>${pre(text, language)}</div>`;
}

let groups = 0;
/**
 * The same thing in each language. The reader's choice holds for every page. cURL may be left out,
 * for a step it doesn't need: who reads cURL then sees Python. `grammars` is for code in another
 * language than its tab's, such as the command that installs an SDK.
 */
export function languages(sources, grammars = {}) {
  const missing = Object.keys(LANGUAGES).filter(key => key !== "curl" && !sources[key]);
  if (missing.length) throw new Error(`a sample has no ${missing.join(", ")} version`);
  const id = `code-${++groups}`;
  const entries = Object.entries(LANGUAGES).filter(([key]) => sources[key]);
  const shownFor = key => (key === "python" && !sources.curl ? "python curl" : key);
  const tabs = entries.map(([key, [name]]) =>
    `<button type="button" role="tab" id="${id}-${key}" data-language="${shownFor(key)}" aria-controls="${id}-${key}-code">${name}</button>`);
  const panels = entries.map(([key, [, grammar]]) =>
    `<div class="panel" role="tabpanel" id="${id}-${key}-code" data-language="${shownFor(key)}" aria-labelledby="${id}-${key}">${pre(sources[key], grammars[key] ?? grammar)}</div>`);
  return `<div class="code"><div class="code-bar"><div class="tabs" role="tablist" aria-label="Language">${tabs.join("")}</div>${COPY}</div>${panels.join("")}</div>`;
}

export const heading = (depth, html, id = slug(html)) =>
  `<h${depth} id="${id}">${html}<a class="anchor" href="#${id}" aria-label="Link to this section">#</a></h${depth}>`;

const marked = new Marked({
  renderer: {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      return depth === 1 ? `<h1>${html}</h1>` : heading(depth, html);
    },
    code: ({ text, lang = "text" }) => {
      const [language, ...title] = lang.split(" ");
      return code(text, language, title.join(" ") || undefined);
    },
    // > [!NOTE] and > [!WARNING], as on GitHub.
    blockquote({ tokens }) {
      const html = this.parser.parse(tokens);
      const [, kind] = /^<p>\[!(NOTE|WARNING)\]\s*/.exec(html) ?? [];
      return kind
        ? `<div class="note ${kind.toLowerCase()}" role="note">${html.replace(/^<p>\[!\w+\]\s*/, "<p>")}</div>`
        : `<blockquote>${html}</blockquote>`;
    },
    table(token) {
      const row = (cells, tag) => `<tr>${cells.map(c => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join("")}</tr>`;
      return `<div class="table" tabindex="0"><table><thead>${row(token.header, "th")}</thead><tbody>${token.rows.map(r => row(r, "td")).join("")}</tbody></table></div>`;
    },
  },
});

export const inline = text => marked.parseInline(text);

/**
 * Renders a page's Markdown. Code blocks in a row marked `tab` become one block with a tab for each
 * language: ```sh tab, ```python tab, ```js tab, ```go tab. A third word says what the code is
 * written in when that is something else: ```python tab bash.
 */
export function markdown(text) {
  const tokens = [];
  let group = {};
  let grammars = {};
  const flush = () => {
    if (Object.keys(group).length) tokens.push({ type: "html", block: true, raw: "", text: languages(group, grammars) });
    group = {};
    grammars = {};
  };
  for (const token of marked.lexer(text)) {
    const [language, mark, grammar] = token.type === "code" ? (token.lang ?? "").split(" ") : [];
    if (mark === "tab") {
      const key = { sh: "curl", js: "javascript" }[language] ?? language;
      group[key] = token.text;
      grammars[key] = grammar;
    } else if (token.type !== "space" || !Object.keys(group).length) {
      flush();
      tokens.push(token);
    }
  }
  flush();
  return marked.parser(tokens);
}

/** The sections of a page, for its table of contents. */
const sections = html =>
  [...html.matchAll(/<h2 id="([^"]+)">(.*?)<a class="anchor"/g)].map(([, id, title]) => [title.replace(/<[^>]+>/g, ""), `#${id}`]);

const icon = path => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${path}</svg>`;
const THEME = icon(`<path d="M12 3a9 9 0 1 0 0 18Z" fill="currentColor"/><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.75"/>`);
const MENU = icon(`<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>`);

/**
 * One page. `site` has a url, a name, a repo and a nav of [title, [[title, path], …]] groups, and
 * may list a page's sections for the sidebar (sub). `page` has a path, title, description and body,
 * and may have a layout, which is a class in site.css, and the source file to edit it in.
 */
function render(site, page) {
  const up = "../".repeat(page.path.split("/").length - 2);
  // Links work wherever the site is served from: its own domain, github.io or a local folder. Only
  // the 404 page, which stands in for any address, has to know where that is.
  const local = path => (page.path === "/404.html" ? (process.env.BASE_PATH ?? "") + path : up + path.slice(1) || "./");
  const link = ([title, href], attributes = "") => {
    const own = href.startsWith(`${site.url}/`) ? href.slice(site.url.length) : href;
    const here = own === page.path ? ` aria-current="page"` : "";
    return `<a href="${own}"${here}${attributes}>${title}</a>`;
  };
  const list = links => `<ul>${links.map(l => `<li>${link(l)}</li>`).join("")}</ul>`;
  // The part of the sites this page is in: the link in the top bar that shares its sidebar group.
  const group = site.nav.find(([, links]) => links.some(([, path]) => path === page.path))?.[1] ?? [];
  const isIn = href => href === `${site.url}/` || group.some(([, path]) => href === site.url + path);
  const order = site.nav.flatMap(([, links]) => links);
  const at = order.findIndex(([, path]) => path === page.path);
  const toc = page.layout ? [] : sections(page.body);
  const sub = site.sub?.(page.path) ?? [];
  const entry = l => `<li>${link(l)}${l[1] === page.path && sub.length > 1 ? `<div class="sub">${list(sub)}</div>` : ""}</li>`;
  const nav = site.nav.map(([title, links]) => `<h2>${title}</h2><ul>${links.map(entry).join("")}</ul>`).join("");
  const next = [[order[at - 1], "Previous", "before"], [order[at + 1], "Next", "after"]]
    .map(([to, label, side]) => (at >= 0 && to ? link([`<span>${label}</span>${to[0]}`, to[1]], ` class="${side}"`) : ""))
    .join("");

  const body = `
<a class="skip" href="#content">Skip to the content</a>
<header class="top">
  ${link([`<img src="/assets/logo.svg" width="28" height="28" alt=""><b>Guardara</b> <span>${site.name}</span>`, `${site.url}/`], ` class="brand"`)}
  <nav class="top-links" aria-label="Main">${TOP.map(l => link(l, isIn(l[1]) ? " data-in" : "")).join("")}${link(["GitHub", GITHUB])}</nav>
  <button class="icon theme" type="button" aria-label="Switch between light and dark">${THEME}</button>
  <a class="button small" href="${APP}/login">Sign in</a>
  <button class="icon menu" type="button" popovertarget="nav" aria-label="Menu">${MENU}</button>
</header>
<div class="layout ${page.layout ?? "doc"}">
  <nav class="side" id="nav" popover aria-label="Pages">
    <div class="side-top">${list(TOP)}</div>
    ${nav}
  </nav>
  <main id="content">
    ${page.body}
    ${page.source ? `<p class="edit">${link(["Edit this page on GitHub", `${site.repo}/edit/main/${page.source}`])}</p>` : ""}
    ${next ? `<nav class="next" aria-label="Next pages">${next}</nav>` : ""}
  </main>
  ${toc.length > 1 ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2>${list(toc)}</nav>` : ""}
</div>
<footer>
  <div class="columns">
    <div><p class="brand"><img src="/assets/logo.svg" width="24" height="24" alt=""><b>Guardara AI</b></p>
    <p>Cloud security and compliance, in one platform.</p></div>
    ${FOOTER.map(([title, links]) => `<div><h2>${title}</h2>${list(links)}</div>`).join("")}
  </div>
  <p class="legal">© ${new Date().getUTCFullYear()} Guardara LLC</p>
</footer>`.replace(/(href|src)="(\/[^"]*)"/g, (_, name, path) => `${name}="${local(path)}"`);

  const title = page.path === "/" ? page.title : `${page.title} | Guardara ${site.name}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<title>${escape(title)}</title>
<meta name="description" content="${escape(page.description)}">
<meta property="og:title" content="${escape(page.title)}">
<meta property="og:description" content="${escape(page.description)}">
<meta property="og:type" content="website">
${page.path === "/404.html" ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${site.url}${page.path}">
<meta property="og:url" content="${site.url}${page.path}">`}
<link rel="icon" type="image/svg+xml" href="${local("/assets/logo.svg")}">
<link rel="preload" as="font" type="font/woff2" crossorigin href="${local("/assets/inter.woff2")}">
<link rel="stylesheet" href="${local("/assets/site.css")}">
<script src="${local("/assets/early.js")}"></script>
<script src="${local("/assets/site.js")}" defer></script>
</head>
<body>${body}
</body>
</html>
`;
}

/** Fails the build when a page links to a page, file or section of this site that is not there. */
function checkLinks(site, html, files) {
  const broken = [];
  for (const [path, text] of html) {
    if (path === "/404.html") continue;
    const ids = [...text.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
    for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) broken.push(`${path} has two sections called #${id}`);
    for (const [, href] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(href.replaceAll("&amp;", "&"), site.url + path);
      if (url.origin !== site.url) continue;
      const target = html.get(url.pathname);
      if (!target && !files.includes(url.pathname)) broken.push(`${path} links to ${href}, which is not there`);
      else if (url.hash && !target?.includes(` id="${decodeURIComponent(url.hash.slice(1))}"`)) broken.push(`${path} links to ${href}, and that section is not there`);
    }
  }
  if (broken.length) throw new Error(`Broken links:\n${broken.join("\n")}`);
}

/** Writes the site to dist/: the pages, `files` (path to text), and what every site needs. */
export async function build(site, pages, files = {}) {
  const root = dirname(fileURLToPath(import.meta.url));
  const out = join(root, "dist");
  const missing = {
    path: "/404.html", title: "Page not found", description: "There is no page at this address.", layout: "plain",
    body: `<h1>Page not found</h1><p class="lead">There is no page at this address. It may have moved.</p><p><a class="button" href="/">Go to the start page</a></p>`,
  };
  const html = new Map([...pages, missing].map(page => [page.path, render(site, page)]));
  const listed = pages.map(p => `- [${p.title}](${site.url}${p.path}): ${p.description}`).join("\n");
  const written = {
    "/llms.txt": `# Guardara ${site.name}\n\n> ${pages[0].description}\n\n${listed}\n${site.more ?? ""}`,
    "/robots.txt": `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`,
    "/sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `  <url><loc>${site.url}${p.path}</loc></url>`).join("\n")}\n</urlset>\n`,
    ...files,
  };
  const assets = ["logo.svg", "site.css", "site.js", "early.js"];
  checkLinks(site, html, [...Object.keys(written), ...assets.map(a => `/assets/${a}`), "/assets/inter.woff2"]);

  await rm(out, { recursive: true, force: true });
  for (const [path, text] of [...html, ...Object.entries(written)]) {
    const file = join(out, path.endsWith("/") ? `${path}index.html` : path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, text);
  }
  await cp(join(root, "theme"), join(out, "assets"), { recursive: true });
  for (const [name, file] of [["inter", "inter-latin-wght-normal"], ["jetbrains-mono", "jetbrains-mono-latin-wght-normal"]]) {
    const font = join(root, "node_modules/@fontsource-variable", name);
    await cp(join(font, "files", `${file}.woff2`), join(out, "assets", `${name}.woff2`));
    await cp(join(font, "LICENSE"), join(out, "assets", `${name}-license.txt`));
  }
  console.log(`Wrote ${html.size} pages to dist/`);
}
