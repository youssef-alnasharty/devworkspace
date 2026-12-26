import { createRequire } from "node:module";
const { chromium } = createRequire(
  new URL("./backend/package.json", import.meta.url),
)("@playwright/test");
import { readdirSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const context = await b.newContext();
const t = await context.newPage();
t.setDefaultTimeout(3500);
const errors = [];
t.on("pageerror", (e) => {
  errors.push(String(e));
  console.log("ERROR", e.message);
});
t.on("dialog", (d) => d.accept());
const root = "frontend/dist/";
async function serve(r) {
  let path = new URL(r.request().url()).pathname;
  if (path === "/") path = "/index";
  try {
    await r.fulfill({
      path: root + path + (path.includes(".") ? "" : ".html"),
    });
  } catch {
    await r.abort();
  }
}
await t.route("**/*", serve);
async function ready() {
  await t.locator("main").waitFor();
  await t.waitForTimeout(40);
}
async function go(path) {
  await t.goto("http://localhost" + path);
  await ready();
}
const click = async (s) => {
  await t.getByText(s, { exact: true }).first().click();
  await ready();
};
const fill = (n, x) =>
  t
    .locator('[name="' + n + '"]')
    .first()
    .fill(x);
const body = () => t.locator("body").innerText();
try {
  await go("/login");
  const sample = await t.screenshot();
  if (process.env.CAPTURE_PREVIEW)
    await t.screenshot({
      path: "dashboard-preview.jpg",
      type: "jpeg",
      quality: 90,
      fullPage: true,
    });
  await click("New project");
  await fill("name", "Demo proof");
  await click("Create project");
  await click("Demo proof");
  await click("Tasks");
  await click("New task");
  await fill("name", "Design asset");
  await click("Save");
  await t.locator("section select").first().selectOption("done");
  await t.waitForTimeout(120);
  await t.reload();
  await ready();
  assert.equal(await t.locator("section select").first().inputValue(), "done");
  await click("Deliverables");
  async function upload(first) {
    await click(first ? "Send for review" : "Upload revision");
    if (first) await fill("name", "Summer illustration");
    await t.locator("[type=file]").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: sample,
    });
    await click("Save");
    await t.waitForTimeout(400);
  }
  await upload(true);
  await click("Summer illustration · v1");
  await t.locator("[name=visibility]").selectOption("internal");
  await fill("name", "Internal proof note");
  await click("Add note");
  assert((await body()).includes("Internal proof note"));
  await click("View as client");
  assert(!(await body()).includes("Internal proof note"));
  assert.equal(await t.locator(".proof i").count(), 0);
  await t.locator(".proof").click({ position: { x: 62, y: 85 } });
  await fill("name", "Make this larger");
  await click("Add note");
  await click("Request changes");
  await click("Return to team");
  await upload(false);
  await click("View as client");
  await click("Compare versions");
  assert.equal(await t.locator(".comparison .proof").count(), 2);
  assert((await body()).includes("Make this larger"));
  assert(!(await body()).includes("Internal proof note"));
  await t.locator(".comparison .proof").first().click();
  assert.equal(await t.locator(".comparison i").count(), 1);
  for (const width of [320, 768, 1440]) {
    await t.setViewportSize({ width, height: 900 });
    assert(
      await t.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const other = await t.context().newPage();
  await other.route("**/*", serve);
  await other.goto(t.url());
  await other
    .getByText("Approve version 2", { exact: true })
    .waitFor({ timeout: 4000 });
  await click("Approve version 2");
  await other.locator("[name=name]").last().fill("Stale change");
  await other.getByText("Request changes", { exact: true }).click();
  await other.getByRole("alert").waitFor({ timeout: 4000 });
  assert.equal(
    await other.getByText("Request changes", { exact: true }).count(),
    0,
  );
  await other.getByText("Reload latest").click();
  await other
    .getByText("v2 · Approved", { exact: true })
    .waitFor({ timeout: 4000 });
  await other.close();
  await click("العربية");
  await click("مقارنة النسخ");
  assert.equal(await t.locator(".comparison .proof").count(), 2);
  assert(!(await body()).includes("Internal proof note"));
  await click("English");
  await t.reload();
  await ready();
  console.log("decision", (await body()).slice(-240));
  assert((await body()).includes("Approved"));
  await click("v1 · Changes requested");
  assert((await body()).includes("Make this larger"));
  await click("Return to team");
  assert((await body()).includes("Internal proof note"));
  assert((await body()).includes("Summer illustration · v1"));
  console.log("workflow, comparison, internal notes and tab conflict passed");
  await go("/workspace/projects");
  await t.locator("input[type=search]").fill("no-such-project");
  assert.equal(await t.locator(".panel").count(), 0);
  await go("/workspace/settings");
  await fill("name", "Saved Org");
  await click("Save");
  await t.reload();
  await ready();
  assert.equal(await t.locator("[name=name]").inputValue(), "Saved Org");
  await go("/workspace/notifications");
  await click("Mark all as read");
  await t.reload();
  await ready();
  assert.equal(await t.locator(".line").count(), 0);
  await go("/workspace/documents");
  await click("New document");
  await fill("name", "Brief");
  await click("Save");
  await t.locator("a.panel").filter({ hasText: "Brief" }).first().click();
  await ready();
  assert(!t.url().includes("undefined"));
  await go("/workspace/my-tasks");
  const count = await t.locator("section select").count();
  await click("العربية");
  await t.waitForTimeout(250);
  assert.equal(await t.locator("section select").count(), count);
  await go("/workspace/projects");
  await click("شبكة");
  assert.equal(await t.locator(".cards .panel").count(), 4);
  console.log("edits, filtering, Arabic passed");
  const ids = await t
    .locator(".panel")
    .evaluateAll((a) => a.map((x) => new URL(x.href).searchParams.get("id")));
  const links = {};
  async function remember(source, target) {
    await go(source);
    const url = await t
      .locator('a[href^="' + target + '?"]')
      .first()
      .getAttribute("href");
    assert.ok(url && !url.includes("undefined"));
    links[target] = url;
  }
  await remember("/workspace/clients", "/workspace/client");
  await remember("/workspace/documents", "/workspace/document");
  await remember("/workspace/my-tasks", "/project/project-task");
  await remember("/workspace/reviews", "/project/project-review");
  await remember("/portal/portal-projects", "/portal/portal-project");
  await remember("/portal/portal-deliverables", "/portal/portal-review");
  const routes = readdirSync(root, { recursive: true })
    .filter((s) => s.endsWith(".html"))
    .map((s) => "/" + s.slice(0, -5));
  for (const lang of ["en", "ar"]) {
    await t.evaluate((l) => localStorage.setItem("devworkspace_lang", l), lang);
    for (let path of routes) {
      if (links[path]) path = links[path];
      else if (path.startsWith("/project/")) path += "?id=" + ids[1];
      await go(path);
      assert(!/Item unavailable|العنصر غير متاح/.test(await body()), path);
      if (path === "/workspace/dashboard" && lang === "ar") {
        await t.setViewportSize({ width: 390, height: 844 });
        assert.equal(await t.locator("html").getAttribute("dir"), "rtl");
      }
      for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440]) {
        await t.setViewportSize({ width, height: 844 });
        const over = await t.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        assert.ok(over <= 1, [path, lang, width, over].join(" "));
      }
    }
    console.log("scanned", routes.length, lang);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(t.url(), (await body()).slice(-560));
  throw e;
} finally {
  await b.close();
}
