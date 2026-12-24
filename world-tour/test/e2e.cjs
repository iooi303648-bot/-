// 여러 기기 화면 검사: node world-tour/test/e2e.cjs
// 먼저 테스트용 연결 서버를 켜 둬요: node last-card/test/fake/server.js 8091
// 진짜 Firebase 대신 이 테스트 서버로 브라우저 3개를 이어서 실제로 눌러 봐요.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");
const ROOT = path.join(__dirname, "..", "..");
const OUT = process.env.OUT || path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });
const URL_ = "http://local.test/world-tour/";
const FAKE = "http://localhost:8091";
const fake = (n) => fs.readFileSync(path.join(ROOT, "last-card/test/fake", n), "utf8");
const log = (...a) => console.log("•", ...a);
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPlayer(browser, ctx) {
  ctx = ctx || await browser.newContext({ viewport: { width: 1366, height: 650 } });
  await ctx.route("http://local.test/**", (route) => {
    let file = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
    if (file.endsWith("/")) file += "index.html";
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".txt": "text/plain", ".svg": "image/svg+xml" }[path.extname(file)] || "application/octet-stream";
    route.fulfill({ status: 200, contentType: type + "; charset=utf-8", body: fs.readFileSync(file) });
  });
  await ctx.route("https://www.gstatic.com/firebasejs/**", (route) => {
    route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: fake(route.request().url().includes("database") ? "firebase-database.js" : "firebase-app.js") });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  await page.goto(URL_);
  await page.waitForSelector("#mode-badge.online", { state: "attached" });
  return { ctx, page };
}
async function getRoom(code) {
  const r = await (await fetch(`${FAKE}/get?path=rooms/wt-${code}`)).json();
  return r.value ? JSON.parse(r.value.s) : null;
}
async function putRoom(code, s) {
  await fetch(`${FAKE}/set?path=rooms/wt-${code}`, { method: "POST", body: JSON.stringify({ value: { s: JSON.stringify(s), t: Date.now() } }) });
}
const turnOf = async (code) => { const s = await getRoom(code); return s.players[s.current].name; };

// 지금 차례인 사람의 화면에서 한 차례를 끝까지 해요 (사고, 차례 마치기)
async function playTurn(page, code, { buy = true } = {}) {
  const before = await getRoom(code);
  await page.click("#roll");
  for (let k = 0; k < 40; k++) {
    const s = await getRoom(code);
    if (s.turnNo !== before.turnNo || s.phase === "over") return s;
    const busy = await page.evaluate(() => document.querySelector("#roll").disabled);
    if (!busy) {
      if (s.phase === "buy" && buy && await page.$("[data-action=buy]")) await page.click("[data-action=buy]");
      else if (s.phase === "travel") { await page.click("#roll"); await page.waitForSelector("#fly"); await page.click("#fly"); }
      else if (s.phase === "sell") await page.click("[data-action=sell]");
      else if (["buy", "build", "takeover"].includes(s.phase) && await page.$("[data-action=end]")) await page.click("[data-action=end]");
      else if (s.phase === "end") await page.click("#roll");
    }
    await sleep(300);
  }
  throw new Error("차례가 끝나지 않았어요");
}

(async () => {
  const browser = await chromium.launch({ args: ["--disable-features=LocalNetworkAccessChecks,PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests"] });
  const A = await newPlayer(browser), B = await newPlayer(browser), C = await newPlayer(browser);

  await A.page.fill("#name", "하늘");
  await A.page.click("#create");
  await A.page.waitForSelector("#lobby:not(.hidden)");
  const code = await A.page.evaluate(() => document.querySelector("#lobby-code").getAttribute("aria-label").slice(-4));
  log("방 번호", code);
  for (const [P, name] of [[B, "바다"], [C, "구름"]]) {
    await P.page.fill("#name", name);
    await P.page.waitForSelector(`[data-room="${code}"]`);
    if (name === "바다") await P.page.screenshot({ path: `${OUT}/e2e-01-roomlist.png` });
    await P.page.click(`[data-room="${code}"]`);
    await P.page.waitForSelector("#lobby:not(.hidden)");
  }
  await A.page.waitForFunction(() => document.querySelectorAll("#lobby-players li:not(.empty-seat)").length === 3);
  await A.page.click("#set-rounds .seg-button:nth-child(1)"); // 10라운드
  await A.page.click("#set-time .seg-button:nth-child(1)"); // 30초
  await B.page.waitForFunction(() => document.querySelector("#set-time [aria-pressed=true]").textContent === "30초");
  assert.ok(await B.page.evaluate(() => document.querySelector("#set-time .seg-button").disabled), "손님이 규칙을 바꿀 수 있음");
  log("방장만 규칙을 바꿔요");
  await B.page.screenshot({ path: `${OUT}/e2e-02-lobby-guest.png` });

  // 채팅
  // 다른 사람 도시 사기 설정도 방장만
  await A.page.click("#set-takeover .seg-button:nth-child(2)");
  await B.page.waitForFunction(() => document.querySelector("#set-takeover [aria-pressed=true]").textContent === "안 돼요");
  await A.page.click("#set-takeover .seg-button:nth-child(1)");
  log("다른 사람 도시 사기 설정이 모두에게 보여요");

  // 대기실 채팅 (오른쪽 칸)
  await B.page.fill("#lobby-chat-input", "안녕 시발");
  await B.page.press("#lobby-chat-input", "Enter");
  await A.page.waitForFunction(() => document.querySelector("#lobby-chat-list .chat-text")?.textContent.includes("안녕"));
  const said = await A.page.textContent("#lobby-chat-list .chat-msg:last-child");
  assert.ok(!said.includes("시발"), "비속어가 안 가려짐");
  log("대기실 채팅:", said);
  await B.page.fill("#lobby-chat-input", "안녕 시발");
  await B.page.press("#lobby-chat-input", "Enter");
  log("도배 막기:", await B.page.textContent("#toast"));
  await A.page.screenshot({ path: `${OUT}/e2e-02b-lobby-chat.png` });

  // 시작 → 순서 알림 (모두 같은 순서)
  await A.page.click("#start");
  for (const P of [A, B, C]) await P.page.waitForSelector("#order:not(.hidden)");
  await B.page.screenshot({ path: `${OUT}/e2e-03-order.png` });
  const orders = (await Promise.all([A, B, C].map((P) => P.page.textContent(".order-list")))).map((o) => o.replace(" (나)", ""));
  assert.ok(orders.every((o) => o === orders[0]));
  log("모두에게 같은 순서:", orders[0]);
  for (const P of [A, B, C]) await P.page.click("#order");
  const byName = { 하늘: A, 바다: B, 구름: C };

  // 몇 차례 돌려 보기: 모든 화면의 돈이 같아야 해요
  for (let t = 0; t < 4; t++) {
    const who = await turnOf(code);
    const s = await playTurn(byName[who].page, code);
    log(`${who} 차례 끝 → ${s.players[s.current].name} 차례`);
  }
  await sleep(2500);
  const room = await getRoom(code);
  for (const P of [A, B, C]) {
    const cash = await P.page.$$eval(".player-card .money", (n) => n.map((x) => parseInt(x.textContent.replace(/,/g, ""))));
    assert.deepEqual(cash, room.players.map((p) => p.cash), "화면마다 돈이 달라요");
  }
  log("세 화면의 돈이 모두 같아요");

  // 게임 중 채팅: '채팅' 탭
  await sleep(1600);
  await C.page.click("#chat-tab");
  await C.page.fill("#game-chat-input", "다들 화이팅!");
  await C.page.press("#game-chat-input", "Enter");
  await A.page.waitForSelector("#chat-unread:not(.hidden)");
  log("게임 중 채팅이 오면 탭에 숫자:", await A.page.textContent("#chat-unread"));
  await A.page.click("#chat-tab");
  await A.page.waitForFunction(() => document.querySelector("#game-chat-list").textContent.includes("화이팅"));
  await A.page.screenshot({ path: `${OUT}/e2e-04b-game-chat.png` });
  await A.page.click("#log-tab");
  await byName[room.players[room.current].name].page.screenshot({ path: `${OUT}/e2e-04-myturn.png` });
  await byName[room.players[(room.current + 1) % 3].name].page.screenshot({ path: `${OUT}/e2e-05-watching.png` });

  // 탭을 닫았다가 다시 열면 같은 자리로
  const cName = "구름";
  const cCtx = C.ctx;
  await C.page.close();
  C.page = (await newPlayer(browser, cCtx)).page;
  await C.page.waitForSelector("#game:not(.hidden)");
  log("탭을 닫았다 열어도 같은 자리로:", (await C.page.textContent(".player-card .you-badge")) === "나");

  // 시간이 지나면 차례가 넘어가요 (화면이 꺼진 친구) — 시간 시작을 과거로 돌려서 확인
  let s = await getRoom(code);
  const stuck = s.players[s.current].name;
  s.turnStart = Date.now() - 40000;
  await putRoom(code, s);
  await byName[stuck].page.close();
  await sleep(500);
  for (let k = 0; k < 40 && (await getRoom(code)).players[(await getRoom(code)).current].name === stuck; k++) await sleep(300);
  s = await getRoom(code);
  assert.notEqual(s.players[s.current].name, stuck, "시간이 지나도 차례가 안 넘어가요");
  log(`${stuck} 화면이 꺼져도 시간이 지나니 ${s.players[s.current].name} 차례로 넘어가요`);
  // 꺼진 친구 다시 열기
  byName[stuck].page = (await newPlayer(browser, byName[stuck].ctx)).page;
  await byName[stuck].page.waitForSelector("#game:not(.hidden)");

  // 방장이 내보내기
  const host = (await getRoom(code)).hostId;
  const hostName = (await getRoom(code)).players.find((p) => p.id === host).name;
  const target = ["하늘", "바다", "구름"].find((n) => n !== hostName);
  await byName[hostName].page.click(`.player-card:has(.pn:text-is("${target}")) .kick`);
  await byName[target].page.waitForSelector("#home:not(.hidden)");
  log(`방장이 ${target}을(를) 내보내면 첫 화면으로:`, await byName[target].page.textContent("#toast"));

  // 남은 한 명이 나가면 남은 사람이 이겨요
  const rest = ["하늘", "바다", "구름"].filter((n) => n !== target);
  await byName[rest[1]].page.click("#home-btn");
  await byName[rest[0]].page.waitForSelector("dialog[open] .ranking");
  await byName[rest[0]].page.screenshot({ path: `${OUT}/e2e-06-result.png` });
  log("결과 화면:", (await byName[rest[0]].page.textContent("dialog h2")));
  if (rest[0] === hostName || (await getRoom(code)).hostId === Object.values(await getRoom(code)).hostId) {
    const again = await byName[rest[0]].page.$("#play-again");
    if (again) { await again.click(); await byName[rest[0]].page.waitForSelector("#lobby:not(.hidden)"); log("다시 하기 → 대기실"); }
  }

  console.log(errors.length ? `오류 ${errors.length}개:\n${errors.join("\n")}` : "화면 오류 없음");
  await browser.close();
})().catch(async (e) => { console.error("실패:", e); console.error(errors.join("\n")); process.exit(1); });
