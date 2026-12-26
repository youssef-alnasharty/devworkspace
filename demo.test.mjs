import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "./frontend/api/index.js";
import {
  apply,
  seed,
  date,
  stats,
  visibleNotes,
} from "./frontend/src/model.js";
function request(method = "GET", url = "/api/v1/preview") {
  let code;
  const res = {
    setHeader() {},
    status(n) {
      code = n;
      return this;
    },
    json(body) {
      return { code, body };
    },
  };
  return handler({ url, method }, res);
}
test("Private seed, explicit methods and unknown paths", () => {
  const a = request(),
    b = request();
  assert.equal(a.code, 200);
  assert.notEqual(a.body.projects[0].id, b.body.projects[0].id);
  assert.equal(request("PATCH").code, 405);
  assert.equal(request("GET", "/api/v1/unknown").code, 404);
});
test("Projects have future milestones and scoped counts", () => {
  const d = seed();
  assert.equal(d.projects.length, 3);
  for (const p of d.projects) {
    assert.ok(p.milestone && p.due > date());
    const s = stats(d, p.id);
    assert.equal(s.progress, Math.round((s.done / s.total) * 100));
  }
  assert.ok(d.events.every((e) => e.time <= Date.now()));
  assert.ok(d.tasks.some((t) => t.status === "done" && !t.due));
});
test("One project with one manager and consistent task counts", () => {
  const d = seed();
  const n = apply(d, "project", {
    name: "Test",
    client: d.clients[1].id,
    manager: d.team[1].id,
    milestone: "Launch",
    due: date(3),
  });
  assert.equal(n.projects.length, d.projects.length + 1);
  const project = n.projects[0].id;
  assert.deepEqual(n.projects[0].members, [d.team[1].id]);
  const x = apply(n, "task", { name: "Check", project, owner: d.team[0].id });
  assert.equal(stats(x, project).total, 1);
  const y = apply(x, "move", { task: x.tasks[0].id, project, status: "done" });
  assert.equal(stats(y, project).progress, 100);
  assert.equal(stats(x, project).progress, 0);
});
test("Only matching client can decide the current version once", () => {
  const d = seed(),
    r = d.reviews[0],
    client = d.clients[0].id;
  const input = {
    project: r.project,
    review: r.id,
    version: r.versions.at(-1).id,
  };
  assert.throws(() => apply(d, "approved", input));
  assert.throws(() => apply(d, "approved", input, d.clients[1].id));
  assert.throws(() => apply(d, "changes", input, client));
  const a = apply(
    d,
    "pin",
    { ...input, name: "Adjust", x: 0.5, y: 0.4 },
    client,
  );
  const b = apply(a, "changes", input, client);
  const c = apply(b, "review", { ...input, file: "sample" });
  assert.throws(() => apply(c, "approved", input, client));
  const latest = { ...input, version: c.reviews[0].versions.at(-1).id };
  const e = apply(c, "approved", latest, client);
  assert.equal(e.reviews[0].versions.at(-2).notes[0].text, "Adjust");
  assert.equal(e.reviews[0].versions.at(-1).status, "approved");
  assert.equal(stats(e, r.project).open, 0);
  assert.throws(() =>
    apply(e, "changes", { ...latest, name: "Retry" }, client),
  );
});
test("Internal notes stay out of client history, including pin numbers", () => {
  const d = seed(),
    r = d.reviews[0],
    client = d.projects[0].client;
  const pin = {
    project: r.project,
    review: r.id,
    version: r.versions.at(-1).id,
    name: "Private",
    x: 0,
    y: 1,
    visibility: "internal",
  };
  assert.throws(() => apply(d, "pin", pin, client));
  assert.throws(() => apply(d, "pin", { ...pin, visibility: "typo" }));
  const withNote = apply(d, "pin", pin);
  const v = withNote.reviews[0].versions.at(-1);
  assert.equal(visibleNotes(v, false).length, 1);
  assert.deepEqual(visibleNotes(v, true), []);
  assert.throws(() => apply(withNote, "changes", { ...pin, name: "" }, client));
  assert.deepEqual(
    visibleNotes(
      { notes: [{ text: "Legacy" }, { visibility: "unknown" }] },
      true,
    ),
    [{ text: "Legacy" }],
  );
});
test("A project cannot close during review or accept new reviews after completion", () => {
  const d = seed(),
    r = d.reviews[0],
    client = d.projects[0].client;
  const done = { project: r.project, status: "done" };
  assert.throws(() => apply(d, "status", done), /pending/);
  const approved = apply(
    d,
    "approved",
    { project: r.project, review: r.id, version: r.versions.at(-1).id },
    client,
  );
  const closed = apply(approved, "status", done);
  const upload = { project: r.project, name: "New", file: "sample" };
  assert.throws(() => apply(closed, "review", upload));
  const reopened = apply(closed, "status", { ...done, status: "active" });
  assert.equal(stats(apply(reopened, "review", upload), r.project).open, 1);
});
