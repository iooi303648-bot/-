// 여러 기기 화면 검사: node paint-hide/test/e2e.cjs
// 먼저 테스트용 연결 서버를 켜 둬요: node last-card/test/fake/server.js 8091
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");
const ROOT = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });
const URL_ = "http://local.test/paint-hide/";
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
  await ctx.route("https://www.gstatic.com/firebasejs/**", (route) => route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: fake(route.request().url().includes("database") ? "firebase-database.js" : "firebase-app.js") }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_|fonts|404/.test(m.text())) errors.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  await page.goto(URL_);
  await page.waitForSelector("#mode-badge.online", { state: "attached", ...WAIT });
  return { ctx, page };
}
async function getRoom(code) {
  const r = await (await fetch(`${FAKE}/get?path=rooms/ph-${code}`)).json();
  return r.value ? JSON.parse(r.value.s) : null;
}
// 시간을 앞당겨요 (남은 시간 left 초로)
const hurry = (page, left = 0) => page.evaluate((left) => __ph.net.update(__ph.roomCode, (s) => {
  const sec = { hide: s.settings.hideSec, seek: s.settings.seekSec, result: 7 }[s.phase];
  s.phaseStart = __ph.net.now() - (sec - left) * 1000;
  return s;
}), left);
const waitPhase = async (code, phase) => { for (let i = 0; i < 100; i++) { const s = await getRoom(code); if (s.phase === phase) return s; await sleep(200); } throw new Error(`${phase} 단계로 안 넘어감`); };

(async () => {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  const A = await newPlayer(browser), B = await newPlayer(browser), C = await newPlayer(browser);
  await A.page.fill("#name", "하늘");
  await A.page.click("#create");
  await A.page.waitForSelector("#lobby:not(.hidden)");
  const code = await A.page.evaluate(() => __ph.roomCode);
  for (const [P, name] of [[B, "바다"], [C, "구름"]]) {
    await P.page.fill("#name", name);
    await P.page.waitForSelector(`[data-room="${code}"]`);
    await P.page.click(`[data-room="${code}"]`);
    await P.page.waitForSelector("#lobby:not(.hidden)");
  }
  await A.page.waitForFunction(() => document.querySelectorAll("#lobby-players li:not(.empty-seat)").length === 3);
  log("방 목록으로 3명이 모였어요", code);
  await A.page.click("#set-hide .seg-button:nth-child(2)");
  await B.page.waitForFunction(() => document.querySelector("#set-hide [aria-pressed=true]").textContent === "60초");
  assert.ok(await B.page.evaluate(() => document.querySelector("#set-hide .seg-button").disabled));
  await B.page.fill("#lobby-chat-input", "안녕 시발");
  await B.page.press("#lobby-chat-input", "Enter");
  await A.page.waitForFunction(() => document.querySelector("#lobby-chat-list .chat-text")?.textContent.includes("안녕"));
  assert.ok(!(await A.page.textContent("#lobby-chat-list")).includes("시발"));
  log("규칙은 방장만, 채팅 비속어 가리기");
  await A.page.screenshot({ path: `${OUT}/e2e-1-lobby.png` });

  await A.page.click("#start");
  const byName = { 하늘: A, 바다: B, 구름: C };
  let s = await waitPhase(code, "hide");
  const seekerP = s.players.find((p) => p.id === s.order[0]);
  const S = byName[seekerP.name], hidersP = s.players.filter((p) => p !== seekerP), [H1, H2] = hidersP.map((p) => byName[p.name]);
  for (const P of [A, B, C]) await P.page.waitForFunction(() => __ph.world && __ph.role, null, WAIT);
  await S.page.waitForSelector("#cover .count", WAIT);
  log("술래:", seekerP.name, "— 숨는 동안 화면이 가려져요");

  // 숨기: 책장 무늬를 뽑아 입고 벽에 붙기
  await H1.page.evaluate(() => Object.assign(__ph.world.me, { x: -3.9, z: -13, y: 0, yaw: Math.PI, pitch: -0.1 }));
  await sleep(800);
  await H1.page.keyboard.press("e"); await H1.page.keyboard.press("4"); await H1.page.keyboard.press("q");
  await H1.page.evaluate(() => Object.assign(__ph.world.me, { x: -3.9, z: -14.7, y: 0, yaw: 0 }));
  await H1.page.click("[data-pose=wall]");
  await sleep(500);
  const mine = await H1.page.evaluate(() => __ph.world.snapshot());
  assert.equal(typeof mine.c[1], "object", "무늬가 안 뽑힘");
  assert.equal(mine.p, "wall");
  // 술래는 숨는 동안 친구를 볼 수 없어요
  assert.equal(await S.page.evaluate(() => !!__ph.world.aimTarget(100)), false);
  // 다른 숨는 친구 화면에 같은 무늬로 보여요
  await H2.page.waitForFunction((c) => [...__ph.positions.values()].some((d) => JSON.stringify(d.c) === c), JSON.stringify(mine.c), WAIT);
  log("무늬와 자세가 다른 기기에도 똑같이 보여요");

  await hurry(A.page);
  await waitPhase(code, "seek");
  await S.page.waitForFunction(() => document.querySelector("#cover").classList.contains("hidden"), null, WAIT);
  // 너무 멀면 못 찾아요
  await S.page.evaluate(() => Object.assign(__ph.world.me, { x: -3.9, z: -8, y: 0, yaw: Math.PI, pitch: -0.05 }));
  await sleep(600);
  await S.page.keyboard.press("f");
  await sleep(1500);
  assert.equal(Object.keys((await getRoom(code)).found).length, 0, "멀리서 찾아짐");
  // 가까이 가서 찾았다!
  await S.page.evaluate(() => Object.assign(__ph.world.me, { x: -3.9, z: -12.2, y: 0, yaw: Math.PI, pitch: -0.12 }));
  await sleep(1000);
  await S.page.screenshot({ path: `${OUT}/e2e-2-seeker.png` });
  await S.page.keyboard.press("f");
  await sleep(1000);
  s = await getRoom(code);
  assert.ok(s.found[hidersP[0].id], "가까이에서 못 찾음");
  await H1.page.waitForFunction(() => __ph.role === "ghost", null, WAIT);
  log("멀면 못 찾고, 가까이 가면 찾아요. 찾힌 친구는 유령");

  // 새로고침해도 다시 들어와요
  await H2.page.reload();
  await H2.page.waitForFunction(() => __ph.role === "hider", null, WAIT);
  log("새로고침해도 다시 들어와요");

  await hurry(A.page);
  s = await waitPhase(code, "result");
  assert.equal(s.players.find((p) => p.id === hidersP[1].id).score, 3);
  assert.equal(s.players.find((p) => p.id === seekerP.id).score, 2);
  await A.page.waitForSelector("#cover.result", WAIT);
  await A.page.screenshot({ path: `${OUT}/e2e-3-result.png` });
  log("점수: 끝까지 숨음 3점, 술래 2점");

  await hurry(A.page);
  s = await waitPhase(code, "hide");
  assert.equal(s.seekerAt, 1);
  log("다음 판은 다른 술래:", s.players.find((p) => p.id === s.order[1]).name);

  // 방장이 아닌 친구 하나를 내보내요
  const out = s.players.find((p) => p.id !== s.hostId);
  await A.page.click(`[data-kick="${out.id}"]`);
  await byName[out.name].page.waitForSelector("#home:not(.hidden)", WAIT);
  log("내보내기:", out.name);

  // 끝까지
  for (let i = 0; i < 12; i++) { s = await getRoom(code); if (s.phase === "over") break; await hurry(A.page); await sleep(900); }
  assert.equal(s.phase, "over");
  await A.page.waitForSelector("#play-again", WAIT);
  await A.page.screenshot({ path: `${OUT}/e2e-4-final.png` });
  await A.page.click("#play-again");
  await A.page.waitForSelector("#lobby:not(.hidden)", WAIT);
  log("최종 성적, 다시 하기");
  assert.deepEqual(errors, []);
  log("화면 오류 없음");
  await browser.close();
})().catch((e) => { console.error("실패:", e, errors); process.exit(1); });
