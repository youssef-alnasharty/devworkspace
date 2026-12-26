// The portfolio uses a separate, private browser sandbox. No credentials or shared mutable state.
const id = () => crypto.randomUUID();
export const date = (offset = 0, zone = "Africa/Cairo") => {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: zone });
  return new Date(Date.parse(today) + offset * 86400000)
    .toISOString()
    .slice(0, 10);
};
export function seed() {
  const clients = ["Nile Beverages", "Apex Retail", "Zenith Labs"].map(
    (name, i) => ({
      id: id(),
      name,
      contact: ["Amr Fouad", "Salma Sherif", "Tarek Zaki"][i],
    }),
  );
  const team = ["Demo", "Yara", "Karim"].map((name) => ({ name, id: id() }));
  const projects = [
    "Summer Campaign Film",
    "Brand Identity Redesign",
    "Mobile Showcase 2026",
  ].map((name, i) => ({
    id: id(),
    name,
    client: clients[i].id,
    manager: team[i].id,
    due: date([8, 4, 15][i]),
    status: "active",
    milestone: ["Film delivery", "Brand review", "App launch"][i],
    members: [team[i].id],
    messages: [],
    updates: [],
  }));
  const tasks = [
    "Complete storyboard cut",
    "Finalize typography tokens",
    "Prepare app demo video",
  ].map((name, i) => ({
    name,
    id: id(),
    project: projects[i].id,
    owner: team[0].id,
    due: i === 1 ? "" : date(i === 0 ? 2 : 7),
    status: ["doing", "done", "todo"][i],
    priority: i === 1 ? "normal" : "high",
    checks: [],
  }));
  for (const [i, n] of [
    "Confirm script",
    "Prepare export",
    "Confirm brief",
  ].entries())
    tasks.push({
      id: id(),
      name: n,
      owner: team[1].id,
      status: i === 1 ? "doing" : "done",
      project: projects[i].id,
      priority: "normal",
      due: projects[i].due,
      checks: [],
    });
  const reviews = [0, 2].map((i) => ({
    id: id(),
    name: i ? "Onboarding Screen Deck" : "Master Edit Cut",
    project: projects[i].id,
    versions: Array.from({ length: i ? 2 : 3 }, (_, j) => ({
      id: id(),
      number: j + 1,
      status: j === (i ? 1 : 2) ? "open" : "changes",
      notes: [],
      due: date(i ? 8 : 4),
      sample: true,
    })),
  }));
  return {
    org: "Studio Velocity",
    zone: "Africa/Cairo",
    team,
    projects,
    clients,
    tasks,
    reviews,
    docs: projects.slice(0, 2).map((p, i) => ({
      id: id(),
      project: p.id,
      name: i ? "Campaign Media Plan" : "Brand Guidelines 2026",
      text: i
        ? "Launch channels and delivery dates."
        : "Use the approved campaign artwork and brand colors.",
    })),
    events: [
      {
        id: id(),
        project: projects[0].id,
        action: "review",
        name: reviews[0].name,
        time: Date.now(),
        read: false,
      },
    ],
    revision: 0,
  };
}
export function stats(db, project) {
  const tasks = db.tasks.filter((t) => t.project === project);
  const done = tasks.filter((t) => t.status === "done").length;
  return {
    done,
    total: tasks.length,
    progress: tasks.length ? Math.round((100 * done) / tasks.length) : 0,
    open: db.reviews.filter(
      (r) => r.project === project && r.versions.at(-1).status === "open",
    ).length,
  };
}
// Older preview notes were shared. Unknown visibility fails closed in the portal.
export function visibleNotes(version, portal) {
  return version.notes.filter(
    (note) =>
      !portal || note.visibility === undefined || note.visibility === "shared",
  );
}
export function apply(source, action, input = {}, client = null) {
  const d = structuredClone(source);
  const get = (xs, key) => xs.find((x) => x.id === key);
  const require = (value) => {
    if (!value) throw Error("invalid");
    return value;
  };
  const title = (s) =>
    require(typeof s === "string" && s.trim().length <= 140 && s.trim());
  const p = get(d.projects, input.project);
  const r = get(d.reviews, input.review);
  const task = get(d.tasks, input.task);
  let name = input.name || p?.name || "",
    project = p?.id;
  if (client)
    require(
      p &&
        p.client === client &&
        ["pin", "approved", "changes"].includes(action),
    );
  switch (action) {
    case "project":
      require(
        get(d.clients, input.client) && get(d.team, input.manager) && input.due,
      );
      project = id();
      d.projects.unshift({
        id: project,
        name: title(input.name),
        members: [input.manager],
        manager: input.manager,
        client: input.client,
        due: input.due,
        milestone: title(input.milestone),
        status: "planned",
        messages: [],
        updates: [],
      });
      break;
    case "client":
      d.clients.push({
        id: id(),
        name: title(name),
        contact: title(input.contact),
      });
      break;
    case "member":
      d.team.push({ id: id(), name: title(name) });
      break;
    case "profile":
      d.team[0].name = title(name);
      break;
    case "settings":
      date(0, input.zone);
      d.zone = input.zone;
      d.org = title(name);
      break;
    case "read":
      d.events.forEach((e) => (e.read = true));
      d.revision++;
      return d;
    case "document": {
      require(p);
      const doc = input.doc
        ? require(get(d.docs, input.doc))
        : { id: id(), project: p.id };
      require(doc.project === p.id);
      doc.name = title(name);
      doc.text = input.text;
      if (!input.doc) d.docs.unshift(doc);
      break;
    }
    case "status":
      require(p && ["planned", "active", "done"].includes(input.status));
      if (input.status === "done" && stats(d, p.id).open)
        throw Error("pending");
      p.status = input.status;
      break;
    case "milestone":
      require(p && input.due);
      p.milestone = title(name);
      p.due = input.due;
      break;
    case "access":
      require(p && get(d.team, input.member));
      p.members = [...new Set([...p.members, input.member])];
      break;
    case "message":
    case "update":
      require(p);
      p[action === "message" ? "messages" : "updates"].unshift(
        title(input.name),
      );
      break;
    case "task":
      require(p && get(d.team, input.owner));
      if (!p.members.includes(input.owner)) p.members.push(input.owner);
      d.tasks.unshift({
        id: id(),
        project: p.id,
        name: title(input.name),
        owner: input.owner,
        status: "todo",
        priority: input.priority,
        due: input.due,
        checks: [],
      });
      break;
    case "check":
    case "toggle":
    case "move":
    case "assign":
      require(task && p && task.project === p.id);
      name = task.name;
      if (action === "check")
        task.checks.push({ id: id(), name: title(input.name), done: false });
      if (action === "toggle") {
        const c = require(get(task.checks, input.check));
        c.done = !c.done;
      }
      if (action === "move") {
        require(["doing", "done", "todo", "blocked"].includes(input.status));
        task.status = input.status;
      }
      if (action === "assign") {
        require(get(d.team, input.owner));
        task.owner = input.owner;
        if (!p.members.includes(input.owner)) p.members.push(input.owner);
      }
      break;
    case "review": {
      require(
        p &&
          p.status !== "done" &&
          input.file &&
          (!input.review || r?.project === p.id),
      );
      const item = r || {
        id: id(),
        project: p.id,
        name: title(input.name),
        versions: [],
      };
      if (r)
        require(
          r.versions.at(-1).status === "changes" &&
            r.versions.at(-1).id === input.version,
        );
      item.versions.push({
        id: id(),
        file: input.file,
        number: item.versions.length + 1,
        status: "open",
        notes: [],
        due: input.due || p.due,
      });
      if (!r) d.reviews.unshift(item);
      name = item.name;
      break;
    }
    case "pin":
    case "approved":
    case "changes": {
      require(r && p && p.status !== "done" && r.project === p.id);
      const v = r.versions.at(-1);
      require(v.id === input.version && v.status === "open");
      if (action === "pin") {
        require(
          [input.x, input.y].every(
            (n) => Number.isFinite(n) && n >= 0 && n <= 1,
          ),
        );
        const visibility = input.visibility ?? "shared";
        require(
          visibility === "shared" || (!client && visibility === "internal"),
        );
        v.notes.push({
          visibility,
          x: input.x,
          y: input.y,
          text: title(input.name),
          client: !!client,
        });
      } else {
        require(client && (!input.name || title(input.name)));
        if (action === "changes")
          require(input.name || v.notes.some((n) => n.client));
        Object.assign(v, {
          status: action,
          reason: input.name,
          decided: Date.now(),
          client,
        });
      }
      name = r.name + " · v" + v.number;
      break;
    }
    default:
      throw Error("invalid");
  }
  d.events.unshift({
    id: id(),
    name,
    project,
    action,
    time: Date.now(),
    read: false,
  });
  d.revision++;
  return d;
}
