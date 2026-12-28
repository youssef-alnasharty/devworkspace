import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { stats, date, visibleNotes } from "./model.js";
import { transact } from "./store.js";
import "./style.css";
const ar = localStorage.getItem("devworkspace_lang") === "ar";
const T = (en, arabic) => (ar ? arabic : en);
document.documentElement.dir = T("ltr", "rtl");
document.documentElement.lang = T("en", "ar");
const labels = {
  dashboard: T("Dashboard", "لوحة التحكم"),
  projects: T("Projects", "المشاريع"),
  "my-tasks": T("My tasks", "مهامي"),
  clients: T("Clients", "العملاء"),
  reviews: T("Review center", "مركز المراجعة"),
  documents: T("Documents", "المستندات"),
  reports: T("Reports", "التقارير"),
  team: T("Team", "الفريق"),
  audit: T("Activity log", "سجل النشاط"),
  settings: T("Settings", "الإعدادات"),
  account: T("Account", "الحساب"),
  notifications: T("Notifications", "الإشعارات"),
  project: T("Project", "المشروع"),
  tasks: T("Tasks", "المهام"),
  task: T("Task", "المهمة"),
  milestones: T("Milestones", "المراحل"),
  files: T("Files", "الملفات"),
  deliverables: T("Deliverables", "التسليمات"),
  review: T("Review", "المراجعة"),
  access: T("Access", "الأعضاء"),
  discussions: T("Discussions", "المناقشات"),
  activity: T("Activity", "النشاط"),
  updates: T("Client updates", "تحديثات العميل"),
  client: T("Client", "العميل"),
  document: T("Document", "المستند"),
  member: T("Member", "عضو"),
  todo: T("To do", "لم تبدأ"),
  doing: T("In progress", "قيد التنفيذ"),
  done: T("Completed", "مكتمل"),
  blocked: T("Blocked", "متوقفة"),
  planned: T("Planned", "مخطط"),
  active: T("Active", "نشط"),
  approved: T("Approved", "تم الاعتماد"),
  changes: T("Changes requested", "طُلبت تعديلات"),
  open: T("Pending approval", "بانتظار الاعتماد"),
  normal: T("Normal", "عادية"),
  high: T("High", "عالية"),
  low: T("Low", "منخفضة"),
  pin: T("Feedback", "ملاحظة"),
  profile: T("Profile", "الملف الشخصي"),
  message: T("Message", "رسالة"),
  update: T("Update", "تحديث"),
  status: T("Status", "الحالة"),
  move: T("Task status", "حالة المهمة"),
  assign: T("Assignment", "إسناد"),
  milestone: T("Milestone", "مرحلة"),
  check: T("Checklist", "قائمة التحقق"),
  toggle: T("Checklist update", "تحديث قائمة التحقق"),
};
const path = location.pathname.replace(/\.html$/, "");
const portal = path.startsWith("/portal/");
const page = path
  .split("/")
  .pop()
  .replace(/^(portal|project)-/, "");
const params = new URLSearchParams(location.search);
const find = (list, id) => list.find((x) => x.id === id);
const all = T("All", "الكل"),
  save = T("Save", "حفظ"),
  empty = T("Nothing here yet", "لا توجد عناصر حالياً"),
  due = T("Due date", "تاريخ التسليم"),
  search = T("Search", "بحث"),
  add = T("New project", "مشروع جديد");
const lang = (
  <button
    onClick={() => {
      localStorage.setItem("devworkspace_lang", ar ? "en" : "ar");
      location.reload();
    }}
  >
    {T("العربية", "English")}
  </button>
);
const logo = (
  <a className="brand" dir="ltr" href="/">
    <i>≡</i>Dev<span>workspace</span>
  </a>
);
const base = (k) => "/workspace/" + k;
const projectURL = (id, k = "project", extra = "") =>
  "/project/" + (k === "project" ? k : "project-" + k) + "?id=" + id + extra;
const field = (name, label, type = "text", value = "", required = true) => (
  <label>
    {label}
    <input {...{ name, type, required }} defaultValue={value} maxLength={140} />
  </label>
);
const select = (name, label, items, value, optional = false) => (
  <label>
    {label}
    <select name={name} defaultValue={value} required={!optional}>
      {optional && <option value="">{all}</option>}
      {items.map((x) => (
        <option key={x.id || x} value={x.id || x}>
          {x.name || labels[x] || x}
        </option>
      ))}
    </select>
  </label>
);
function Form({
  action,
  run,
  extra = {},
  children,
  button = save,
  reset = true,
}) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        if ((await run(action, { ...data, ...extra })) && reset) {
          form.reset();
          form.closest("details")?.removeAttribute("open");
        }
      }}
    >
      {children}
      <button className="lime">{button}</button>
    </form>
  );
}
function Intro() {
  return (
    <main className="intro">
      <header>
        {logo}
        <a href="/pricing">{T("Pricing", "الأسعار")}</a>
        {lang}
        <a className="btn lime" href="/login">
          {T("Open demo", "افتح التجربة")}
        </a>
      </header>
      {page === "pricing" ? (
        <>
          <h1>
            {T(
              "Planners pay. Guests join free.",
              "يدفع المخططون فقط. الضيوف مجاناً.",
            )}
          </h1>
          <Pricing />
        </>
      ) : (
        <>
          <div className="hero">
            <div>
              <small>{T("FOR CREATIVE TEAMS", "لفرق الإبداع")}</small>
              <h1>
                {T("From first brief to", "من أول فكرة إلى")}{" "}
                <mark>{T("final approval.", "الاعتماد النهائي.")}</mark>
              </h1>
              <p>
                {T(
                  "Assign tasks, compare revisions and collect feedback on the exact version your client sees.",
                  "وزّع المهام وقارن النسخ واجمع الملاحظات على نفس النسخة التي يراجعها العميل.",
                )}
              </p>
              <a className="btn dark" href="/login">
                {T("Explore the workspace", "استكشف مساحة العمل")} ↗
              </a>
            </div>
            <section className="sample">
              <small>01 / 03</small>
              <h2>Summer Campaign Film</h2>
              <progress value="65" max="100" />
              {["done", "doing", "open"].map((x, i) => (
                <div className="row" key={x}>
                  <b>
                    {
                      [
                        T("Storyboard", "لوحة القصة"),
                        T("Final cut", "المونتاج"),
                        T("Client review", "مراجعة العميل"),
                      ][i]
                    }
                  </b>
                  <em>{labels[x]}</em>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
      <p>
        {T(
          "Portfolio demo · Fictional data · No real purchases or emails",
          "تجربة توضيحية ببيانات افتراضية دون شراء أو إرسال رسائل فعلية",
        )}
      </p>
    </main>
  );
}
function Pricing() {
  const [n, set] = useState(3);
  return (
    <section>
      <label>
        {T("Planners", "المخططون")} · {n}
        <input
          type="range"
          min="1"
          max="15"
          value={n}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <h2>
        {n === 1 ? "Solo" : "Team"} · ${n === 1 ? 9 : 19 * n}{" "}
        {T("per month", "شهرياً")}
      </h2>
      <a href="/login">{T("Try the demo", "جرّب الآن")}</a>
    </section>
  );
}
function App({ initial }) {
  const [d, set] = useState(initial),
    [notice, say] = useState(""),
    [stale, setStale] = useState(false),
    [compareId, compare] = useState(""),
    [menu, show] = useState(false),
    [filters, filter] = useState({}),
    [point, pin] = useState(null);
  const team = d.team;
  const projects = d.projects;
  const client = portal ? params.get("client") || d.clients[0].id : null;
  const visible = projects.filter((p) => !portal || p.client === client);
  const p = find(visible, params.get("project") || params.get("id"));
  const portalURL = (k, id = "", extra = "", c = client) =>
    "/portal/portal-" + k + "?client=" + c + (id ? "&id=" + id : "") + extra;
  const go = (obj, k = "project") =>
    portal ? portalURL(k, obj.id) : projectURL(obj.id, k);
  const audience = portal ? portalURL("projects") : base("dashboard");
  const customer = find(d.clients, client);
  const canSee = (x) => visible.some((v) => v.id === x.project);
  const reviews = d.reviews.filter(canSee);
  const open = reviews.filter((r) => r.versions.at(-1).status === "open");
  const mine = d.tasks.filter((x) => x.owner === team[0].id);
  const events = d.events.filter(
    (e) =>
      !portal ||
      (visible.some((v) => v.id === e.project) &&
        ["review", "changes", "approved", "update"].includes(e.action)),
  );
  const fmt = (v) =>
    v
      ? new Intl.DateTimeFormat(T("en-GB", "ar-EG"), {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(v))
      : "—";
  const today = date(0, d.zone);
  const time = (v) => (
    <time className={v && v < today ? "late" : ""}>{fmt(v)}</time>
  );
  const projectName = (id) => find(projects, id)?.name;
  const person = (id) => find(team, id)?.name;
  async function run(action, input = {}) {
    try {
      if (action === "review") {
        const file = input.file;
        if (
          !file?.size ||
          file.size > 5000000 ||
          !["image/png", "image/jpeg", "image/webp"].includes(file.type)
        )
          throw Error("file");
        try {
          (await createImageBitmap(file)).close();
        } catch {
          throw Error("file");
        }
        input.file = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }
      const next = await transact(d, action, input, client);
      if (action === "reset") {
        location.href = base("dashboard");
        return;
      }
      if (action === "review" && input.review) {
        const item = find(next.reviews, input.review);
        const uri = new URL(location.href);
        uri.searchParams.set("version", item.versions.at(-1).id);
        window.history.replaceState(null, "", uri);
        params.set("version", item.versions.at(-1).id);
      }
      set(next);
      pin(null);
      say(T("Saved", "تم الحفظ"));
      return true;
    } catch (e) {
      if (e.message === "stale") {
        setStale(true);
        say("");
        return false;
      }
      say(
        e.message === "file"
          ? T(
              "Choose a valid PNG, JPEG or WebP up to 5 MB",
              "اختر صورة سليمة لا تتجاوز 5 ميجابايت",
            )
          : e.message === "pending"
            ? T(
                "Finish pending reviews before completing the project.",
                "أنهِ المراجعات المعلّقة قبل إكمال المشروع.",
              )
            : T(
                "Could not save. Check the fields and browser storage.",
                "تعذر الحفظ. تحقق من الحقول ومساحة التخزين.",
              ),
      );
      return false;
    }
  }
  function pick(key, label, list) {
    return (
      <label>
        {label}
        <select
          value={filters[key] || ""}
          onChange={(e) => filter({ ...filters, [key]: e.target.value })}
        >
          <option value="">{all}</option>
          {list.map((x) => (
            <option key={x.id || x} value={x.id || x}>
              {x.name || labels[x]}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const query = (
    <label>
      {search}
      <input
        type="search"
        value={filters.q || ""}
        onChange={(e) => filter({ ...filters, q: e.target.value })}
      />
    </label>
  );
  const matches = (x) =>
    x.name.toLowerCase().includes((filters.q || "").trim().toLowerCase()) &&
    ["client", "status", "priority", "project"].every(
      (k) => !filters[k] || x[k] === filters[k],
    );
  function cards(rows, grid = false) {
    return rows.length ? (
      <div className={grid ? "cards" : "stack"}>{rows}</div>
    ) : (
      <p>{empty}</p>
    );
  }
  function projectCards(list) {
    return cards(
      list.map((o) => {
        const s = stats(d, o.id);
        return (
          <a className="panel" key={o.id} href={go(o)}>
            <div className="row">
              <b dir="auto">{o.name}</b>
              <em>{labels[o.status]}</em>
            </div>
            <div className="row">
              <small>
                {find(d.clients, o.client)?.name} · {s.done}/{s.total}{" "}
                {labels.tasks}
              </small>
              {time(o.due)}
            </div>
            <progress max="100" value={s.progress} />
            <small>{s.progress}%</small>
          </a>
        );
      }),
      filters.grid,
    );
  }
  function taskRows(list) {
    return cards(
      list.map((t) => (
        <section key={t.id} className="row">
          <div>
            <a href={projectURL(t.project, "task", "&taskId=" + t.id)}>
              {t.name}
            </a>
            <small>
              {projectName(t.project)} · {person(t.owner)} ·{" "}
              {labels[t.priority]}
            </small>
          </div>
          {time(t.due)}
          <select
            aria-label={labels.status + " " + t.name}
            value={t.status}
            onChange={(e) =>
              run("move", {
                task: t.id,
                project: t.project,
                status: e.target.value,
              })
            }
          >
            {["todo", "doing", "done", "blocked"].map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </section>
      )),
    );
  }
  function reviewRows(list) {
    return cards(
      list.map((r) => {
        const v = r.versions.at(-1);
        return (
          <a
            className="panel"
            key={r.id}
            href={
              go(find(visible, r.project), "review") +
              "&review=" +
              r.id +
              "&version=" +
              v.id
            }
          >
            <b>
              {r.name} · v{v.number}
            </b>
            <small>{projectName(r.project)}</small>
            <div className="row">
              <em>{labels[v.status]}</em>
              {time(v.due)}
            </div>
          </a>
        );
      }),
    );
  }
  function history(list) {
    return cards(
      list.map((e) => (
        <div className="line" key={e.id}>
          <small>
            {new Date(e.time).toLocaleString(T("en-GB", "ar-EG"), {
              timeZone: d.zone,
            })}
          </small>
          {labels[e.action]} · <bdi>{e.name}</bdi>
        </div>
      )),
    );
  }
  const newProject = (
    <details open={location.hash === "#new"}>
      <summary>{add}</summary>
      <Form
        run={run}
        action="project"
        button={T("Create project", "إنشاء المشروع")}
      >
        {field("name", T("Project name", "اسم المشروع"))}
        {select("client", labels.client, d.clients)}
        {select("manager", T("Manager", "المدير"), team)}
        {field(
          "milestone",
          labels.milestone,
          "text",
          T("Final delivery", "التسليم النهائي"),
        )}
        {field("due", due, "date", date(7, d.zone))}
      </Form>
    </details>
  );
  const workMenu = [
    "dashboard",
    "projects",
    "my-tasks",
    "clients",
    "reviews",
    "documents",
    "reports",
    "team",
    "audit",
    "settings",
  ];
  const clientMenu = [
    "projects",
    "deliverables",
    "updates",
    "notifications",
    "account",
  ];
  const missing = (
    <section>
      {T("Item unavailable.", "العنصر غير متاح.")}{" "}
      <a href={audience}>{T("Return", "عودة")}</a>
    </section>
  );
  const filteredReviews = reviews.filter((x) =>
    matches({ ...x, status: x.versions.at(-1).status }),
  );
  function upload(r) {
    if (p.status === "done" || stale) return null;
    return (
      <details>
        <summary>
          {r
            ? T("Upload revision", "رفع نسخة معدّلة")
            : T("Send for review", "إرسال للمراجعة")}
        </summary>
        <Form
          run={run}
          action="review"
          extra={{
            project: p.id,
            review: r?.id,
            version: r?.versions.at(-1).id,
          }}
        >
          {!r && field("name", T("Deliverable name", "اسم التسليم"))}
          {field("due", due, "date", p.due)}
          <label>
            {T("Image · up to 5 MB", "صورة حتى 5 ميجابايت")}
            <input
              name="file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              required
            />
          </label>
        </Form>
      </details>
    );
  }
  function proof() {
    const r = reviews.find(
      (r) => r.project === p.id && r.id === params.get("review"),
    );
    if (!r) return missing;
    const latest = r.versions.at(-1);
    const v = params.has("version")
      ? find(r.versions, params.get("version"))
      : latest;
    if (!v) return missing;
    const live =
      !stale &&
      p.status !== "done" &&
      v.id === latest.id &&
      v.status === "open";
    const earlier = r.versions.filter((u) => u.number < v.number);
    const previous = find(earlier, compareId);
    const extra = { project: p.id, review: r.id, version: v.id };
    function renderVersion(v, editable, caption) {
      const notes = visibleNotes(v, portal);
      return (
        <div key={v.id} className="revision">
          {caption && (
            <h3>
              {caption} · v{v.number}
            </h3>
          )}
          <div
            className="proof"
            data-editable={editable}
            dir="ltr"
            onClick={(e) => {
              if (editable) {
                const b = e.currentTarget.getBoundingClientRect();
                pin({
                  x: (e.clientX - b.left) / b.width,
                  y: (e.clientY - b.top) / b.height,
                });
              }
            }}
          >
            {v.sample ? (
              <div
                className="art"
                style={{ filter: "hue-rotate(" + v.number * 35 + "deg)" }}
              >
                {r.name}
                <br />0{v.number}
              </div>
            ) : (
              <img src={v.file} alt={r.name + " · v" + v.number} />
            )}
            {[...notes, ...(editable && point ? [point] : [])].map((n, i) => (
              <i
                key={i}
                style={{ left: n.x * 100 + "%", top: n.y * 100 + "%" }}
              >
                {i + 1}
              </i>
            ))}
          </div>
          {notes.map((n, i) => (
            <p key={i}>
              {i + 1} · {n.client ? labels.client : labels.team}
              {n.visibility === "internal" && (
                <strong> · {T("Team only", "للفريق فقط")}</strong>
              )}{" "}
              — <bdi>{n.text}</bdi>
            </p>
          ))}
          {v.decided && (
            <section>
              {labels[v.status]} · {find(d.clients, v.client)?.name} ·{" "}
              {new Date(v.decided).toLocaleString(T("en-GB", "ar-EG"), {
                timeZone: d.zone,
              })}
              <p>{v.reason}</p>
            </section>
          )}
        </div>
      );
    }
    return (
      <>
        <h2>
          {r.name} · v{v.number}
        </h2>
        <div className="row">
          {r.versions.map((u) => (
            <a
              href={go(p, "review") + "&review=" + r.id + "&version=" + u.id}
              key={u.id}
            >
              v{u.number} · {labels[u.status]}
            </a>
          ))}
        </div>
        <p>
          {labels[v.status]} · {due} {time(v.due)}
        </p>
        {p.status === "done" && (
          <p>
            {T("Completed project · Read only", "المشروع مكتمل · للقراءة فقط")}
          </p>
        )}
        {earlier.length > 0 && (
          <div className="row">
            <button
              aria-pressed={!!previous}
              onClick={() => compare(previous ? "" : earlier.at(-1).id)}
            >
              {previous
                ? T("Close comparison", "إغلاق المقارنة")
                : T("Compare versions", "مقارنة النسخ")}
            </button>
            {previous && (
              <label>
                {T("Compare with", "قارن مع")}
                <select
                  value={previous.id}
                  onChange={(e) => compare(e.target.value)}
                >
                  {earlier.map((u) => (
                    <option key={u.id} value={u.id}>
                      v{u.number}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        <div className={previous ? "comparison" : ""}>
          {previous &&
            renderVersion(
              previous,
              false,
              T("Earlier · Read only", "نسخة سابقة · للقراءة فقط"),
            )}
          {renderVersion(
            v,
            live,
            previous ? T("Selected", "النسخة المختارة") : "",
          )}
        </div>
        {live && (
          <>
            <p>
              {T(
                "Tap the image to place a pin, or leave a note at the center.",
                "اضغط على الصورة لتحديد موضع الملاحظة أو اتركها في المنتصف.",
              )}
            </p>
            <Form
              run={run}
              action="pin"
              extra={{ ...extra, ...(point || { x: 0.5, y: 0.5 }) }}
              button={T("Add note", "إضافة ملاحظة")}
            >
              {field("name", labels.pin)}
              {!portal && (
                <label>
                  {T("Visible to", "مَن يرى الملاحظة؟")}
                  <select name="visibility" defaultValue="shared">
                    <option value="shared">
                      {T("Team and client", "الفريق والعميل")}
                    </option>
                    <option value="internal">
                      {T("Team only", "الفريق فقط")}
                    </option>
                  </select>
                </label>
              )}
            </Form>
          </>
        )}
        {portal && live && (
          <section>
            <Form
              action="changes"
              run={run}
              extra={extra}
              button={T("Request changes", "طلب تعديلات")}
            >
              {field(
                "name",
                T("Revision instructions", "التعديلات المطلوبة"),
                "text",
                "",
                !v.notes.some((n) => n.client),
              )}
            </Form>
            <button
              className="dark"
              onClick={() =>
                confirm(
                  T(
                    "Approve this exact version?",
                    "اعتماد هذه النسخة تحديداً؟",
                  ) +
                    " v" +
                    v.number,
                ) && run("approved", extra)
              }
            >
              {T("Approve version", "اعتماد النسخة")} {v.number}
            </button>
          </section>
        )}
        {!portal && v === latest && v.status === "changes" && upload(r)}
        {!portal && (
          <a
            className="btn dark"
            href={portalURL(
              "review",
              p.id,
              "&review=" + r.id + "&version=" + v.id,
              p.client,
            )}
          >
            {T("View as client", "عرض كعميل")}
          </a>
        )}
        {portal && (
          <a
            className="btn"
            href={projectURL(
              p.id,
              "review",
              "&review=" + r.id + "&version=" + v.id,
            )}
          >
            {T("Return to team", "العودة للفريق")}
          </a>
        )}
      </>
    );
  }
  function project() {
    if (!p) return missing;
    const tasks = d.tasks.filter((t) => t.project === p.id),
      rs = reviews.filter((r) => r.project === p.id);
    const tabs = portal
      ? ["project", "deliverables"]
      : [
          "project",
          "tasks",
          "milestones",
          "files",
          "deliverables",
          "access",
          "discussions",
          "activity",
        ];
    const extra = { project: p.id };
    const updates = (
      <>
        <h2>{labels.updates}</h2>
        {!portal && (
          <Form run={run} action="update" extra={extra}>
            {field("name", labels.update)}
          </Form>
        )}
        {cards(p.updates.map((x, i) => <p key={i}>{x}</p>))}
      </>
    );
    const milestone = (
      <section>
        <b>{p.milestone}</b> · {time(p.due)}
      </section>
    );
    function body() {
      if (page === "review") return proof();
      if (page === "project")
        return (
          <>
            {milestone}
            {!portal && (
              <>
                <Form run={run} action="status" extra={extra}>
                  {select(
                    "status",
                    labels.status,
                    ["planned", "active", "done"],
                    p.status,
                  )}
                </Form>
                <h2>{labels.tasks}</h2>
                {taskRows(tasks)}
              </>
            )}
            <h2>{labels.deliverables}</h2>
            {!portal && upload()}
            {reviewRows(rs)}
            {updates}
          </>
        );
      if (page === "deliverables" || page === "files")
        return (
          <>
            {!portal && upload()}
            {reviewRows(rs)}
          </>
        );
      if (portal) return missing;
      if (page === "tasks")
        return (
          <>
            <details>
              <summary>{T("New task", "مهمة جديدة")}</summary>
              <Form run={run} action="task" extra={extra}>
                {field("name", labels.task)}
                {select("owner", T("Assigned to", "المسؤول"), team)}
                {select("priority", T("Priority", "الأولوية"), [
                  "normal",
                  "high",
                  "low",
                ])}
                {field("due", due, "date", p.due, false)}
              </Form>
            </details>
            {taskRows(tasks)}
          </>
        );
      if (page === "task") {
        const t = find(tasks, params.get("taskId"));
        if (!t) return missing;
        const keys = { ...extra, task: t.id };
        return (
          <>
            {taskRows([t])}
            <Form run={run} action="assign" extra={keys}>
              {select("owner", labels.assign, team, t.owner)}
            </Form>
            {t.checks.map((c) => (
              <label key={c.id}>
                <input
                  type="checkbox"
                  checked={c.done}
                  onChange={() => run("toggle", { ...keys, check: c.id })}
                />
                {c.name}
              </label>
            ))}
            <Form run={run} action="check" extra={keys}>
              {field("name", labels.check)}
            </Form>
          </>
        );
      }
      if (page === "access")
        return (
          <section>
            {p.members.map((id) => (
              <p key={id}>
                {person(id)}{" "}
                {id === p.manager ? "· " + T("Manager", "المدير") : ""}
              </p>
            ))}
            <Form run={run} action="access" extra={extra}>
              {select("member", labels.member, team)}
            </Form>
          </section>
        );
      if (page === "milestones")
        return (
          <>
            {milestone}
            <Form run={run} action="milestone" extra={extra}>
              {field("name", labels.milestone, "text", p.milestone)}
              {field("due", due, "date", p.due)}
            </Form>
          </>
        );
      if (page === "activity")
        return history(events.filter((x) => x.project === p.id));
      if (page === "discussions")
        return (
          <>
            <Form run={run} action="message" extra={extra}>
              {field("name", labels.message)}
            </Form>
            {cards(p.messages.map((m, i) => <section key={i}>{m}</section>))}
          </>
        );
      return missing;
    }
    return (
      <>
        <small>{find(d.clients, p.client)?.name}</small>
        <h1>{p.name}</h1>
        <nav className="tabs">
          {tabs.map((k) => (
            <a
              key={k}
              aria-current={page === k ? "page" : undefined}
              href={go(p, k)}
            >
              {labels[k]}
            </a>
          ))}
        </nav>
        {body()}
      </>
    );
  }
  function workspace() {
    if (portal && !customer) return missing;
    if (path.startsWith("/project/") || (portal && p)) return project();
    if (portal && params.has("id") && !p) return missing;
    if (page === "projects")
      return (
        <>
          {!portal && newProject}
          <div className="filters">
            {query}
            {!portal && pick("client", labels.client, d.clients)}
            {pick("status", labels.status, ["planned", "active", "done"])}
            <button
              aria-pressed={!!filters.grid}
              onClick={() => filter({ ...filters, grid: !filters.grid })}
            >
              {filters.grid ? T("List", "قائمة") : T("Grid", "شبكة")}
            </button>
          </div>
          {projectCards(visible.filter(matches))}
        </>
      );
    if (page === "reviews" || page === "deliverables")
      return (
        <>
          <div className="filters">
            {pick("project", labels.project, visible)}
            {pick("status", labels.status, ["open", "approved", "changes"])}
          </div>
          {reviewRows(filteredReviews)}
        </>
      );
    if (page === "notifications")
      return (
        <>
          {!portal && (
            <button onClick={() => run("read")}>
              {T("Mark all as read", "تحديد الكل كمقروء")}
            </button>
          )}
          {history(events.filter((e) => portal || !e.read))}
        </>
      );
    if (portal) {
      if (page === "updates")
        return cards(
          visible.flatMap((o) =>
            o.updates.map((text, i) => (
              <section key={o.id + i}>
                <b>{o.name}</b>
                <p>{text}</p>
              </section>
            )),
          ),
        );
      return page === "account" ? (
        <section>
          {customer.name} · {customer.contact}
        </section>
      ) : (
        missing
      );
    }
    if (
      page === "dashboard" ||
      page === "login" ||
      page === "loading" ||
      page === "onboarding"
    )
      return (
        <>
          <div className="row">
            <h1>
              {T("Welcome,", "مرحباً،")} {team[0].name}
            </h1>
            <a className="btn lime" href={base("projects") + "#new"}>
              {add}
            </a>
          </div>
          <div className="layout">
            <div>
              <h2>{T("Upcoming milestones", "المراحل القادمة")}</h2>
              <div className="timeline">
                {visible
                  .filter((x) => x.status !== "done" && x.due >= today)
                  .sort((a, b) => a.due.localeCompare(b.due))
                  .slice(0, 4)
                  .map((o) => (
                    <a key={o.id} href={go(o, "milestones")}>
                      {o.milestone}
                      <small>{fmt(o.due)}</small>
                    </a>
                  ))}
              </div>
              <h2>
                {labels["my-tasks"]} · {mine.length}
              </h2>
              {taskRows(mine)}
              <h2>{labels.projects}</h2>
              {projectCards(visible)}
            </div>
            <div>
              <section className="dark">
                <h2>
                  {labels.open} · {open.length}
                </h2>
                {reviewRows(open)}
              </section>
              <h2>{labels.activity}</h2>
              {history(events.slice(0, 5))}
            </div>
          </div>
        </>
      );
    if (page === "my-tasks")
      return (
        <>
          <div className="filters">
            {pick("status", labels.status, [
              "todo",
              "doing",
              "done",
              "blocked",
            ])}
            {pick("priority", T("Priority", "الأولوية"), [
              "normal",
              "high",
              "low",
            ])}
            {pick("project", labels.project, projects)}
          </div>
          {taskRows(mine.filter(matches))}
        </>
      );
    if (page === "clients")
      return (
        <>
          <details>
            <summary>{T("New client", "عميل جديد")}</summary>
            <Form run={run} action="client">
              {field("name", labels.client)}
              {field("contact", T("Contact", "جهة الاتصال"))}
            </Form>
          </details>
          {cards(
            d.clients.map((c) => (
              <a
                className="panel"
                href={base("client") + "?id=" + c.id}
                key={c.id}
              >
                {c.name}
                <small>{c.contact}</small>
              </a>
            )),
            true,
          )}
        </>
      );
    if (page === "client") {
      const c = find(d.clients, params.get("id"));
      return c ? (
        <>
          <h2>
            {c.name} · {c.contact}
          </h2>
          {projectCards(projects.filter((o) => o.client === c.id))}
          <a href={portalURL("projects", "", "", c.id)}>
            {T("View as client", "عرض كعميل")}
          </a>
        </>
      ) : (
        missing
      );
    }
    if (page === "documents")
      return (
        <>
          <details>
            <summary>{T("New document", "مستند جديد")}</summary>
            <Form run={run} action="document">
              {field("name", labels.document)}
              {select("project", labels.project, projects)}
              <textarea name="text" aria-label={labels.document} />
            </Form>
          </details>
          {query}
          {cards(
            d.docs.filter(matches).map((doc) => (
              <a
                className="panel"
                key={doc.id}
                href={
                  base("document") +
                  "?id=" +
                  doc.id +
                  "&projectId=" +
                  doc.project
                }
              >
                {doc.name}
                <small>{projectName(doc.project)}</small>
              </a>
            )),
          )}
        </>
      );
    if (page === "document") {
      const doc = find(d.docs, params.get("id"));
      return doc ? (
        <Form
          run={run}
          action="document"
          reset={false}
          extra={{ doc: doc.id, project: doc.project }}
        >
          {field("name", labels.document, "text", doc.name)}
          <textarea
            rows="10"
            aria-label={labels.document}
            name="text"
            defaultValue={doc.text}
          />
        </Form>
      ) : (
        missing
      );
    }
    if (page === "team")
      return (
        <>
          {cards(
            team.map((m) => (
              <section key={m.id}>
                {m.name}
                <small>
                  {d.tasks.filter((t) => t.owner === m.id).length} ·{" "}
                  {labels.tasks}
                </small>
              </section>
            )),
            true,
          )}
          <Form action="member" run={run}>
            {field("name", T("New demo member", "عضو تجريبي جديد"))}
          </Form>
        </>
      );
    if (page === "audit") return history(events);
    if (page === "settings")
      return (
        <>
          <Form run={run} action="settings" reset={false}>
            {field("name", T("Company", "الشركة"), "text", d.org)}
            {select(
              "zone",
              T("Time zone", "المنطقة الزمنية"),
              [
                "Africa/Cairo",
                "UTC",
                "Europe/London",
                "Asia/Dubai",
                "America/New_York",
              ],
              d.zone,
            )}
          </Form>
          <button
            onClick={() =>
              confirm(
                T("Reset all demo changes?", "مسح جميع تغييرات التجربة؟"),
              ) && run("reset")
            }
          >
            {T("Reset demo", "إعادة ضبط التجربة")}
          </button>
        </>
      );
    if (page === "account")
      return (
        <Form action="profile" run={run} reset={false}>
          {field("name", labels.profile, "text", team[0].name)}
        </Form>
      );
    if (page === "reports") {
      const rows = projects.filter(
        (o) =>
          (!filters.project || filters.project === o.id) &&
          (!filters.from || o.due >= filters.from) &&
          (!filters.to || o.due <= filters.to),
      );
      return (
        <>
          <div className="filters">
            {pick("project", labels.project, projects)}
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from"
                  ? T("Due from", "التسليم من")
                  : T("Due through", "التسليم حتى")}
                <input
                  type="date"
                  onChange={(e) => filter({ ...filters, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <h2>
            {labels.open} · {rows.reduce((n, o) => n + stats(d, o.id).open, 0)}
          </h2>
          {projectCards(rows)}
        </>
      );
    }
    return missing;
  }
  const keys = portal ? clientMenu : workMenu;
  const dashboard = ["dashboard", "login", "loading", "onboarding"].includes(
    page,
  );
  return (
    <div className="shell">
      <aside className={menu ? "expanded" : ""}>
        {logo}
        <button
          className="menu"
          aria-expanded={menu}
          onClick={() => show(!menu)}
        >
          {T("Menu", "القائمة")} ☰
        </button>
        <nav>
          {keys.map((k) => (
            <a
              key={k}
              aria-current={
                page === k || (dashboard && k === "dashboard")
                  ? "page"
                  : undefined
              }
              href={portal ? portalURL(k) : base(k)}
            >
              {labels[k]}
            </a>
          ))}
        </nav>
      </aside>
      <main>
        <header>
          <small>
            {T("Browser demo", "تجربة محلية")} ·{" "}
            {portal ? customer?.name : d.org}
          </small>
          {lang}
          <a
            href={
              portal
                ? base("dashboard")
                : portalURL("projects", "", "", p?.client || d.clients[0].id)
            }
          >
            {portal ? labels.team : T("Client portal", "بوابة العميل")}
          </a>
          {!portal && (
            <a href={base("notifications")}>
              {labels.notifications} ({events.filter((e) => !e.read).length})
            </a>
          )}
          <a href={portal ? portalURL("account") : base("account")}>
            {labels.account}
          </a>
          <a href="/">{T("Exit demo", "خروج")}</a>
        </header>
        {portal && (
          <label>
            {T("Preview as", "معاينة باسم")}
            <select
              value={client}
              onChange={(e) =>
                (location.href = portalURL("projects", "", "", e.target.value))
              }
            >
              {d.clients.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {stale && (
          <div role="alert" className="notice conflict">
            {T(
              "This workspace changed in another tab. Your action was not saved.",
              "اتغيّرت البيانات في تبويب آخر. لم يُحفظ التعديل.",
            )}
            <button onClick={() => location.reload()}>
              {T("Reload latest", "تحميل آخر تحديث")}
            </button>
          </div>
        )}
        {notice && (
          <button className="notice" role="status" onClick={() => say("")}>
            {notice} ×
          </button>
        )}
        {!dashboard && !path.startsWith("/project/") && !(portal && p) && (
          <h1>{labels[page]}</h1>
        )}
        {workspace()}
      </main>
    </div>
  );
}
document.title =
  (labels[page] ||
    { login: labels.dashboard, pricing: T("Pricing", "الأسعار") }[page] ||
    T("Creative project delivery", "إدارة المشاريع الإبداعية")) +
  " · DevWorkspace";
const root = createRoot(document.querySelector("#root"));
if (["", "index", "pricing"].includes(page)) root.render(<Intro />);
else if (
  [
    "register",
    "invitation",
    "forgot-password",
    "reset-password",
    "404",
  ].includes(page)
)
  root.render(
    <main>
      {logo}
      {lang}
      <h1>
        {page === "404" ? "404" : T("No account required", "لا تحتاج إلى حساب")}
      </h1>
      <a href="/login">{T("Open demo", "افتح التجربة")}</a>
    </main>,
  );
else
  transact()
    .then((initial) => root.render(<App initial={initial} />))
    .catch(() =>
      root.render(
        <p>
          {T(
            "Enable browser storage and reload.",
            "فعّل تخزين المتصفح وأعد التحميل.",
          )}
        </p>,
      ),
    );
