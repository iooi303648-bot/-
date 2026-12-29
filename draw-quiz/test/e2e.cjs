// 여러 기기 화면 검사: node draw-quiz/test/e2e.cjs
// 먼저 테스트용 연결 서버를 켜 둬요: node last-card/test/fake/server.js 8091
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");
const ROOT = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });
const URL_ = "http://local.test/draw-quiz/";
const FAKE = "http://localhost:8091";
const fake = (n) => fs.readFileSync(path.join(ROOT, "last-card/test/fake", n), "utf8");
const log = (...a) => console.log("•", ...a);
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WAIT = { timeout: 60000 };

async function newPlayer(browser, ctx) {
  ctx = ctx || await browser.newContext({ viewport: { width: 1366, height: 650 } });
  await ctx.route("http://local.test/**", (route) => {
    let file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
    if (file.endsWith("/")) file += "index.html";
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".txt": "text/plain" }[path.extname(file)] || "application/octet-stream";
    route.fulfill({ status: 200, contentType: type + "; charset=utf-8", body: fs.readFileSync(file) });
  });
  await ctx.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: fake(route.request().url().includes("database") ? "firebase-database.js" : "firebase-app.js")
    // 브라우저는 주소 하나에 6개까지만 이어요. 진짜 Firebase는 연결 하나로 다 하니까, 테스트에서만 주소를 나눠요.
    .replace("new EventSource(`${BASE}", "new EventSource(`http://s${Math.random().toString(36).slice(2)}.localhost:8091") }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_|fonts|404/.test(m.text())) errors.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  await page.goto(URL_);
  await page.waitForSelector("#mode-badge.online", { state: "attached", ...WAIT });
  return { ctx, page };
}
async function getRoom(code) {
  const r = await (await fetch(`${FAKE}/get?path=rooms/dq-${code}`)).json();
  return r.value ? JSON.parse(r.value.s) : null;
}
const waitFor = async (code, ok, what) => { for (let i = 0; i < 100; i++) { const s = await getRoom(code); if (s && ok(s)) return s; await sleep(100); } { const s = await getRoom(code); throw new Error(`${what} 안 됨 ` + JSON.stringify({ phase: s.phase, why: s.why, solved: s.solved, chat: s.chat, inked: s.inked, at: s.at, left: s.players.map((p) => [p.name, p.left]) })); }; };
const hurry = (page) => page.evaluate(() => __dq.net.update(__dq.code, (s) => { s.inked = true; s.phaseStart = __dq.net.now() - 200000; return s; }));
const hash = (page) => page.evaluate(() => { const c = __dq.board.canvas, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
// 펜·손가락 흉내 (진짜 포인터 이벤트를 만들어요)
const pointer = (page, type, pts, id, { end = true } = {}) => page.evaluate(([type, pts, id, end]) => {
  const c = document.querySelector("#board"), r = c.getBoundingClientRect(), k = r.width / 760;
  const fire = (n, [x, y], buttons) => c.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: id, pointerType: type, clientX: r.left + x * k, clientY: r.top + y * k, button: 0, buttons, pressure: 0.5 }));
  fire("pointerdown", pts[0], 1); pts.slice(1).forEach((p) => fire("pointermove", p, 1)); if (end) fire("pointerup", pts[pts.length - 1], 0);
}, [type, pts, id, end]);

(async () => {
  const browser = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  const A = await newPlayer(browser), B = await newPlayer(browser), C = await newPlayer(browser);
  const byName = { 하늘: A, 바다: B, 구름: C };
  await A.page.fill("#name", "하늘"); await A.page.click("#create"); await A.page.waitForSelector("#lobby:not(.hidden)");
  const code = await A.page.evaluate(() => __dq.code);
  for (const n of ["바다", "구름"]) { const p = byName[n].page; await p.fill("#name", n); await p.click(`[data-room="${code}"]`); await p.waitForSelector("#lobby:not(.hidden)"); }
  await A.page.click("#set-finish button:nth-child(2)");
  await B.page.waitForFunction(() => document.querySelector("#set-finish [aria-pressed=true]").textContent === "모두 맞히면");
  assert.ok(await B.page.isDisabled("#set-finish button"));
  await B.page.fill("#lobby-form input", "안녕 시발"); await B.page.press("#lobby-form input", "Enter");
  await A.page.waitForFunction(() => document.querySelector("#lobby-chat-list").textContent.includes("안녕 **"));
  await A.page.screenshot({ path: `${OUT}/e2e-1-lobby.png` });
  log("방 목록, 규칙은 방장만, 비속어 가리기", code);

  await A.page.click("#start");
  let s = await waitFor(code, (x) => x.phase === "pick", "시작");
  const roles = (s) => { const d = s.players.find((p) => p.id === s.order[s.at]); return { D: byName[d.name], G: s.players.filter((p) => p !== d && !p.left).map((p) => byName[p.name]) }; };
  let { D, G } = roles(s);
  for (const P of [A, B, C]) await P.page.click("#order", { timeout: 2000 }).catch(() => {});
  assert.equal(await G[0].page.locator("[data-pick]").count(), 0, "다른 친구에게 후보가 보임");
  const w0 = await D.page.locator("[data-pick='1']").evaluate((b) => b.firstChild.textContent);
  await D.page.click("[data-pick='1']");
  s = await waitFor(code, (x) => x.phase === "draw", "고르기");
  assert.ok(!JSON.stringify(s).includes(w0), "제시어가 방 정보에 그대로 적힘");
  await G[0].page.waitForSelector("#word i");
  assert.ok(!(await G[0].page.textContent("body")).includes(w0), "맞히는 친구 화면에 제시어가 보임");
  log("제시어는 출제자에게만 보여요");

  // 마우스: 아주 긴 선 (여러 조각으로 나뉘어요), 채우기
  const spiral = Array.from({ length: 900 }, (_, i) => [380 + Math.cos(i / 9) * (20 + i / 6), 220 + Math.sin(i / 9) * (20 + i / 6)]);
  await pointer(D.page, "pen", spiral, 5);
  // 펜을 쓰는 동안 손바닥은 무시
  const n0 = await D.page.evaluate(() => __dq.board.ops.length);
  await pointer(D.page, "touch", [[50, 50], [120, 60]], 9);
  assert.equal(await D.page.evaluate(() => __dq.board.ops.length), n0, "손바닥이 그려짐");
  await D.page.click("[data-tool=fill]"); await D.page.click("[data-c='5']");
  await pointer(D.page, "pen", [[20, 420]], 5);
  await D.page.click("[data-tool=pen]"); await D.page.click("[data-c='3']"); await pointer(D.page, "pen", [[600, 60], [700, 90], [650, 160]], 5);
  await D.page.click("#undo");
  await pointer(D.page, "pen", [[60, 60], [140, 90], [100, 160]], 5);
  await sleep(700);
  const want = await hash(D.page);
  for (const g of G) assert.equal(await hash(g.page), want, "그림이 다르게 보임");
  await G[0].page.screenshot({ path: `${OUT}/e2e-2-guess.png` });
  log("펜 그림, 긴 선, 채우기, 되돌리기가 모든 기기에서 똑같아요. 손바닥은 무시");

  // 출제자가 새로고침해도 이어서 그려요
  await D.page.reload();
  await D.page.waitForFunction(() => __dq.board?.ops.length > 3);
  await pointer(D.page, "touch", [[300, 400], [420, 410]], 3);
  await sleep(700);
  assert.equal(await hash(D.page), await hash(G[1].page), "새로고침 뒤 그림이 다름");
  // 구경하던 친구가 새로고침해도 그림이 보여요
  await G[1].page.reload(); await G[1].page.waitForFunction(() => __dq.board?.ops.length > 3); await sleep(300);
  assert.equal(await hash(G[1].page), await hash(G[0].page));
  log("새로고침해도 그림이 이어져요");

  // 정답
  await G[0].page.fill("#answer", "아무말"); await G[0].page.press("#answer", "Enter"); await sleep(700);
  await G[0].page.fill("#answer", w0 + "!"); await G[0].page.press("#answer", "Enter");
  s = await waitFor(code, (x) => x.solved.length === 1, "정답");
  await G[1].page.waitForSelector("#chat-list .ok");
  assert.ok(!(await G[1].page.textContent("body")).includes(w0), "정답이 새어 나감");
  await G[1].page.fill("#answer", w0); await G[1].page.press("#answer", "Enter");
  s = await waitFor(code, (x) => x.phase === "show", "모두 정답");
  assert.deepEqual(s.used, [w0]);
  await G[1].page.waitForFunction((w) => document.querySelector("#cover").textContent.includes(w), w0);
  await sleep(1100);
  await G[1].page.screenshot({ path: `${OUT}/e2e-3-answer.png` });
  log("정답은 다른 친구에게 안 새고, 모두 맞히면 공개돼요:", w0);

  // 다음 차례: 글자로 썼어요 신고
  await hurry(A.page); s = await waitFor(code, (x) => x.phase === "pick" && x.at === 1, "다음 차례");
  ({ D, G } = roles(s));
  await D.page.click("[data-pick='0']"); await waitFor(code, (x) => x.phase === "draw", "고르기");
  const before = s.players.map((p) => p.score);
  await pointer(D.page, "mouse", [[100, 100], [200, 200]], 1);
  for (const g of G) await g.page.click("#letters");
  s = await waitFor(code, (x) => x.phase === "show", "신고");
  assert.equal(s.why, "letters"); assert.deepEqual(s.players.map((p) => p.score), before);
  log("글자로 썼어요 신고");

  // 내보내기
  const out = s.players.find((p) => p.id !== s.hostId);
  await A.page.click(`#players [data-kick="${out.id}"]`); await byName[out.name].page.waitForSelector("#home:not(.hidden)");
  log("내보내기:", out.name);
  for (let i = 0; i < 30; i++) { s = await getRoom(code); if (s.phase === "over") break; await hurry(A.page); await sleep(350); }
  assert.equal(s.phase, "over");
  await A.page.waitForSelector("#again"); assert.ok(await A.page.locator(".gallery img").count() >= 1);
  await A.page.screenshot({ path: `${OUT}/e2e-4-final.png` });
  await A.page.click("#again"); await A.page.waitForSelector("#lobby:not(.hidden)");
  assert.ok((await getRoom(code)).used.includes(w0));
  assert.deepEqual(errors, []);
  log("최종 성적, 그림 모아 보기, 다시 하기, 화면 오류 없음");
  await browser.close();
})().catch((e) => { console.error("실패:", e, errors); process.exit(1); });
