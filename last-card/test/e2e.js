// 여러 기기 화면 검사: node test/e2e.js
// 먼저 테스트용 연결 서버를 켜 둬요: node last-card/test/fake/server.js 8091
// 진짜 Firebase 대신 이 테스트 서버로 브라우저 3개를 이어서 실제로 눌러 봐요.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert");
const R = require("../rules.js");
const OUT = process.env.OUT || path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });
const URL_ = "http://localhost:8090/last-card/";
const FAKE = "http://localhost:8091";
const fakeApp = fs.readFileSync(path.join(__dirname, "fake/firebase-app.js"), "utf8");
const fakeDb = fs.readFileSync(path.join(__dirname, "fake/firebase-database.js"), "utf8");
const log = (...a) => console.log("•", ...a);
const errors = [];

async function newPlayer(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 650 } });
  await ctx.route("http://localhost:8090/**", (route) => {
    const u = new URL(route.request().url());
    let file = path.join(__dirname, "..", "..", decodeURIComponent(u.pathname));
    if (file.endsWith("/")) file += "index.html";
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain" }[path.extname(file)] || "application/octet-stream";
    route.fulfill({ status: 200, contentType: type + "; charset=utf-8", body: fs.readFileSync(file) });
  });
  await ctx.route("https://www.gstatic.com/firebasejs/**", (route) => {
    const body = route.request().url().includes("database") ? fakeDb : fakeApp;
    route.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body });
  });
  const page = await ctx.newPage();
  watchErrors(page);
  await page.goto(URL_);
  await page.waitForSelector("#mode-badge.online");
  return { ctx, page };
}
function watchErrors(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
}
async function getRoom(code) {
  const r = await (await fetch(`${FAKE}/get?path=rooms/lc-${code}`)).json();
  return r.value ? JSON.parse(r.value.s) : null;
}
async function putRoom(code, s) {
  await fetch(`${FAKE}/set?path=rooms/lc-${code}`, { method: "POST", body: JSON.stringify({ value: { s: JSON.stringify(s), t: Date.now() } }) });
}
const find = (color, kind, num = -1, skip = 0) => [...Array(108).keys()].filter((i) => { const c = R.card(i); return c.color === color && c.kind === kind && c.num === num; })[skip];
// 손에 카드 쥐여 주기
function give(s, p, cards) {
  const want = new Set(cards);
  const freed = p.hand.filter((c) => !want.has(c));
  s.players.forEach((q) => { q.hand = q.hand.filter((c) => !want.has(c)); });
  s.deck = s.deck.filter((c) => !want.has(c)).concat(freed);
  s.discard = s.discard.filter((c) => !want.has(c));
  p.hand = cards.slice();
}
// 화면 어디에든 그 카드가 보이는지
const shownIds = (page) => page.evaluate(() => [...document.querySelectorAll("#game .card[data-id]")].map((n) => Number(n.dataset.id)));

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
    await P.page.waitForSelector(".room-item button");
    await P.page.screenshot({ path: `${OUT}/e2e-01-roomlist.png` });
    await P.page.click(".room-item button");
    await P.page.waitForSelector("#lobby:not(.hidden)");
  }
  await A.page.waitForFunction(() => document.querySelectorAll("#lobby-players li").length === 3);
  await A.page.click("#set-time .seg-btn:nth-child(1)"); // 20초
  await B.page.waitForFunction(() => document.querySelector("#set-time [aria-pressed=true]").textContent === "20초");
  log("손님은 규칙 못 바꿈:", await B.page.evaluate(() => document.querySelector("#set-time .seg-btn").disabled));
  await B.page.screenshot({ path: `${OUT}/e2e-02-lobby-guest.png` });

  // 채팅
  await B.page.click("#chat-toggle");
  await B.page.fill("#chat-input", "안녕 시발");
  await B.page.press("#chat-input", "Enter");
  await A.page.waitForSelector("#chat-peek:not(.hidden)");
  const peek = await A.page.textContent("#chat-peek");
  log("채팅 미리보기:", peek);
  assert.ok(!peek.includes("시발"), "비속어가 안 가려짐");
  await B.page.fill("#chat-input", "안녕 시발");
  await B.page.press("#chat-input", "Enter");
  log("도배 막기:", await B.page.textContent("#toast"));
  await B.page.click("#chat-close");

  // 시작 → 순서 알림 (모두 같은 순서)
  await A.page.click("#start");
  for (const P of [A, B, C]) await P.page.waitForSelector("#order:not(.hidden)");
  await B.page.screenshot({ path: `${OUT}/e2e-03-order.png` });
  const orders = (await Promise.all([A, B, C].map((P) => P.page.textContent(".order-list")))).map((o) => o.replace(" (나)", ""));
  assert.ok(orders.every((o) => o === orders[0]));
  log("모두에게 같은 순서:", orders[0]);
  for (const P of [A, B, C]) await P.page.click("#order");

  let s = await getRoom(code);
  const byName = { 하늘: A, 바다: B, 구름: C };
  const P = s.players.map((p) => byName[p.name]);
  // 숨은 정보: 다른 사람 화면에는 남의 카드가 하나도 안 보여야 해요
  for (let i = 0; i < 3; i++) {
    const ids = await shownIds(P[i].page);
    const others = s.players.filter((_, j) => j !== i).flatMap((p) => p.hand);
    assert.ok(!ids.some((id) => others.includes(id)), "남의 카드가 보임");
  }
  log("남의 카드는 아무 화면에도 안 보여요");

  // 정해진 판 만들기: 첫 사람 손에 [초록5, 초록 +2, 빨강 1], 맨 위 초록 3
  const g3 = find("g", "num", 3), g5 = find("g", "num", 5), gp2 = find("g", "plus2"), r1 = find("r", "num", 1), bp2 = find("b", "plus2");
  give(s, s.players[0], [g5, gp2, r1]);
  give(s, s.players[1], [bp2, find("b", "num", 7), find("b", "num", 8), find("b", "num", 9)]);
  s.discard = s.discard.filter((c) => c !== g3).concat(g3);
  s.deck = s.deck.filter((c) => c !== g3);
  s.color = "g";
  s.turnStart = Date.now();
  await putRoom(code, s);
  await P[0].page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 3);
  await P[0].page.waitForTimeout(300);
  await P[0].page.screenshot({ path: `${OUT}/e2e-04-myturn.png` });
  // 못 내는 카드를 누르면 안내
  await P[0].page.click(`#hand .card[data-id="${r1}"]`);
  log("못 내는 카드 안내:", await P[0].page.textContent("#toast"));
  // +2 내기 → 다음 사람에게 쌓임
  await P[0].page.click(`#hand .card[data-id="${gp2}"]`);
  await P[1].page.waitForFunction(() => document.querySelector("#draw").textContent.includes("2장 받기"));
  await P[1].page.waitForTimeout(300);
  await P[1].page.screenshot({ path: `${OUT}/e2e-05-plus-stacked.png` });
  // 겹쳐 내기
  await P[1].page.click(`#hand .card[data-id="${bp2}"]`);
  await P[2].page.waitForFunction(() => document.querySelector("#draw").textContent.includes("4장 받기"));
  const n2 = (await getRoom(code)).players[2].hand.length;
  await P[2].page.click("#draw");
  await P[2].page.waitForTimeout(600);
  s = await getRoom(code);
  log("4장 받기:", n2, "→", s.players[2].hand.length, "다음 차례", R.currentPlayer(s).name);
  assert.strictEqual(s.players[2].hand.length, n2 + 4);

  // 한 장! 깜빡 → 잡기
  s = await getRoom(code);
  give(s, s.players[0], [find("b", "num", 4), find("r", "num", 6)]);
  s.discard.push(...[]); s.color = "b";
  s.turnStart = Date.now();
  await putRoom(code, s);
  await P[0].page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 2);
  await P[0].page.click(`#hand .card[data-id="${find("b", "num", 4)}"]`);
  await P[2].page.waitForSelector("#catch:not(.hidden)");
  await P[2].page.screenshot({ path: `${OUT}/e2e-06-catch.png` });
  await P[0].page.screenshot({ path: `${OUT}/e2e-07-must-call.png` });
  await P[2].page.click("#catch");
  await P[0].page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 3);
  log("잡혀서 1장 → 3장:", await P[1].page.textContent("#center-note"));

  // 같이 눌러서 내기 → 못 잡아요
  s = await getRoom(code);
  const cur = R.currentPlayer(s);
  const CP = byName[cur.name];
  give(s, cur, [find("b", "num", 2), find("p", "num", 3)]);
  s.color = "b";
  s.turnStart = Date.now();
  await putRoom(code, s);
  await CP.page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 2);
  await CP.page.click("#say-last");
  await CP.page.click(`#hand .card[data-id="${find("b", "num", 2)}"]`);
  await CP.page.waitForTimeout(600);
  s = await getRoom(code);
  log("한 장! 같이 누름:", JSON.stringify(s.lastCard), "잡기 단추 보임:", await P[0].page.evaluate(() => !document.querySelector("#catch").classList.contains("hidden")));
  assert.ok(s.lastCard && s.lastCard.called);

  // 뽑기: 다른 사람에게는 '뽑았다'만, 낼 수 있는지 아닌지는 안 보여요
  s = await getRoom(code);
  const drawer = R.currentPlayer(s);
  const DP = byName[drawer.name];
  const watcherP = byName[s.players.find((p) => p.id !== drawer.id).name];
  give(s, drawer, [find("r", "num", 9), find("r", "num", 8)]);
  s.color = "g";
  s.deck = s.deck.filter((c) => c !== find("g", "num", 1)).concat(find("g", "num", 1)); // 낼 수 있는 카드가 나와요
  s.turnStart = Date.now();
  await putRoom(code, s);
  await DP.page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 2);
  await DP.page.click("#draw");
  await DP.page.waitForSelector("#hand .card.drawn");
  await DP.page.screenshot({ path: `${OUT}/e2e-08-drew.png` });
  const seen = await watcherP.page.textContent("#game");
  assert.ok(!/낼 수 있/.test(seen), "다른 사람에게 낼 수 있는지가 보임");
  assert.ok(!(await shownIds(watcherP.page)).includes(find("g", "num", 1)), "뽑은 카드가 보임");
  log("뽑은 사람 안내:", await DP.page.textContent("#center-note"), "/ 다른 사람:", await watcherP.page.textContent("#center-note"));
  await DP.page.click("#draw"); // 넘기기
  await DP.page.waitForFunction(() => !document.querySelector("#me-box").classList.contains("on"));

  // 색 바꾸기: 색 고르는 창
  s = await getRoom(code);
  const wp = R.currentPlayer(s);
  const WP = byName[wp.name];
  give(s, wp, [100, find("r", "num", 2), find("r", "num", 3)]);
  s.turnStart = Date.now();
  await putRoom(code, s);
  await WP.page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 3);
  log("색 바꾸기 차례:", wp.name, JSON.stringify({ drew: s.drew, pending: s.pending, ok: R.playableIds(s, wp.id) }), await WP.page.evaluate(() => [...document.querySelectorAll("#hand .card")].map((n) => n.className).join(" | ")));
  await WP.page.click('#hand .card[data-id="100"]');
  await WP.page.waitForSelector("#picker:not(.hidden)");
  await WP.page.click("#picker .pick.p");
  await WP.page.waitForTimeout(500);
  s = await getRoom(code);
  log("색 바꾸기 후 색:", s.color);
  assert.strictEqual(s.color, "p");

  // 탭 닫고 다시 열기 → 같은 자리
  const third = byName[R.currentPlayer(s).name];
  const handBefore = R.findPlayer(s, await third.page.evaluate(() => self.__lc.myId)).hand.length;
  await third.page.close();
  third.page = await third.ctx.newPage();
  watchErrors(third.page);
  await third.page.goto(URL_);
  await third.page.waitForSelector("#game:not(.hidden)");
  await third.page.waitForTimeout(400);
  const handAfter = await third.page.evaluate(() => document.querySelectorAll("#hand .card").length);
  log("다시 열기 후 게임 복귀, 내 카드", handBefore, "→", handAfter);
  assert.strictEqual(handAfter, handBefore);

  // 시간 초과: 차례인 사람 화면이 꺼져 있어도 다른 사람이 넘겨 줘요
  s = await getRoom(code);
  const sleeper = R.currentPlayer(s);
  const SP = byName[sleeper.name];
  s.turnStart = Date.now() - 30000;
  await putRoom(code, s);
  await SP.page.close();
  await new Promise((r) => setTimeout(r, 8000));
  s = await getRoom(code);
  log("시간 초과 처리:", sleeper.name, "→ 다음 차례:", R.currentPlayer(s).name, JSON.stringify(s.ev));
  assert.notStrictEqual(R.currentPlayer(s).id, sleeper.id);
  SP.page = await SP.ctx.newPage();
  watchErrors(SP.page);
  await SP.page.goto(URL_);
  await SP.page.waitForSelector("#game:not(.hidden)");

  // 방장 내보내기
  s = await getRoom(code);
  const host = byName[R.findPlayer(s, s.hostId).name];
  const target = s.players.find((p) => p.id !== s.hostId);
  host.page.once("dialog", (d) => d.accept());
  await host.page.click(`.seat:has-text("${target.name}") .kick`);
  await byName[target.name].page.waitForSelector("#home:not(.hidden)");
  log("내보낸 사람 화면:", await byName[target.name].page.textContent("#toast"));
  s = await getRoom(code);
  log("내보내기 후 남은 사람:", R.activePlayers(s).map((p) => p.name), s.phase);

  // 마지막 카드로 이기기
  s = await getRoom(code);
  const w = R.currentPlayer(s);
  const W = byName[w.name];
  give(s, w, [find("p", "num", 5)]);
  s.color = "p";
  s.lastCard = null;
  s.turnStart = Date.now();
  await putRoom(code, s);
  await W.page.waitForFunction(() => document.querySelectorAll("#hand .card").length === 1);
  await W.page.click("#hand .card");
  const other = byName[R.activePlayers(s).find((p) => p.id !== w.id).name];
  await other.page.waitForSelector("#result:not(.hidden)");
  await other.page.screenshot({ path: `${OUT}/e2e-09-result.png` });

  // 같은 친구들과 다시 하기
  s = await getRoom(code);
  const host2 = byName[R.findPlayer(s, s.hostId).name];
  await host2.page.click("#result .btn.primary");
  await other.page.waitForSelector("#lobby:not(.hidden)");
  log("다시 하기 → 대기실 인원:", await other.page.evaluate(() => document.querySelectorAll("#lobby-players li").length));

  // 중간에 나가도 남은 사람은 계속
  const D = await newPlayer(browser);
  await D.page.fill("#name", "별");
  await D.page.waitForSelector(".room-item button");
  await D.page.click(".room-item button");
  await D.page.waitForSelector("#lobby:not(.hidden)");
  await host2.page.click("#start");
  await D.page.waitForSelector("#game:not(.hidden)");
  await D.page.waitForTimeout(500);
  D.page.once("dialog", (d) => d.accept());
  await D.page.click("#home-btn");
  await D.page.waitForSelector("#home:not(.hidden)");
  s = await getRoom(code);
  log("한 명이 나간 뒤:", s.phase, "남은 사람", R.activePlayers(s).map((p) => p.name), "차례", R.currentPlayer(s).name);
  assert.strictEqual(s.phase, "play");

  await browser.close();
  if (errors.length) { console.error("페이지 오류:", errors); process.exit(1); }
  console.log("통과 · 페이지 오류 없음");
})().catch((e) => { console.error("실패:", e); console.log("페이지 오류:", errors); process.exit(1); });
