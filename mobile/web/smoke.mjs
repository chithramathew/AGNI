// Offline smoke test: serves the PWA, loads it, kills the network and checks the
// app still renders and can write to IndexedDB.
//
// Run: node web/smoke.mjs   (CI installs @playwright/test first)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const path = normalize(join(root, url.pathname === "/" ? "index.html" : url.pathname));
  if (!path.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(path);
    response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end("not found");
  }
});

const failures = [];
const check = (condition, message) => {
  if (condition) console.log(`  ✓ ${message}`);
  else { console.log(`  ✗ ${message}`); failures.push(message); }
};

await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
console.log(`serving ${root} on ${base}`);

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.log("playwright is not installed — run: npm i --no-save playwright");
  server.close();
  process.exit(1);
}

// CI installs browsers via `npx playwright install`; a sandbox may only provide a
// system Chromium, so honour CHROME_BIN when it is set.
const browser = await chromium.launch(
  process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {},
);
const context = await browser.newContext();
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(800);

check(await page.locator("text=Your data, your call").count() > 0, "consent gate renders on first run");
check(await page.locator("#purposes input[type=checkbox]").count() === 5, "five consent purposes are shown");
check(await page.locator("#purposes input[disabled]").count() === 1, "only the required purpose is locked on");

await page.click("#continue");
await page.waitForTimeout(800);
check(await page.locator("text=Your learning today").count() > 0, "dashboard renders after consent");
check(await page.locator("text=Mathematics Booster").count() > 0, "offline curriculum is loaded");

const courseCount = await page.locator("#courses .card").count();
check(courseCount >= 4, `all courses are listed (${courseCount})`);

// Offline: cut the network and reload. The service worker must serve the shell.
await context.setOffline(true);
await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForTimeout(1200);
check(await page.locator("text=Your learning today").count() > 0, "app still renders with the network off");
check(await page.locator("text=offline").count() > 0, "offline state is visible in the status bar");

// A write must still land locally while offline.
await page.locator("#tabs button", { hasText: "Notes" }).click();
await page.waitForTimeout(400);
await page.fill("#title", "Offline note");
await page.fill("#content", "Written with the network disabled.");
await page.click("#save");
await page.waitForTimeout(600);
check(await page.locator("text=Offline note").count() > 0, "a note saved offline appears immediately");
check(await page.locator("#pending").textContent() !== "all changes saved", "the write is queued in the outbox");

check(errors.length === 0, `no uncaught page errors (${errors.join("; ") || "none"})`);

await browser.close();
server.close();

if (failures.length) {
  console.error(`\n${failures.length} smoke check(s) failed`);
  process.exit(1);
}
console.log("\nall offline smoke checks passed");
