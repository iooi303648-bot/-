// 연습 모드 화면 검사: node test/practice.js
// 로봇과 한 판을 실제로 눌러 가며 끝까지 하고, 화면을 찍어요. (진짜 Firebase는 막아 둬요)
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const OUT = process.env.OUT || path.join(__dirname, "shots");
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const LOOK = process.env.LOOK || "";

async function open(browser, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.route("http://localhost:8090/**", (route) => {
    const u = new URL(route.request().url());
    let file = path.join(__dirname, "..", "..", decodeURIComponent(u.pathname));
    if (file.endsWith("/")) file += "index.html";
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain" }[path.extname(file)] || "application/octet-stream";
    route.fulfill({ status: 200, contentType: type + "; charset=utf-8", body: fs.readFileSync(file) });
  });
  await ctx.route("https://www.gstatic.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Firebase|gstatic|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  await page.goto("http://localhost:8090/last-card/" + (LOOK ? `?look=${LOOK}` : ""));
  await page.waitForSelector("#mode-badge.offline");
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const S = () => self.__lc.state;
(async () => {
  const browser = await chromium.launch();
  const page = await open(browser, { viewport: { width: 1366, height: 650 } });
  const tag = LOOK || "felt";
  await page.screenshot({ path: `${OUT}/${tag}-01-home.png` });
  await page.fill("#name", "연습생");
  await page.click("#practice");
  await page.waitForSelector("#lobby:not(.hidden)");
  await page.click("#bot-add");
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${tag}-02-lobby.png` });
  await page.click("#start");
  await page.waitForSelector("#game:not(.hidden)");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${tag}-03-order.png` });
  await page.click("#order");
  let shotGame = false, shotPicker = false, turns = 0;
  for (let i = 0; i < 400; i++) {
    const info = await page.evaluate(() => {
      const s = self.__lc.state;
      if (!s || s.phase !== "play") return { phase: s && s.phase };
      const mine = s.players[s.turn].id === self.__lc.myId;
      const me = s.players.find((p) => p.id === self.__lc.myId);
      return { phase: s.phase, mine, ok: mine ? self.Rules.playableIds(s, self.__lc.myId) : [], drew: s.drew, pending: s.pending, hand: me.hand.length };
    });
    if (info.phase !== "play") break;
    if (!info.mine) { await page.waitForTimeout(300); continue; }
    await page.waitForTimeout(250);
    if (!shotGame && info.ok.length) { await page.screenshot({ path: `${OUT}/${tag}-04-myturn.png` }); shotGame = true; }
    turns++;
    if (info.ok.length) {
      const id = info.ok[0];
      if (info.hand === 2 && Math.random() < 0.7) await page.click("#say-last");
      await page.click(`#hand .card[data-id="${id}"]`);
      if (id >= 100) {
        await page.waitForSelector("#picker:not(.hidden)");
        if (!shotPicker) { await page.screenshot({ path: `${OUT}/${tag}-05-picker.png` }); shotPicker = true; }
        await page.click("#picker .pick.b");
      }
    } else {
      await page.click("#draw");
    }
    await page.waitForTimeout(350);
    if (LOOK && shotGame) break; // 다른 모양은 화면만 보면 돼요
  }
  if (!LOOK) {
    await page.waitForSelector("#result:not(.hidden)", { timeout: 120000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${tag}-06-result.png` });
    console.log("연습 한 판 끝, 내 차례", turns, "번, 승자", await page.evaluate(() => self.__lc.state.winnerId));
  }
  await browser.close();
  if (errors.length) { console.error("오류:", errors); process.exit(1); }
  console.log("통과");
})().catch((e) => { console.error(e); process.exit(1); });
