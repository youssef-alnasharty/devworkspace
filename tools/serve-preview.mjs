// Run the prebuilt portfolio preview with Node alone. Serve only the Vite preview bundle.
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
const dist = new URL("../frontend/dist/", import.meta.url);
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
};
const files = new Map();
for (const file of readdirSync(dist, { recursive: true })) {
  const name = file.replaceAll("\\", "/");
  if (
    !/^(?:(?:workspace|project|portal)\/)?[\w-]+\.html$|^assets\/preview-[\w-]+\.(js|css)$/.test(
      name,
    )
  )
    continue;
  files.set("/" + name, {
    body: readFileSync(new URL(name, dist)),
    type: types[extname(name)],
  });
}
if (
  ![...files.keys()].some(
    (name) => name.startsWith("/assets/preview-") && name.endsWith(".js"),
  )
) {
  throw new Error("Build the portfolio preview with DW_PREVIEW=1 first.");
}
const host = "127.0.0.1";
const port = 5200;
createServer((req, res) => {
  const path = req.url.split("?")[0];
  const entry = files.get(
    path === "/" ? "/index.html" : extname(path) ? path : path + ".html",
  );
  if (
    req.headers.host !== host + ":" + port ||
    !entry ||
    !["GET", "HEAD"].includes(req.method)
  ) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": entry.type + "; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : entry.body);
}).listen(port, host, () =>
  console.log("Open http://127.0.0.1:5200/login · Ctrl+C to stop"),
);
