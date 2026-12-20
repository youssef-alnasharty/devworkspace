// Public sample data only. The full application's REST API lives in backend/.
// Returning a fresh graph prevents writes from crossing visitor boundaries.
import { seed } from "../src/model.js";
export default function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const path = new URL(req.url, "http://localhost").pathname;
  if (!["/api/index", "/api/index.js", "/api/v1/preview"].includes(path))
    return res.status(404).json({ error: "NOT_FOUND" });
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "READ_ONLY" });
  }
  return res.status(200).json(seed());
}
