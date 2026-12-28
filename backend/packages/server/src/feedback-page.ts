import type { SqlTransaction } from '@devworkspace/database';

type Child = { thread_id: string; [key: string]: unknown };

function group(rows: Child[]) {
  const map = new Map<string, Record<string, unknown>[]>();
  for (const { thread_id, ...item } of rows) {
    const bucket = map.get(thread_id) ?? [];
    bucket.push(item);
    map.set(thread_id, bucket);
  }
  return map;
}

// Called after project, cycle, share and optional thread authorization.
// Derive the child query scope only from this page's visible threads.
export async function feedbackPage(
  tx: SqlTransaction,
  org: string,
  project: string,
  cycle: string,
  client: boolean,
  thread: string | null,
  page: number,
  limit: number,
) {
  const { rows } = await tx.query<{ id: string }>(
    `SELECT id,cycle_id,version_id,actor_id,principal_id,capacity,visibility,body,
            annotation,digest,source_width,source_height,created_at
       FROM public.feedback_thread
      WHERE organization_id=$1 AND project_id=$2 AND cycle_id=$3
        AND ($4::boolean=false OR visibility='CLIENT') AND ($5::uuid IS NULL OR id=$5)
      ORDER BY id LIMIT $6 OFFSET $7`,
    [org, project, cycle, client, thread, limit, (page - 1) * limit],
  );
  if (!rows.length) return [];
  const args = [org, project, rows.map((row) => row.id)];
  const replies = group(
    (
      await tx.query<Child>(
        `SELECT thread_id,id,actor_id,principal_id,capacity,body,created_at FROM public.feedback_reply
      WHERE organization_id=$1 AND project_id=$2 AND thread_id=ANY($3::uuid[])
      ORDER BY thread_id,created_at,id`,
        args,
      )
    ).rows,
  );
  // Never read internal notes or task links on the client path.
  const resolutions = group(
    (
      await tx.query<Child>(
        client
          ? `SELECT DISTINCT ON (thread_id) thread_id,state FROM public.feedback_resolution
          WHERE organization_id=$1 AND project_id=$2 AND thread_id=ANY($3::uuid[])
          ORDER BY thread_id,created_at DESC,id DESC`
          : `SELECT thread_id,id,state,note,actor_id,created_at FROM public.feedback_resolution
          WHERE organization_id=$1 AND project_id=$2 AND thread_id=ANY($3::uuid[])
          ORDER BY thread_id,created_at,id`,
        args,
      )
    ).rows,
  );
  const tasks = new Map<string, string>();
  if (!client) {
    const links = await tx.query<{ id: string; thread_id: string }>(
      `SELECT id,source_feedback_thread_id AS thread_id FROM public.task
        WHERE organization_id=$1 AND project_id=$2 AND source_feedback_thread_id=ANY($3::uuid[])`,
      args,
    );
    for (const link of links.rows) tasks.set(link.thread_id, link.id);
  }
  return rows.map((row) => {
    const history = resolutions.get(row.id) ?? [];
    return {
      ...row,
      replies: replies.get(row.id) ?? [],
      resolution: history.at(-1)?.state ?? 'REOPENED',
      ...(client ? {} : { task_id: tasks.get(row.id) ?? null, resolution_history: history }),
    };
  });
}
