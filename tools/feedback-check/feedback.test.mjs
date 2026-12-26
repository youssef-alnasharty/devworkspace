import { baseline } from "./baseline.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { feedbackPage } from "../../backend/packages/server/src/feedback-page.ts";

// A disposable PostgreSQL fixture for query semantics, not a substitute for the RLS/API suite.
test("feedback pagination, visibility, ordering and query budget", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const [org, project, cycle] = Array.from({ length: 3 }, () =>
    crypto.randomUUID(),
  );
  await db.exec(`
    CREATE TABLE feedback_thread (
      id uuid, organization_id uuid, project_id uuid, cycle_id uuid,
      version_id uuid, actor_id text, principal_id uuid, capacity text, visibility text,
      body text, annotation jsonb, digest text, source_width int, source_height int, created_at timestamptz
    );
    CREATE TABLE feedback_reply (
      organization_id uuid, project_id uuid, thread_id uuid, id uuid, actor_id text,
      principal_id uuid, capacity text, body text, created_at timestamptz
    );
    CREATE TABLE feedback_resolution (
      organization_id uuid, project_id uuid, thread_id uuid, id uuid,
      actor_id text, state text, note text, created_at timestamptz
    );
    CREATE TABLE task (organization_id uuid, project_id uuid, source_feedback_thread_id uuid, id uuid);
    INSERT INTO feedback_thread (id,organization_id,project_id,cycle_id,visibility,body)
    SELECT lpad(i::text,32,'0')::uuid,'${org}','${project}','${cycle}',
      CASE WHEN i=1 THEN 'INTERNAL' ELSE 'CLIENT' END,i::text FROM generate_series(1,101) i;
    INSERT INTO feedback_reply (organization_id,project_id,thread_id,id,body,created_at)
    SELECT organization_id,project_id,id,lpad(n::text,32,'0')::uuid,body||':'||n,now()
    FROM feedback_thread CROSS JOIN (VALUES(2),(1)) r(n);
    INSERT INTO feedback_resolution (organization_id,project_id,thread_id,id,state,note,created_at)
    SELECT organization_id,project_id,id,lpad(n::text,32,'0')::uuid,
      CASE WHEN n=1 THEN 'REOPENED' ELSE 'RESOLVED' END,'private',now()
    FROM feedback_thread CROSS JOIN (VALUES(2),(1)) r(n) WHERE body='2';
    INSERT INTO task SELECT organization_id,project_id,id,gen_random_uuid() FROM feedback_thread WHERE body='2';
  `);
  let count;
  const tx = {
    query: (...args) => {
      count++;
      return db.query(...args);
    },
  };
  async function read(
    client,
    id = null,
    page = 1,
    limit = 100,
    scope = [org, project, cycle],
  ) {
    count = 0;
    return feedbackPage(tx, ...scope, client, id, page, limit);
  }
  const compare = async (client, now, before) => {
    const current = await read(client);
    assert.equal(count, now);
    count = 0;
    const legacy = await baseline(tx, org, project, cycle, client);
    assert.equal(count, before);
    assert.deepEqual(current, legacy);
    console.log(
      client ? "client" : "team",
      legacy.length,
      "threads",
      before,
      "->",
      now,
      "equal data",
    );
  };
  await compare(false, 4, 401);
  await compare(true, 3, 201);
  const team = await read(false);
  assert.equal(team.length, 100);
  assert.equal(count, 4);
  assert.equal(team[0].visibility, "INTERNAL");
  assert.equal(team[0].task_id, null);
  assert.ok(team[1].task_id);
  assert.deepEqual(
    team[1].resolution_history.map((r) => r.state),
    ["REOPENED", "RESOLVED"],
  );
  const client = await read(true);
  assert.equal(client.length, 100);
  assert.equal(count, 3);
  assert.equal(client[0].resolution, "RESOLVED");
  assert.equal(client[1].resolution, "REOPENED");
  for (const [i, row] of client.entries()) {
    assert.equal(row.body, String(i + 2));
    assert.deepEqual(
      row.replies.map((r) => r.body),
      [row.body + ":1", row.body + ":2"],
    );
    for (const k of [
      "task_id",
      "resolution_history",
      "organization_id",
      "project_id",
    ])
      assert.ok(!(k in row));
    assert.ok(!("thread_id" in row.replies[0]));
  }
  assert.equal(JSON.stringify(client).includes("private"), false);
  assert.deepEqual(await read(true, team[0].id), []);
  assert.equal(count, 1);
  assert.deepEqual(await read(true, team[1].id), [client[0]]);
  assert.equal(count, 3);
  assert.deepEqual(await read(true, null, 2, 2), client.slice(2, 4));
  for (const i of [0, 1, 2]) {
    assert.deepEqual(
      await read(
        false,
        null,
        1,
        100,
        [org, project, cycle].with(i, crypto.randomUUID()),
      ),
      [],
    );
    assert.equal(count, 1);
  }
});

test("portal totals and rows exclude withdrawn, archived and other clients' reviews", async (t) => {
  const { Reviews } =
    await import("../../backend/packages/server/dist/reviews.js");
  const db = new PGlite();
  t.after(() => db.close());
  const [org, project, contact, client, review, version, deliverable] =
    Array.from({ length: 7 }, () => crypto.randomUUID());
  await db.exec(`
    CREATE TABLE project(organization_id uuid,id uuid,client_id uuid,portal_enabled boolean,status text);
    CREATE TABLE client(organization_id uuid,id uuid,status text);
    CREATE TABLE client_contact(organization_id uuid,id uuid,status text);
    CREATE TABLE client_project_access(organization_id uuid,project_id uuid,contact_id uuid,status text);
    CREATE TABLE review_cycle(organization_id uuid,project_id uuid,id uuid,version_id uuid,deliverable_id uuid,status text,due_at timestamptz);
    CREATE TABLE version_share(organization_id uuid,project_id uuid,version_id uuid,status text);
    CREATE TABLE deliverable(organization_id uuid,project_id uuid,id uuid,status text);
    INSERT INTO project VALUES ('${org}','${project}','${client}',true,'ACTIVE');
    INSERT INTO client VALUES ('${org}','${client}','ACTIVE');
    INSERT INTO client_contact VALUES ('${org}','${contact}','ACTIVE');
    INSERT INTO client_project_access VALUES ('${org}','${project}','${contact}','ACTIVE');
    INSERT INTO review_cycle VALUES ('${org}','${project}','${review}','${version}','${deliverable}','OPEN',null);
    INSERT INTO version_share VALUES ('${org}','${project}','${version}','ACTIVE');
    INSERT INTO deliverable VALUES ('${org}','${project}','${deliverable}','ACTIVE');
  `);
  // Test the domain read inside the transaction boundary. No HTTP session or RLS here.
  const service = new Reviews(null, null);
  async function check(expected, actor = contact, tenant = org) {
    const { body } = await service.execute(
      db,
      null,
      tenant,
      { id: actor, capacity: "CLIENT", role: "CLIENT" },
      "/portal/reviews",
      "GET",
      undefined,
      undefined,
      crypto.randomUUID(),
      new URLSearchParams("limit=1"),
    );
    assert.equal(body.total, expected);
    assert.deepEqual(
      body.items.map((r) => r.id),
      expected ? [review] : [],
    );
  }
  await check(1);
  await check(0, crypto.randomUUID());
  await check(0, contact, crypto.randomUUID());
  await db.exec("UPDATE deliverable SET status='ARCHIVED'");
  await check(0);
  await db.exec(
    "UPDATE deliverable SET status='ACTIVE'; UPDATE version_share SET status='REVOKED'",
  );
  await check(0);
  await db.exec(
    "UPDATE version_share SET status='ACTIVE'; UPDATE project SET portal_enabled=false",
  );
  await check(0);
  await db.exec(
    "UPDATE project SET portal_enabled=true; UPDATE client_project_access SET status='REVOKED'",
  );
  await check(0);
});
