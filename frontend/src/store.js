import { seed, apply } from "./model.js";
// One atomic record per origin. IndexedDB keeps images off the server.
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function connect() {
  const req = indexedDB.open("devworkspace-preview", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("workspace");
  return request(req);
}
export async function transact(previous, command, input, client) {
  const db = await connect();
  let initial;
  if (
    !previous &&
    !(await request(
      db.transaction("workspace").objectStore("workspace").get("state"),
    ))
  ) {
    try {
      const res = await fetch("/api/v1/preview", {
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.revision === 0 && data.projects?.length && data.team?.length)
          initial = data;
      }
    } catch {
      /* Vite preview can run without Vercel functions. */
    }
  }
  const tx = db.transaction("workspace", "readwrite");
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  try {
    const store = tx.objectStore("workspace");
    const current = await request(store.get("state"));
    if (previous && current?.revision !== previous.revision)
      throw Error("stale");
    const next =
      command === "reset" || !current
        ? initial || seed()
        : command
          ? apply(current, command, input, client)
          : current;
    if (next !== current) store.put(next, "state");
    await finished;
    return next;
  } finally {
    db.close();
  }
}
