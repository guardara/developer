/** Builds the developer portal from content/ and examples/ into dist/. */
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { API, DEVELOPER, build, code, escape, heading, languages, markdown } from "./site.mjs";

const read = name => readFileSync(new URL(name, import.meta.url), "utf8");
const GITHUB = "https://github.com/guardara";

const START = ["quickstart", "authentication", "paging", "errors"];
const GUIDES = ["guides/index", "guides/export-to-siem", "guides/fix-first-tickets", "guides/find-a-package", "guides/track-compliance"];
const TOOLS = ["sdks", "mcp", "webhooks", "ci"];

/** A page from content/. It starts with its title and description; `file=` puts a file in a code block. */
function page(name) {
  const source = `content/${name}.md`;
  const [, head, text] = /^---\n([^]*?)\n---\n([^]*)$/.exec(read(source));
  return {
    ...parse(head),
    path: `/${name.replace(/(^|\/)index$/, "")}/`.replace("//", "/"),
    source,
    text: text.replace(/^```(\w+) file=(\S+)\n```$/gm, (_, language, file) => `\`\`\`${language} ${file.split("/").pop()}\n${read(file).trimEnd()}\n\`\`\``),
  };
}

const cards = items =>
  `<ul class="cards">${items.map(([title, href, text]) => `<li><a href="${href}"><b>${title}</b>${escape(text)}</a></li>`).join("")}</ul>`;

const [start, guides, tools] = [START, GUIDES, TOOLS].map(names => names.map(page));
const guideCards = cards(guides.slice(1).map(g => [g.title, g.path, g.description]));
const pages = [...start, ...guides, ...tools].map(p => ({ ...p, body: markdown(p.text).replace("<!-- guides -->", guideCards) }));

const sample = {
  curl: `curl -G https://www.guardara.ai/api/v1/issues \\
  -H "Authorization: Bearer $GUARDARA_API_TOKEN" \\
  -d overdue=true`,
  python: `from guardara import Guardara

for issue in Guardara().issues(overdue=True):
    print(issue["title"], issue["top_finding"])`,
  javascript: `import { Guardara } from "guardara";

const guardara = new Guardara();
for await (const issue of guardara.issues({ overdue: true })) {
  console.log(issue.title, issue.top_finding);
}`,
  go: `overdue := guardara.IssuesFilter{Overdue: guardara.Ptr(true)}
for issue, err := range client.Issues(overdue).All(ctx) {
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println(issue.Title, issue.TopFinding)
}`,
};

const answer = `{
  "data": [
    {
      "title": "example-payroll",
      "top_finding": "S3 bucket example-payroll has a public ACL",
      "severity": "critical",
      "finding_count": 2,
      "due_at": "2026-12-10T06:00:00Z",
      "overdue": true,
      ...
    }
  ],
  "next_cursor": null
}`;

const home = {
  path: "/",
  title: "Guardara Developers",
  description: "SDKs, guides and an API reference for reading your cloud security and compliance data from Guardara AI.",
  layout: "home",
  body: `
<section class="hero">
  <div>
    <h1>Build on Guardara AI</h1>
    <p class="lead">Bring your findings, issues, attack paths, SBOMs and compliance standing into the tools your team already uses.</p>
    <p class="actions"><a class="button" href="/quickstart/">Read the quickstart</a><a class="button plain" href="${API}/">API reference</a></p>
  </div>
  <div>${languages(sample)}${code(answer, "json", "Response")}</div>
</section>
<section>
  ${heading(2, "What do you want to do?")}
  <p>Each guide is a complete program that you can run as it is.</p>
  ${guideCards}
</section>
<section>
  ${heading(2, "SDKs and tools")}
  <p>The SDKs, the MCP server, the action and the API description are on GitHub, where you can report a problem or suggest a change.</p>
  ${cards([
    ["Python", `${GITHUB}/guardara-python`, "The API as Python functions, with typed records. No other packages needed."],
    ["JavaScript and TypeScript", `${GITHUB}/guardara-js`, "For Node.js, with types included and no other packages needed."],
    ["Go", `${GITHUB}/guardara-go`, "Range over your findings. Standard library only."],
    ["MCP server", "/mcp/", "Let Claude, Cursor and other AI assistants answer questions from your data."],
    ["Webhooks", "/webhooks/", "Get new high-risk findings as signed JSON, sent to your own service."],
    ["GitHub Action", "/ci/", "Scan Dockerfiles, manifests and templates on every pull request."],
    ["OpenAPI description", `${API}/openapi.yaml`, "The whole API in one file, for Postman or a code generator."],
  ])}
</section>
<section>
  ${heading(2, "What you can read")}
  <p>The API is read-only, and a token reads only what its scopes allow.</p>
  ${cards([
    ["Findings", `${API}/findings/`, "What Guardara Sensor, the scanner on your own hosts, found on each resource, with a risk score and how to fix it."],
    ["Cloud checks", `${API}/cloud-checks/`, "Results of the checks on your connected AWS, Azure and Google Cloud accounts."],
    ["Issues", `${API}/issues/`, "Findings from every source, grouped by the thing to fix, with a due date."],
    ["Attack paths", `${API}/attack-paths/`, "How an attacker could get in, and the changes that break the most paths."],
    ["SBOMs", `${API}/sboms/`, "The packages in each image and repository, from your pipelines."],
    ["Compliance", `${API}/compliance/`, "Where you stand on each framework, by check and by control."],
  ])}
</section>`,
};

const links = list => list.map(({ title, path }) => [title, path]);
await build(
  {
    name: "Developers",
    url: DEVELOPER,
    repo: `${GITHUB}/developer`,
    nav: [
      ["Get started", links(start)],
      ["Guides", links(guides).map(([title, path]) => [title === "Guides" ? "All guides" : title, path])],
      ["SDKs and tools", links(tools)],
    ],
    more: `- [API reference](${API}/): Every endpoint, parameter and field\n- [OpenAPI description](${API}/openapi.yaml): The API in one file\n- [All of this site as one file](${DEVELOPER}/llms-full.txt)\n`,
  },
  [home, ...pages],
  { "/llms-full.txt": `${pages.map(p => p.text.trim().replace("<!-- guides -->", guides.slice(1).map(g => `- [${g.title}](${g.path}): ${g.description}`).join("\n"))).join("\n\n")}\n` },
);
