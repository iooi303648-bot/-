// 쓱쓱 그림퀴즈 — 화면과 버튼, 그림판, 친구 연결
import * as E from "./engine.mjs?v=20261229-0053";
import { offer, LEVEL_OPTIONS, WORDS } from "./words.mjs?v=20261229-0053";
import { createBoard, attachPen, createSender, createReceiver, COLORS, SIZES, CHUNK_MAX } from "./board.mjs?v=20261229-0053";
import { SKETCHES } from "./sketches.mjs?v=20261229-0053";
const VERSION = "20261229-0053";
const { cleanText } = self.ChatFilter;
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------- 지우개 친구 ----------
const SEAT = ["#5b9bf0", "#ef7d6b", "#55b96b", "#f3b63c", "#a57be0", "#f086b4", "#3fb8b0", "#9a7b5f"];
const face = (i) => `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M7 10Q7 3 14 3h12q7 0 7 7v10H7Z" fill="#fff" stroke="#20323a" stroke-width="2.5"/><path d="M5 19h30v19q0 5-5 5H10q-5 0-5-5Z" fill="${SEAT[i % 8]}" stroke="#20323a" stroke-width="2.5"/><path d="M5 25h30" stroke="#fff" stroke-width="2.5"/><circle cx="15" cy="12" r="2.2" fill="#20323a"/><circle cx="25" cy="12" r="2.2" fill="#20323a"/><path d="M17 15.5q3 2.6 6 0" stroke="#20323a" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
$("brand-face").innerHTML = face(3);

// ---------- 저장 ----------
const load = (k) => { try { return localStorage.getItem(`dq-${k}`); } catch { return null; } };
const store = (k, v) => { try { v === null ? localStorage.removeItem(`dq-${k}`) : localStorage.setItem(`dq-${k}`, v); } catch { /* 저장 못 해도 진행 */ } };
const loadList = (k) => { try { return JSON.parse(load(k)) || []; } catch { return []; } };
let myId = load("id");
if (!myId) { myId = "p" + Math.random().toString(36).slice(2, 10); store("id", myId); }

// ---------- 소리 ----------
let soundOn = load("sound") !== "off", audio = null;
function tone(f, d = 0.09, type = "triangle", v = 0.05) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
  } catch { /* 소리 없이 진행 */ }
}
const tune = (list, gap = 0.09) => list.forEach((f, i) => setTimeout(() => tone(f, gap * 1.6), i * gap * 1000));
const SOUND = { tap: () => tone(620, 0.05), join: () => tune([523, 659]), start: () => tune([392, 523, 659, 784]), draw: () => tune([659, 784]), right: () => tune([784, 988, 1175], 0.07), other: () => tune([659, 880], 0.07), end: () => tune([523, 440, 349], 0.11), tick: () => tone(900, 0.04, "square", 0.025), chat: () => tone(1046, 0.05, "sine", 0.03), win: () => tune([523, 659, 784, 1046, 784, 1046], 0.1), bad: () => tone(200, 0.12, "square", 0.04) };
const play = (n) => SOUND[n]();
const paintSound = () => { $("sound").textContent = soundOn ? "소리 켜짐" : "소리 꺼짐"; $("sound").setAttribute("aria-pressed", String(soundOn)); };

// ---------- 상태 ----------
let online = null, net = null, code = null, unsub = null, state = null, practice = false, screen = "home";
let seenEv = 0, prev = null, gallery = [], bubbles = new Map();
const now = () => (net ? net.now() : Date.now());
const inPlay = (s) => s && s.phase !== "lobby";
let toastT;
function toast(t, ms = 2600) { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("on"), ms); }
function show(id) {
  if (screen === id && !$(id).classList.contains("hidden")) return;
  for (const x of ["home", "lobby", "game"]) $(x).classList.toggle("hidden", x !== id);
  $("home-btn").classList.toggle("hidden", id === "home");
  if (id !== "game") { $("order").classList.add("hidden"); closeModal(); }
  screen = id;
}
async function act(fn) {
  try {
    await net.update(code, (s) => { if (!s) throw new Error("방이 사라졌어요."); return fn(s); });
    return true;
  } catch (e) { toast(e.message || "다시 해 주세요."); play("bad"); return false; }
}
function fitStage() {
  const s = Math.max(0.3, Math.min(innerWidth / 1366, innerHeight / 650)), st = document.documentElement.style;
  st.setProperty("--s", s); st.setProperty("--left", `${Math.max(0, (innerWidth - 1366 * s) / 2)}px`); st.setProperty("--top", `${Math.max(0, (innerHeight - 650 * s) / 2)}px`);
}

// ---------- 방 ----------
function watch(c) {
  if (unsub) unsub();
  stopDrawing();
  code = c; state = null; seenEv = 0; prev = null; gallery = []; bubbles.clear(); chatT = -1;
  return new Promise((done) => {
    let first = true;
    unsub = net.subscribe(c, (s) => { if (first) { first = false; if (s) seenEv = s.evN || 0; done(s); } if (code === c) receive(s); });
  });
}
function leaveRoom() {
  unpublish();
  if (unsub) unsub();
  unsub = null; stopDrawing();
  if (!practice) store("room", null);
  code = null; state = null; practice = false; bots.clear(); net = online;
  show("home"); renderRooms();
}
async function goHome() {
  if (!code) return show("home");
  const me = state && E.findPlayer(state, myId);
  if (me && !me.left && inPlay(state) && state.phase !== "over" && !practice && !confirm("게임을 그만두고 처음 화면으로 갈까요?\n남은 친구들은 계속 게임을 해요.")) return;
  if (me) {
    const c = code, n = net;
    let empty = false;
    await act((s) => { E.leaveGame(s, myId, now()); empty = !s.players.some((p) => !p.left && !p.bot); return empty ? null : s; });
    if (empty) for (let i = 0; i < CHUNK_MAX; i++) n.setPart(c, i, null).catch(() => {}); // 그림 조각도 정리
  }
  leaveRoom();
}
function needName() {
  const n = $("name").value.trim();
  if (!n) { $("name").focus(); toast("이름을 먼저 써 주세요."); return null; }
  store("name", n); return n;
}
async function createRoom() {
  const name = needName();
  if (!name || !online) return;
  $("create").disabled = true;
  try {
    net = online; practice = false;
    for (let k = 0; k < 8; k++) {
      const c = String(1000 + Math.floor(Math.random() * 9000));
      if (await net.update(c, (s) => (s ? undefined : E.createRoom(myId, name, now())))) { store("room", c); await watch(c); return; }
    }
    toast("방을 만들지 못했어요. 다시 눌러 주세요.");
  } catch (e) { console.error(e); toast("방을 만들지 못했어요. 인터넷 연결을 확인해 주세요."); } finally { $("create").disabled = !online; }
}
async function joinRoom(c, silent = false) {
  const name = $("name").value.trim() || load("name");
  if (!name) return needName();
  if (!/^\d{4}$/.test(c)) return toast("방 번호 4자리를 써 주세요.");
  if (!online) return toast("지금은 온라인에 연결되지 않았어요.");
  net = online; practice = false;
  const s = await watch(c), fail = (m) => { leaveRoom(); if (!silent) toast(m); };
  if (!s) return fail("그런 방이 없어요. 번호를 다시 확인해 주세요.");
  const me = E.findPlayer(s, myId);
  if (me?.left) return fail("이미 나온 방이에요.");
  if (!me) { try { await net.update(c, (x) => { if (!x) throw new Error("그런 방이 없어요."); return E.addPlayer(x, myId, name); }); } catch (e) { return fail(e.message); } }
  store("room", c);
}
const BOTS = ["몽당이", "말랑이", "네모", "꾹꾹이", "쓱싹이", "점박이", "모서리"];
async function startPractice() {
  practice = true; net = self.Net.memoryBackend();
  await net.update("연습", () => { const s = E.createRoom(myId, $("name").value.trim() || "나", now()); E.addBot(s, myId, "bot1", BOTS[0]); E.addBot(s, myId, "bot2", BOTS[1]); return s; });
  await watch("연습");
}

// ---------- 새 상태 ----------
function receive(s) {
  if (!s) { if (state) { leaveRoom(); toast("방이 사라졌어요."); } return; }
  const before = state;
  state = s;
  const me = E.findPlayer(s, myId), kicked = (s.kicked || []).includes(myId);
  if (!me || me.left) {
    if (!me && !kicked && s.phase === "lobby") return;   // 들어가는 중
    leaveRoom();
    return toast(kicked ? "방장이 나를 방에서 내보냈어요." : "이미 게임이 시작된 방이에요.");
  }
  if (before) news(before, s);
  syncLobby();
  if (s.phase === "lobby") { stopDrawing(); renderLobby(); } else renderGame();
  renderChat();
  prev = s;
}
function news(a, b) {
  if (b.phase === "lobby") { if (a.phase === "lobby" && b.players.length > a.players.length) play("join"); closeModal(); return; }
  if (a.phase === "lobby") { gallery = []; showOrder(b); play("start"); }
  else b.players.filter((p) => p.left && !E.findPlayer(a, p.id)?.left && p.id !== myId).forEach((p) => toast(`${E.iga(p.name)} 나갔어요.`));
  if (!b.ev || b.ev.n <= seenEv) return;
  seenEv = b.ev.n;
  if ((b.solved || []).length > (a.solved || []).length) {
    const mine = b.solved.some((x) => x.id === myId) && !(a.solved || []).some((x) => x.id === myId);
    play(mine ? "right" : "other");
    if (mine) toast("정답이에요!");
  }
  if (b.phase === "draw" && a.phase === "pick") play("draw");
  if (b.phase === "show" && a.phase !== "show") {
    if (b.why !== "solved") play("end");
    // 그림 모아 두기 (마지막 조각이 도착할 시간을 조금 줘요)
    const t = b.turnNo, word = E.wordOf(b), who = E.findPlayer(b, E.drawerId(b))?.name;
    if (word && b.why !== "letters") setTimeout(() => { if (board && boardKey === keyOf(b) && !board.isBlank() && !gallery.some((x) => x.t === t)) gallery.push({ t, word, who, url: board.thumb() }); }, 900);
    remember(word);
  }
}
function remember(word) { if (word) store("recent", JSON.stringify([...loadList("recent").filter((w) => w !== word), word].slice(-700))); }
function showOrder(s) {
  $("order").innerHTML = `<div class="card"><h2>그리는 순서를 무작위로 정했어요</h2><ul>${s.players.map((p, i) => `<li><b>${i + 1}</b>${face(p.seat)}${esc(p.name)}${p.id === myId ? " (나)" : ""}</li>`).join("")}</ul></div>`;
  $("order").classList.remove("hidden");
  const hide = () => $("order").classList.add("hidden");
  $("order").onclick = hide; clearTimeout(showOrder.t); showOrder.t = setTimeout(hide, 2500);
}

// ---------- 대기실 ----------
function renderLobby() {
  show("lobby");
  const s = state, host = s.hostId === myId, st = s.settings;
  $("lobby-title").textContent = practice ? "혼자 연습하기" : "친구를 기다리는 중";
  $("lobby-code").innerHTML = practice ? "" : `방 번호 <b>${code}</b>`;
  $("lobby-players").innerHTML = s.players.map((p, i) => `<li>${face(i)}${esc(p.name)}${p.id === myId ? " (나)" : ""}${p.id === s.hostId ? '<span class="tag">방장</span>' : ""}${p.bot ? '<span class="tag">로봇</span>' : ""}${host && p.id !== myId && !p.bot ? `<button class="small-button" data-kick="${esc(p.id)}">내보내기</button>` : ""}</li>`).join("") + Array.from({ length: (practice ? 7 : 8) - s.players.length }, () => '<li class="empty">빈 자리</li>').join("");
  $("lobby-players").querySelectorAll("[data-kick]").forEach((b) => (b.onclick = () => kick(b.dataset.kick)));
  $("bot-row").classList.toggle("hidden", !practice);
  $("bot-add").disabled = s.players.length >= 7; $("bot-remove").disabled = s.players.length <= 2;
  seg("set-level", LEVEL_OPTIONS, st.level, "level"); seg("set-time", E.TIME_OPTIONS.map((x) => [x, `${x}초`]), st.drawSec, "drawSec");
  seg("set-laps", E.LAP_OPTIONS.map((x) => [x, `${x}번`]), st.laps, "laps"); seg("set-finish", [["first", "한 명이 맞히면"], ["everyone", "모두 맞히면"]], st.finish, "finish");
  $("settings-who").textContent = host ? "" : "(방장이 정해요)";
  $("lobby-chat").classList.toggle("hidden", practice); $("lobby-chat").parentElement.classList.toggle("solo", practice);
  const enough = s.players.length >= E.MIN_PLAYERS;
  $("start").classList.toggle("hidden", !host); $("start").disabled = !enough;
  $("lobby-hint").textContent = !host ? "방장이 시작하길 기다리는 중…" : enough ? `${s.players.length}명 모였어요. 준비되면 시작하세요!` : "친구가 들어오길 기다리는 중…";
}
function seg(id, options, value, key) {
  const box = $(id); box.innerHTML = "";
  for (const [v, label] of options) {
    const b = document.createElement("button");
    b.textContent = label; b.setAttribute("aria-pressed", String(v === value)); b.disabled = state.hostId !== myId;
    b.onclick = () => { if (v !== value) { play("tap"); act((s) => E.setSettings(s, myId, { [key]: v })); } };
    box.append(b);
  }
}
function kick(id) { const p = E.findPlayer(state, id); if (p && confirm(`${E.eul(p.name)} 방에서 내보낼까요?`)) act((s) => E.kick(s, myId, id, now())); }

// ---------- 그림 주고받기 ----------
let board = null, pen = null, sender = null, receiver = null, boardKey = null, sending = false;
let color = 0, size = 1, tool = "pen", curOp = null, curPt = null;
const keyOf = (s) => `${s.game}-${s.turnNo}`;
const iDraw = () => state?.phase === "draw" && E.isDrawer(state, myId);
function ensureBoard() {
  if (board) return;
  board = createBoard($("board"));
  sender = createSender((i, data) => net.setPart(code, i, data).catch(() => {}));
  receiver = createReceiver((i, cb) => net.watchPart(code, i, cb), (ops) => board.sync(ops));
  pen = attachPen($("board"), {
    enabled: iDraw, tool: () => ({ fill: tool === "fill" }),
    onStart(x, y, erase) {
      if (!beginSending()) return;
      const e = erase || tool === "erase";
      startOp([0, e ? 1 : color, e ? SIZES[Math.max(1, size)] * 1.5 : SIZES[size], x, y]);
    },
    onPoint(x, y) {
      if (!curOp) return;
      if (sender.stuffed) return;
      if (sender.full) startOp([4, curOp[1], curOp[2], curPt[0], curPt[1]]);
      const dx = x - curPt[0], dy = y - curPt[1];
      curOp.push(dx, dy); curPt = [x, y];
      board.extend(curOp, (curOp.length - 3) / 2 - 1);
      sender.grew(String(dx).length + String(dy).length + 2);
    },
    onEnd(cancel) { if (curOp && cancel) addOp([3]); curOp = null; },
    onFill(x, y) { if (beginSending() && x >= 0 && y >= 0) addOp([1, color, x, y]); },
  });
}
function startOp(op) { curOp = op; curPt = [op[3], op[4]]; addOp(op); }
function addOp(op) {
  if (sender.stuffed) return toast("그림을 너무 많이 그려서 더 보낼 수 없어요.");
  board.push(op); sender.add(op);
  if (!state.inked) net.update(code, (s) => (s ? E.markInked(s, myId) : undefined)).catch(() => {});
}
// 새로고침한 출제자는 저장된 그림을 이어서 그려요
function beginSending() {
  if (!iDraw()) return false;
  if (!sending) { sender.resume(boardKey, receiver.parts.map((p) => p.map((o) => o.slice()))); receiver.stop(); sending = true; }
  return true;
}
function openBoard() {
  const k = keyOf(state);
  if (boardKey === k) return;
  boardKey = k; sending = false; curOp = null; board.clear(); tool = "pen"; color = 0; size = 1; paintTools();
  receiver.begin(k);
}
function stopDrawing() { boardKey = null; sending = false; curOp = null; if (receiver) receiver.stop(); if (board) board.clear(); }

// ---------- 게임 화면 ----------
let myOffers = null;
function offers() {
  const k = `${code}-${keyOf(state)}`;
  if (myOffers?.k === k) return myOffers.list;
  let saved = null; try { saved = JSON.parse(load("offer")); } catch { /* 새로 뽑아요 */ }
  myOffers = saved?.k === k ? saved : { k, list: offer(state.settings.level, state.used, loadList("recent")) };
  store("offer", JSON.stringify(myOffers));
  return myOffers.list;
}
async function choose(i) {
  const o = offers()[i];
  if (!o || state.phase !== "pick") return;
  const salt = Math.random().toString(36).slice(2, 10) + "z";
  await act((s) => E.chooseWord(s, myId, o.w, o.cat, salt, now()));
}
let coverHtml = "", listHtml = "", wordHtml = "", lastPhaseKey = "";
const put = (el, html, old) => { if (html !== old) el.innerHTML = html; return html; };
function renderGame() {
  show("game"); ensureBoard(); openBoard();
  const s = state, d = E.findPlayer(s, E.drawerId(s)), mineTurn = E.isDrawer(s, myId), host = s.hostId === myId;
  const drawing = iDraw();
  $("board").classList.toggle("can", drawing);
  $("tools").classList.toggle("hidden", !drawing); $("answer-form").classList.toggle("hidden", drawing);
  const solved = E.hasSolved(s, myId), guessing = s.phase === "draw" && !mineTurn && !solved;
  $("answer").placeholder = guessing ? "정답을 써 보세요" : "친구들에게 할 말을 써요";
  $("answer-send").textContent = guessing ? "맞히기" : "보내기";
  $("letters").classList.toggle("hidden", !(s.phase === "draw" && !mineTurn) || practice);
  $("letters").textContent = `글자로 썼어요 ${(s.votes || []).length}/${E.votesNeeded(s)}`;
  $("letters").disabled = (s.votes || []).includes(myId);
  $("round").textContent = s.phase === "over" ? "게임 끝" : `${s.at + 1} / ${s.order.length}번째 그림`;
  // 친구 목록
  const t = Date.now();
  listHtml = put($("players"), s.players.map((p) => {
    const isD = p.id === d?.id && s.phase !== "over", got = (s.solved || []).find((x) => x.id === p.id), b = bubbles.get(p.id), talk = b && b.until > t;
    const st = p.left ? "나갔어요" : talk ? esc(b.text) : isD ? (s.phase === "pick" ? "고르는 중" : "그리는 사람") : got ? `맞혔어요 +${got.pts}` : "";
    return `<li class="${p.id === myId ? "me" : ""} ${isD ? "drawing" : got ? "solved" : ""} ${p.left ? "gone" : ""}">${face(p.seat)}<div class="who"><div class="nm">${esc(p.name)}</div>${st ? `<div class="st ${talk ? "talk" : ""}">${st}</div>` : ""}</div><span class="sc">${p.score}</span>${host && !practice && p.id !== myId && !p.left && s.phase !== "over" ? `<button class="kick" data-kick="${esc(p.id)}" aria-label="${esc(p.name)} 내보내기">×</button>` : ""}</li>`;
  }).join(""), listHtml);
  // 가운데 안내
  let html = "", cls = "hidden";
  if (s.phase === "pick") {
    cls = "";
    html = mineTurn ? `<h2>무엇을 그릴까요?</h2><div class="picks">${offers().map((o, i) => `<button class="pick ${o.w.length > 9 ? "lng" : ""}" data-pick="${i}">${esc(o.w)}<small>${esc(o.cat)}</small></button>`).join("")}</div>` : `${face(d?.seat ?? 0)}<h2>${esc(E.iga(d?.name ?? "친구"))} 제시어를 고르고 있어요</h2>`;
  } else if (s.phase === "show") {
    const word = E.wordOf(s), names = (s.solved || []).map((x) => E.findPlayer(s, x.id)?.name).join(", ");
    const why = { solved: `${names} 정답!`, time: names ? `${names} 정답!` : "아무도 못 맞혔어요", idle: "그림을 그리지 않아서 넘어가요", nopick: "제시어를 고르지 않아서 넘어가요", pass: "다음 그림으로 넘어가요", left: "그리던 친구가 나갔어요", letters: "글자로 쓴 그림이라 점수가 없어요" }[s.why];
    cls = "see"; html = `<div class="answer">${word ? `<h2>${esc(word)}</h2>` : ""}<p>${esc(why)}</p></div>`;
  }
  $("cover").className = cls;
  coverHtml = put($("cover"), html, coverHtml);
  const pk = `${keyOf(s)}-${s.phase}`;
  if (pk !== lastPhaseKey) { lastPhaseKey = pk; lastTick = -1; if (guessing && $("order").classList.contains("hidden")) $("answer").focus(); if (s.phase === "over") setTimeout(results, 600); }
  clockUi();
}
function clockUi() {
  const s = state;
  if (!s || !inPlay(s)) return;
  const over = s.phase === "over", ms = Math.max(0, E.phaseEnds(s) - now()), sec = over ? 0 : Math.ceil(ms / 1000);
  const full = (s.phase === "draw" ? s.settings.drawSec : s.phase === "pick" ? E.PICK_SEC : E.SHOW_SEC) * 1000;
  $("time").textContent = over ? "" : sec; $("time").classList.toggle("hurry", !over && sec <= 10 && s.phase === "draw");
  $("timebar").firstChild.style.width = over ? "0" : `${(100 * ms) / full}%`;
  let html = "", cls = "";
  if (s.phase === "draw") {
    const word = E.wordOf(s);
    if (E.isDrawer(s, myId) || E.hasSolved(s, myId)) { html = esc(word); if (word.length > 14) cls = "text-long"; }
    else {
      const h = E.hints(s, now());
      html = h.boxes.map((c) => `<i class="${c === " " ? "sp" : ""}">${c.trim()}</i>`).join("") + (h.cat ? `<small>${esc(h.cat)}</small>` : "");
      if (word.length > 7) cls = word.length > 12 ? "long xl" : "long";
    }
  }
  $("word").className = cls;
  wordHtml = put($("word"), html, wordHtml);
}
let lastTick = -1, asked = "", autoPick = "";
function tick() {
  const s = state;
  if (!s || screen !== "game" || s.phase === "over" || s.phase === "lobby") return;
  clockUi();
  if ([...bubbles.values()].some((b) => b.until && b.until <= Date.now())) { for (const [k, b] of bubbles) if (b.until <= Date.now()) bubbles.delete(k); renderGame(); }
  const left = E.phaseEnds(s) - now(), sec = Math.ceil(left / 1000), key = `${code}-${keyOf(s)}-${s.phase}`;
  if (s.phase === "draw" && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; play("tick"); }
  if (s.phase === "pick" && E.isDrawer(s, myId) && left < 1200 && autoPick !== key) { autoPick = key; choose(0); return; }
  if (s.phase === "draw" && E.isDrawer(s, myId) && !s.inked && board?.isBlank() && now() > s.phaseStart + 12000 && lastTick !== "ink") { lastTick = "ink"; toast("그림을 그려 주세요. 안 그리면 넘어가요."); }
  const grace = s.hostId === myId ? 0 : 2500, idleKey = `${key}${s.inked ? "" : "i"}`;
  const due = left + grace <= 0 || (s.phase === "draw" && !s.inked && now() >= s.phaseStart + E.IDLE_SEC * 1000 + grace);
  if (due && asked !== idleKey) { asked = idleKey; setTimeout(() => { if (asked === idleKey) asked = ""; }, 3000); sender?.flush(); net.update(code, (x) => (x ? E.advance(x, now()) : undefined)).catch(() => {}); }
  if (practice) driveBots();
}

// ---------- 도구 ----------
function paintTools() {
  $("colors").innerHTML = COLORS.map((c, i) => `<button data-c="${i}" class="${i === color && tool !== "erase" ? "on" : ""}" style="background:${c}" aria-label="${["검정", "하양", "회색", "빨강", "주황", "노랑", "초록", "청록", "하늘", "파랑", "보라", "분홍", "갈색", "살구"][i]}"></button>`).join("");
  $("sizes").innerHTML = SIZES.map((w, i) => `<button data-s="${i}" class="${i === size ? "on" : ""}" aria-label="굵기 ${i + 1}"><i style="width:${[4, 9, 16, 24][i]}px;height:${[4, 9, 16, 24][i]}px"></i></button>`).join("");
  document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
}
$("colors").onclick = (e) => { const b = e.target.closest("[data-c]"); if (b) { color = +b.dataset.c; if (tool === "erase") tool = "pen"; paintTools(); } };
$("sizes").onclick = (e) => { const b = e.target.closest("[data-s]"); if (b) { size = +b.dataset.s; if (tool === "fill") tool = "pen"; paintTools(); } };
document.querySelectorAll("[data-tool]").forEach((b) => (b.onclick = () => { tool = b.dataset.tool; paintTools(); }));
$("undo").onclick = () => { if (beginSending() && !board.isBlank()) addOp([3]); else if (iDraw() && board.ops.length) addOp([3]); };
$("wipe").onclick = () => { if (beginSending() && !board.isBlank()) addOp([2]); };
$("pass").onclick = () => { if (confirm("이 그림을 그만 그리고 넘길까요?")) act((s) => E.pass(s, myId, now())); };
$("letters").onclick = () => act((s) => E.voteLetters(s, myId, now()));
$("cover").onclick = (e) => { const b = e.target.closest("[data-pick]"); if (b) { play("tap"); choose(+b.dataset.pick); } };
$("players").onclick = (e) => { const b = e.target.closest("[data-kick]"); if (b) kick(b.dataset.kick); };

// ---------- 채팅과 정답 ----------
let chatT = -1, sent = [];
function renderChat() {
  const chat = state?.chat || [];
  const html = chat.map((m) => `<li class="${m.id === myId ? "mine" : ""} ${m.ok ? "ok" : ""}"><b>${esc(m.name)}</b>${esc(cleanText(m.text))}</li>`).join("");
  for (const id of ["lobby-chat-list", "chat-list"]) if ($(id)._h !== html) { $(id)._h = html; $(id).innerHTML = html; $(id).scrollTop = 1e6; }
  const fresh = chatT < 0 ? [] : chat.filter((m) => m.t > chatT);
  chatT = chat.length ? chat[chat.length - 1].t : 0;
  if (!fresh.length) return;
  fresh.forEach((m) => bubbles.set(m.id, { text: cleanText(m.text), until: Date.now() + 4000 }));
  if (fresh.some((m) => m.id !== myId && !m.ok)) play("chat");
  if (screen === "game") renderGame();
}
async function send(e) {
  e.preventDefault();
  const input = e.target.querySelector("input"), text = input.value.replace(/\s+/g, " ").trim().slice(0, 60), t = Date.now();
  if (!text || !code) return;
  sent = sent.filter((x) => t - x.t < 10000);
  if (sent.length && t - sent[sent.length - 1].t < 600) return toast("조금 천천히 보내 주세요.");
  if (sent.some((x) => x.text === text)) { input.select(); return toast("같은 말을 연속으로 보낼 수 없어요."); }
  if (sent.length >= 8) return toast("잠깐 쉬었다가 보내 주세요.");
  sent.push({ text, t });
  input.value = "";
  const close = state.phase === "draw" && !E.isDrawer(state, myId) && !E.hasSolved(state, myId) && E.isClose(state, text);
  if (await act((s) => E.say(s, myId, text, cleanText(text), now())) && close) toast("아까워요! 거의 맞았어요.");
}

// ---------- 결과 ----------
function closeModal() { if ($("modal").open) $("modal").close(); }
function openModal(html) { $("modal-content").innerHTML = html; if (!$("modal").open) $("modal").showModal(); $("modal-content").querySelectorAll("[data-close]").forEach((b) => (b.onclick = closeModal)); }
function results() {
  if (state?.phase !== "over") return;
  const r = E.ranking(state), win = r[0], host = state.hostId === myId;
  play("win");
  openModal(`<h2>${win?.id === myId ? "축하해요, 내가 1등!" : `${esc(win?.name ?? "")}의 승리!`}</h2>${r.map((p, i) => `<div class="rank ${i ? "" : "top"}">${i + 1}${face(p.seat)}<span>${esc(p.name)}${p.id === myId ? " (나)" : ""}</span>맞힌 문제 ${p.hits}개 · ${p.score}점</div>`).join("")}${gallery.length ? `<div class="gallery" tabindex="0" aria-label="오늘의 그림">${gallery.map((g) => `<figure><img src="${g.url}" alt="${esc(g.word)} 그림"><figcaption>${esc(g.word)} · ${esc(g.who)}</figcaption></figure>`).join("")}</div>` : ""}<div class="modal-foot">${host ? "" : '<p style="margin:0;flex:1">방장이 다시 하기를 누르면 대기실로 가요.</p>'}<button class="small-button" id="end-home">처음으로</button>${host ? '<button class="main-button" id="again">다시 하기</button>' : ""}</div>`);
  if (host) $("again").onclick = () => act((s) => E.backToLobby(s, myId));
  $("end-home").onclick = () => { closeModal(); goHome(); };
}
$("rules").onclick = () => openModal(`<h2>게임 방법</h2><ol><li>한 명씩 돌아가며 그림을 그려요. 제시어 3개 중에서 하나를 골라요.</li><li>나머지는 그림을 보고 답을 써요. 띄어쓰기는 틀려도 괜찮아요.</li><li>빨리 맞힐수록 점수가 높아요. (5~10점) 누가 맞히면 그린 사람도 점수를 받아요.</li><li>시간이 절반 지나면 주제가, 조금 남으면 첫 글자의 초성이 나와요.</li><li>글자를 쓰면 안 돼요. 친구들이 <b>글자로 썼어요</b>를 누르면 점수가 없어져요.</li><li>크롬북 펜, 손가락, 마우스로 그릴 수 있어요.</li></ol><div class="modal-foot"><button class="main-button" data-close>알겠어요</button></div>`);

// ---------- 연습 로봇 ----------
const bots = new Map();
function driveBots() {
  const s = state, d = E.findPlayer(s, E.drawerId(s)), t = now();
  if (d?.bot && s.phase === "pick" && t > s.phaseStart + 2500 && !bots.has(`p${s.turnNo}`)) {
    bots.set(`p${s.turnNo}`, 1);
    const names = Object.keys(SKETCHES), left = names.filter((w) => !(s.used || []).includes(w)), pool = left.length ? left : names, w = pool[Math.floor(Math.random() * pool.length)];
    act((x) => E.chooseWord(x, d.id, w, WORDS.find((y) => y.w === w)?.cat || "그림", Math.random().toString(36).slice(2, 10) + "z", now()));
  }
  if (s.phase !== "draw") return;
  if (d?.bot) {
    let j = bots.get(`d${s.turnNo}`);
    if (!j) { const steps = []; SKETCHES[E.wordOf(s)].forEach((op, i) => { if (op[0] === 0) for (let n = 5; n < op.length + 4; n += 4) steps.push([i, Math.min(n, op.length)]); else steps.push([i, op.length]); }); j = { steps, ops: SKETCHES[E.wordOf(s)] }; bots.set(`d${s.turnNo}`, j); }
    const time = Math.min(30000, s.settings.drawSec * 450), at = j.steps[Math.min(j.steps.length - 1, Math.floor(((t - s.phaseStart) / time) * j.steps.length))];
    if (at && at !== j.at) { j.at = at; net.setPart(code, 0, { k: keyOf(s), ops: j.ops.slice(0, at[0] + 1).map((o, i) => (i === at[0] ? o.slice(0, at[1]) : o)) }); }
    if (!s.inked) net.update(code, (x) => E.markInked(x, d.id));
  }
  for (const p of E.guessers(s)) {
    if (!p.bot || E.hasSolved(s, p.id) || !s.inked) continue;
    const k = `g${s.turnNo}${p.id}`;
    if (!bots.has(k)) { bots.set(k, t + 9000 + Math.random() * 9000); continue; }
    if (t < bots.get(k)) continue;
    bots.set(k, t + 6000 + Math.random() * 8000);
    const word = E.wordOf(s), same = WORDS.filter((w) => w.lv < 2 && w.w !== word && w.w.length === word.length);
    const right = Math.random() < 0.1 + (0.35 * (t - s.phaseStart)) / (s.settings.drawSec * 1000), g = right ? word : same[Math.floor(Math.random() * same.length)]?.w || "모르겠어요";
    net.update(code, (x) => (x?.phase === "draw" ? E.say(x, p.id, g, g, now()) : undefined)).catch(() => {});
    break;
  }
}

// ---------- 방 목록 ----------
let rooms = {}, lobbyKey = "", lobbyCode = null, lobbyBad = false;
function syncLobby() {
  if (practice || !online || !state) return;
  const h = E.findPlayer(state, state.hostId);
  if (state.hostId !== myId || state.phase !== "lobby" || state.players.length >= E.MAX_PLAYERS) return unpublish();
  const k = `${code}|${h.name}|${state.players.length}`;
  if (k === lobbyKey) return;
  lobbyKey = k; lobbyCode = code;
  online.setLobby(code, { host: h.name, count: state.players.length, max: E.MAX_PLAYERS, ts: state.createdAt }).catch(() => {});
}
function unpublish() { if (lobbyCode && online) online.setLobby(lobbyCode, null).catch(() => {}); lobbyCode = null; lobbyKey = ""; }
function renderRooms() {
  const list = Object.entries(rooms).filter(([c, r]) => /^\d{4}$/.test(c) && r && r.count < r.max && Date.now() - (r.ts || 0) < 3 * 3600e3).sort((a, b) => a[1].ts - b[1].ts);
  $("room-list").innerHTML = list.length ? list.map(([c, r]) => `<li class="room-item"><div><b>${esc(r.host)}의 방</b><span>${Number(r.count)}/${Number(r.max)}명</span></div><button class="small-button" data-room="${c}">들어가기</button></li>`).join("") : `<li class="room-empty">${!online ? "온라인에 연결되지 않았어요." : lobbyBad ? "방 목록을 불러오지 못했어요.<br>방 번호로 들어가 주세요." : "아직 열린 방이 없어요."}</li>`;
}
$("room-list").onclick = (e) => { const b = e.target.closest("[data-room]"); if (b && needName()) joinRoom(b.dataset.room); };

// ---------- 첫 화면 그림 ----------
function homeArt() {
  const b = createBoard($("home-canvas")), names = Object.keys(SKETCHES);
  let i = Math.floor(Math.random() * names.length), steps = [], at = 0, hold = 0;
  const next = () => { b.clear(); const ops = SKETCHES[names[i++ % names.length]]; steps = ops.flatMap((op, n) => (op[0] === 0 ? Array.from({ length: Math.ceil((op.length - 5) / 4) + 1 }, (_, k) => [n, Math.min(op.length, 5 + k * 4)]) : [[n, op.length]])).map(([n, l]) => ops.slice(0, n + 1).map((o, k) => (k === n ? o.slice(0, l) : o))); at = 0; hold = 0; };
  next();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return b.sync(steps[steps.length - 1]);
  setInterval(() => { if (screen !== "home" || document.hidden) return; if (at < steps.length) b.sync(steps[at++]); else if (++hold > 60) next(); }, 40);
}
async function checkVersion() {
  if (location.protocol === "file:") return;
  try {
    const r = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" }), v = r.ok ? (await r.text()).trim() : "";
    if (v && v !== VERSION) { if (sessionStorage.getItem("dq-reloaded") !== v) { sessionStorage.setItem("dq-reloaded", v); location.reload(); } else toast("새 버전이 있어요. Ctrl+Shift+R을 눌러 주세요.", 8000); }
  } catch { /* 확인 못 해도 진행 */ }
}

async function main() {
  fitStage(); addEventListener("resize", fitStage);
  homeArt(); paintSound(); paintTools(); checkVersion();
  $("name").value = load("name") || "";
  $("sound").onclick = () => { soundOn = !soundOn; store("sound", soundOn ? "on" : "off"); paintSound(); play("tap"); };
  $("home-btn").onclick = $("leave").onclick = goHome;
  $("lobby-form").onsubmit = $("answer-form").onsubmit = send;
  $("create").onclick = createRoom; $("practice").onclick = startPractice;
  $("join").onclick = () => { if (needName()) joinRoom($("code").value.trim()); };
  $("start").onclick = () => act((s) => E.startGame(s, myId, Math.random, now()));
  $("bot-add").onclick = () => act((s) => { const i = BOTS.findIndex((_, k) => !E.findPlayer(s, `bot${k + 1}`)); return i < 0 ? s : E.addBot(s, myId, `bot${i + 1}`, BOTS[i]); });
  $("bot-remove").onclick = () => act((s) => { if (s.players.length > 2) s.players.pop(); return s; });
  setInterval(tick, 200);
  online = await self.Net.connect(self.FIREBASE_CONFIG);
  if (!practice) net = online;
  const badge = $("mode-badge");
  if (online) {
    badge.textContent = "온라인으로 연결됐어요"; badge.className = "online"; $("create").disabled = false;
    online.watchLobby((all) => { rooms = all; lobbyBad = false; renderRooms(); }, () => { lobbyBad = true; renderRooms(); });
    const saved = load("room");
    if (saved && !practice) await joinRoom(saved, true);
  } else { badge.textContent = "온라인 연결 안 됨 · 혼자 연습은 할 수 있어요"; badge.className = "offline"; }
  renderRooms();
}
main().catch((e) => { console.error(e); $("mode-badge").textContent = "시작하지 못했어요. 새로고침해 주세요."; });
// 테스트용
self.__dq = { get state() { return state; }, myId, get net() { return net; }, get code() { return code; }, get board() { return board; }, get gallery() { return gallery; }, E };
