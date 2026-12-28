// Test-only reference from 070443f, reviews.ts (page 1, 100 threads, no thread filter).
// Never run this helper against a live database.
const select = (r, fields) =>
  Object.fromEntries(
    fields
      .split(" ")
      .filter((k) => k in r)
      .map((k) => [k, r[k]]),
  );

export async function baseline(tx, org, project, cycle, client) {
  const c = { id: cycle },
    q = { limit: 100, page: 1 };
  const feedbackFields =
    "id cycle_id version_id actor_id principal_id capacity visibility body annotation digest source_width source_height created_at";
  const r = await tx.query(
    "SELECT * FROM public.feedback_thread WHERE organization_id=$1 AND project_id=$2 AND cycle_id=$3 AND ($4::boolean=false OR visibility='CLIENT') AND ($5::uuid IS NULL OR id=$5) ORDER BY id LIMIT $6 OFFSET $7",
    [org, project, c.id, client, null, q.limit, (q.page - 1) * q.limit],
  );
  const items = [];
  for (const f of r.rows) {
    const replies = (
      await tx.query(
        "SELECT id,actor_id,principal_id,capacity,body,created_at FROM public.feedback_reply WHERE organization_id=$1 AND project_id=$2 AND thread_id=$3 ORDER BY created_at,id",
        [org, project, f.id],
      )
    ).rows;
    const resolution =
      (
        await tx.query(
          "SELECT state FROM public.feedback_resolution WHERE organization_id=$1 AND project_id=$2 AND thread_id=$3 ORDER BY created_at DESC,id DESC LIMIT 1",
          [org, project, f.id],
        )
      ).rows[0]?.state ?? "REOPENED";
    const internal = client
      ? {}
      : {
          task_id:
            (
              await tx.query(
                "SELECT id FROM public.task WHERE organization_id=$1 AND project_id=$2 AND source_feedback_thread_id=$3",
                [org, project, f.id],
              )
            ).rows[0]?.id ?? null,
          resolution_history: (
            await tx.query(
              "SELECT id,state,note,actor_id,created_at FROM public.feedback_resolution WHERE organization_id=$1 AND project_id=$2 AND thread_id=$3 ORDER BY created_at,id",
              [org, project, f.id],
            )
          ).rows,
        };
    items.push({
      ...select(f, feedbackFields),
      replies,
      resolution,
      ...internal,
    });
  }
  return items;
}
