// 시험용 서버: 저장소 파일 + Firebase REST 흉내 (GET/PUT /rooms/이름.json)
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.resolve(__dirname, ".."), db = new Map();
module.exports = { db, start: (port) => new Promise((ok) => { const s = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]), m = p.match(/^\/rooms\/([\w-]+)\.json$/);
  if (m) {
    r.setHeader("content-type", "application/json");
    if (q.method === "PUT") { let b = ""; q.on("data", (c) => b += c).on("end", () => { db.set(m[1], JSON.parse(b)); r.end(b); }); return; }
    return r.end(JSON.stringify(db.get(m[1]) ?? null));
  }
  const f = path.join(root, p === "/" ? "index.html" : p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", f.endsWith(".html") ? "text/html" : "application/octet-stream"); fs.createReadStream(f).pipe(r);
}).listen(port, () => ok(s)); }) };
