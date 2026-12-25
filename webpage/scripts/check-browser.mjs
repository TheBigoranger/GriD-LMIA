// Drives the built site in Chrome, one check for each repaired defect.
//   node scripts/check-browser.mjs [text in the check name]
// BASE_URL=http://host/GriD-LMIA/ checks a site that is already served, for example the previous build.
import { AssertionError } from "node:assert";
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..", "dist");
const prefix = "/GriD-LMIA/";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };

async function serve() {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const file = resolve(root, path.slice(prefix.length), path.endsWith("/") ? "index.html" : "");
    try {
      if (!path.startsWith(prefix) || !file.startsWith(root + sep)) throw new Error("outside the site");
      const body = await readFile(file);
      response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return server;
}

const server = process.env.BASE_URL ? undefined : await serve();
const base = process.env.BASE_URL ?? `http://127.0.0.1:${server.address().port}${prefix}`;
const folder = join(import.meta.dirname, "browser-checks");
const modules = await Promise.all((await readdir(folder)).map((file) => import(`./browser-checks/${file}`)));
const checks = modules.flatMap((module) => module.default).filter(({ name }) => name.includes(process.argv[2] ?? ""));
if (!checks.length) throw new Error("No check has this text in its name.");

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
const failures = [];

/** `run` gets open(route, contextOptions, prepare). `prepare(page)` runs before the page loads. */
async function run(check) {
  const contexts = [];
  const open = async (route, options = {}, prepare) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
    contexts.push(context);
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    await prepare?.(page);
    await page.goto(base + route, { waitUntil: "load" });
    return page;
  };
  try {
    await check.run({ open, base, browser });
    console.log(`ok    ${check.name}`);
  } catch (error) {
    // A check that crashes proves nothing about the defect, so it is reported apart from a failed assertion.
    const kind = error instanceof AssertionError ? "FAIL " : "CRASH";
    failures.push(check.name);
    console.log(`${kind} ${check.name}\n      ${error.message.split("\n").slice(0, 6).join("\n      ")}`);
  } finally {
    // A request that a check still rewrites must not fail after its page is closed.
    await Promise.all(contexts.map(async (context) => {
      await Promise.all(context.pages().map((page) => page.unrouteAll({ behavior: "ignoreErrors" })));
      await context.close();
    }));
  }
}

const queue = [...checks];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await run(queue.shift()); }));
await browser.close();
server?.close();
console.log(`${checks.length - failures.length} of ${checks.length} browser checks passed.`);
process.exitCode = failures.length ? 1 : 0;
