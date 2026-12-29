// 진짜 윈도우용 파일을 mono로 켜고, 휴대폰 화면에서 글을 보내 봐요.  node e2e.cjs <board.exe> <그림 폴더>
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const { chromium } = require("playwright"), srv = require("./server.cjs");
const [exe, out] = process.argv.slice(2), dir = fs.mkdtempSync(path.join(os.tmpdir(), "nb-")), P = 8097, D = ":77";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), kids = [];
const env = { ...process.env, DISPLAY: D, NOTICE_DIR: dir, NOTICE_DB: `http://localhost:${P}`, NOTICE_PAGE: `http://localhost:${P}/`, LANG: "C.UTF-8", TZ: "Asia/Seoul" };
const x = (...a) => execFileSync("xdotool", a, { env }).toString();
const shot = (n) => execFileSync("import", ["-window", "root", path.join(out, n + ".png")], { env });
const conf = () => Object.fromEntries(fs.readFileSync(path.join(dir, "settings.txt"), "utf8").replace(/^\ufeff/, "").trim().split(/\r?\n/).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const text = () => Buffer.from(conf().text, "base64").toString();
const until = async (f, m) => { for (let i = 0; i < 80; i++) { try { if (await f()) return; } catch {} await sleep(150); } throw new Error("안 됨: " + m); };
(async () => {
  const s = await srv.start(P); kids.push(spawn("Xvfb", [D, "-screen", "0", "1920x1080x24"], { stdio: "ignore" })); await sleep(800);
  const run = () => { const k = spawn("mono", [exe], { env, stdio: ["ignore", "ignore", "inherit"] }); kids.push(k); return k; };
  let app = run(); await until(() => conf().key && srv.db.size === 1, "프로그램 켜기"); await sleep(1500); shot("1-empty");
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 }), err = []; p.on("pageerror", (e) => err.push(e.message));
  const say = async (t) => { await p.fill("#text", t); await p.click("#send"); await p.waitForSelector("#state.good", { timeout: 9000 }); await until(() => text() === t, t); await sleep(5200); };
  const url = (k) => `http://localhost:${P}/?test=1#${k}`; await p.goto(url(conf().key)); await p.waitForFunction(() => document.querySelector("#pc").textContent === "지금 교실 화면");
  await say("조용히 책 읽기"); shot("2-short"); await p.screenshot({ path: path.join(out, "phone.png") });
  assert.ok(![...srv.db.values()].some((v) => JSON.stringify(v).includes("책")), "서버에 글이 그대로 보임");
  await say("오늘 할 일\n1. 수학 익힘책 34~35쪽 풀기\n2. 다 한 사람은 선생님께 검사받기\n3. 남는 시간에는 조용히 책 읽기"); shot("3-list");
  // 가짜 글과 예전 글은 무시해요
  const place = [...srv.db.keys()].find((k) => !k.endsWith("-a")), good = srv.db.get(place), now = text();
  await say("체육관으로 이동하세요. 물병과 실내화를 꼭 챙기고, 두 줄로 조용히 걸어가요!"); const last = text();
  srv.db.set(place, good); await sleep(2500); assert.equal(text(), last, "예전 글이 다시 뜸");
  srv.db.set(place, { s: good.s.slice(0, -6) + "AAAAAA", t: 1 }); await sleep(2000); assert.equal(text(), last, "고친 글이 뜸"); shot("4-long");
  // 껐다 켜도 그대로
  app.kill(); await sleep(800); app = run(); await sleep(4000); assert.equal(text(), last); 
  // 배경 바꾸기 (버튼), 휴대폰 연결, 글 쓰기
  x("mousemove", "900", "500"); await sleep(400); x("mousemove", "905", "520"); await sleep(700); shot("5-bar");
  fs.writeFileSync(path.join(dir, "settings.txt"), fs.readFileSync(path.join(dir, "settings.txt"), "utf8").replace("theme=0", "theme=1")); app.kill(); await sleep(500); app = run(); await sleep(8500); shot("6-note");
  fs.writeFileSync(path.join(dir, "settings.txt"), fs.readFileSync(path.join(dir, "settings.txt"), "utf8").replace("theme=1", "theme=2")); app.kill(); await sleep(500); app = run(); await sleep(8500); shot("7-night");
  await p.click("#clear"); await until(() => text() === "", "지우기"); assert.deepEqual(err, []);
  const other = await b.newPage(); await other.goto(url("A".repeat(22))); await other.fill("#text", "장난"); await other.click("#send"); await sleep(2500); assert.equal(text(), "", "다른 열쇠로 뜸");
  await other.goto(`http://localhost:${P}/?test=1`); assert.ok(await other.isVisible("#none"));
  console.log("모두 통과"); await b.close(); s.close();
})().catch((e) => { console.error("실패", e); process.exitCode = 1; }).finally(() => { kids.reverse().forEach((k) => k.kill()); fs.rmSync(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 300); });
