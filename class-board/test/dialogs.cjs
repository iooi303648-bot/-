// 컴퓨터에서 직접 쓰기, 휴대폰 연결 QR, 배경 버튼.  node dialogs.cjs <board.exe> <그림 폴더>
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), srv = require("./server.cjs");
const [exe, out] = process.argv.slice(2), dir = fs.mkdtempSync(path.join(os.tmpdir(), "nd-")), P = 8098, D = ":79", kids = [];
const env = { ...process.env, DISPLAY: D, NOTICE_DIR: dir, NOTICE_DB: `http://localhost:${P}`, LANG: "C.UTF-8", TZ: "Asia/Seoul" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), x = (...a) => execFileSync("xdotool", a, { env }).toString();
const shot = (n) => execFileSync("import", ["-window", "root", path.join(out, n + ".png")], { env });
const conf = (k) => fs.readFileSync(path.join(dir, "settings.txt"), "utf8").match(new RegExp(`${k}=(.*)`))[1].trim(), text = () => Buffer.from(conf("text"), "base64").toString();
const at = async (px, py) => { x("mousemove", px + 3, py + 3); await sleep(250); x("mousemove", px, py); await sleep(250); x("click", "1"); await sleep(1300); };
(async () => {
  const s = await srv.start(P); kids.push(spawn("Xvfb", [D, "-screen", "0", "1366x768x24"], { stdio: "ignore" })); await sleep(800);
  kids.push(spawn("mono", [exe], { env, stdio: "ignore" })); await sleep(5000);
  x("mousemove", "600", "300"); await sleep(300); x("key", "Return"); await sleep(1500); x("type", "Quiet reading"); await sleep(400); shot("d1-write"); x("key", "ctrl+Return"); await sleep(1500); assert.equal(text(), "Quiet reading");
  x("mousemove", "610", "310"); await sleep(600); shot("d2-bar");
  const [bg, ph] = process.argv.slice(4).map((v) => v.split(",").map(Number));
  if (bg) {
    await at(...bg); assert.equal(conf("theme"), "1"); shot("d3-theme");
    await at(...ph); shot("d4-phone"); const qr = execFileSync("zbarimg", ["-q", "--raw", path.join(out, "d4-phone.png")]).toString().trim();
    assert.equal(qr, "https://iooi303648-bot.github.io/-/class-board/#" + conf("key"));
  }
  console.log("통과");
  s.close();
})().catch((e) => { console.error("실패", e); process.exitCode = 1; }).finally(() => { kids.reverse().forEach((k) => k.kill()); fs.rmSync(dir, { recursive: true, force: true }); setTimeout(() => process.exit(), 300); });
