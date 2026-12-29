// 물감 숨바꼭질 — 화면과 버튼, 3D 세상, 친구 위치를 연결하는 코드
import * as E from "./engine.mjs?v=20261228-0522";
import { createWorld, makeCharacter, POSES, WHITE, BOUNDS, paintURL, paintAverage } from "./world.mjs?v=20261228-0522";
const VERSION = "20261228-0522";
const { cleanText } = self.ChatFilter;
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const swatchCss = (p) => (typeof p === "number" ? hex(p) : `center/cover url(${paintURL(p)})`);
const hex = (n) => "#" + (n >>> 0).toString(16).padStart(6, "0").slice(-6);

// ---------- 그림 ----------
const paths = {
  sound: '<path d="M4 9.5h4l5-4v13l-5-4H4Z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  muted: '<path d="M4 9.5h4l5-4v13l-5-4H4Z"/><path d="m17 10 4 4m0-4-4 4"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M6 9.5V20h12V9.5"/>',
  book: '<path d="M4 5.5C7 4 9.5 4.3 12 6c2.5-1.7 5-2 8-.5V19c-3-1.4-5.5-1.1-8 .5-2.5-1.6-5-1.9-8-.5Z"/><path d="M12 6v13.5"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ""}</svg>`;
document.querySelectorAll("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
// 자리마다 대기실에서 보여 줄 색 (게임 안에서는 모두 하얀 몸으로 시작해요)
const SEAT_COLORS = ["#7fb8f0", "#f59a83", "#b79be8", "#7fd0a2", "#f2c14e", "#f48fb1"];
const blob = (i) => `<span class="blob" style="--c:${SEAT_COLORS[i % SEAT_COLORS.length]}"></span>`;

// ---------- 저장 ----------
const PREFIX = "ph";
function load(key) { try { return localStorage.getItem(`${PREFIX}-${key}`); } catch { return null; } }
function store(key, value) { try { if (value === null) localStorage.removeItem(`${PREFIX}-${key}`); else localStorage.setItem(`${PREFIX}-${key}`, value); } catch { /* 저장 못 해도 진행 */ } }
let myId = load("id");
if (!myId) { myId = "p" + Math.random().toString(36).slice(2, 10); store("id", myId); }

// ---------- 소리 ----------
let soundOn = load("sound") !== "off";
let audioCtx = null;
function tone(freq = 440, duration = 0.09, type = "sine", vol = 0.05) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + duration);
  } catch { /* 소리 없이 진행 */ }
}
const melody = (notes, gap = 0.09, type = "triangle") => notes.forEach((f, i) => setTimeout(() => tone(f, gap * 1.6, type), i * gap * 1000));
const SOUNDS = {
  tap: () => tone(620, 0.05, "triangle", 0.04),
  pick: () => melody([880, 1175], 0.05, "sine"),
  paint: () => melody([523, 659, 784], 0.05, "triangle"),
  pose: () => tone(330, 0.08, "triangle", 0.05),
  join: () => melody([523, 659], 0.08),
  start: () => melody([392, 523, 659, 784], 0.1),
  seek: () => melody([784, 659, 523, 392, 523, 784], 0.08, "square"),
  found: () => melody([988, 784, 1175], 0.07, "square"),
  caught: () => melody([440, 349, 262], 0.12, "sawtooth"),
  miss: () => tone(160, 0.14, "square", 0.05),
  tick: () => tone(900, 0.04, "square", 0.03),
  chat: () => tone(1046, 0.06, "sine", 0.04),
  win: () => melody([523, 659, 784, 1046, 784, 1046], 0.1),
  lose: () => melody([392, 349, 330, 262], 0.13),
  bad: () => tone(200, 0.12, "square", 0.04),
};
const play = (name) => SOUNDS[name]?.();
function paintSound() {
  $("sound").innerHTML = icon(soundOn ? "sound" : "muted");
  $("sound").setAttribute("aria-label", soundOn ? "소리 끄기" : "소리 켜기");
  $("sound").title = soundOn ? "소리 끄기" : "소리 켜기";
}

// ---------- 상태 ----------
let online = null, net = null, roomCode = null, unsubscribe = null;
let state = null, practice = false, seenGame = -1, seenEv = 0, prevSummary = null, announcedOver = false;
let activeScreen = "home";
const now = () => (net ? net.now() : Date.now());
const inPlay = (s = state) => s && s.phase !== "lobby";
const iga = E.iga, eul = E.eul;

let toastTimer;
function toast(text, ms = 2600) {
  $("toast").textContent = text;
  $("toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("visible"), ms);
}

function show(id) {
  for (const s of ["home", "lobby", "game"]) $(s).classList.toggle("hidden", s !== id);
  $("home-btn").classList.toggle("hidden", id === "home");
  $("lobby-chat").classList.toggle("hidden", practice);
  $("game-chat").classList.toggle("hidden", practice);
  $("lobby").classList.toggle("no-chat", practice);
  if (id !== "game") { releaseMouse(); if (world) world.stop(); }
  if (id === "home") { $("chat-peek").classList.add("hidden"); $("order").classList.add("hidden"); if ($("modal").open) $("modal").close(); }
  document.body.dataset.screen = id;
  activeScreen = id;
}

async function act(change) {
  try {
    await net.update(roomCode, (s) => {
      if (!s) throw new Error("방이 사라졌어요.");
      return change(s);
    });
    return true;
  } catch (e) {
    toast(e.message || "문제가 생겼어요. 다시 해 주세요.");
    play("bad");
    return false;
  }
}

// ---------- 1366×650 판을 창에 맞춰 통째로 확대·축소 ----------
let scale = 1;
function fitStage() {
  scale = Math.max(0.3, Math.min(window.innerWidth / 1366, window.innerHeight / 650));
  document.documentElement.style.setProperty("--s", String(scale));
  document.documentElement.style.setProperty("--left", `${Math.max(0, (window.innerWidth - 1366 * scale) / 2)}px`);
  if (world) world.resize(1366, 589, Math.min(1.25, (window.devicePixelRatio || 1) * scale));
}

// ---------- 방 들어가기 / 나가기 ----------
function watch(code) {
  if (unsubscribe) unsubscribe();
  roomCode = code;
  state = null;
  seenGame = -1; seenEv = 0; prevSummary = null; announcedOver = false;
  resetChat();
  return new Promise((resolve) => {
    let first = true;
    unsubscribe = net.subscribe(code, (s) => {
      if (first) { first = false; if (s) seenEv = s.evN || 0; resolve(s); }
      receive(s);
    });
  });
}

function leaveRoom() {
  unpublishLobby();
  if (unsubscribe) unsubscribe();
  unsubscribe = null;
  stopPositions();
  roomCode = null;
  state = null;
  if (!practice) store("room", null);
  practice = false;
  bots.clear();
  net = online;
  show("home");
  renderOpenRooms();
}

async function goHome() {
  if (!roomCode) return show("home");
  const me = state && E.findPlayer(state, myId);
  if (state && inPlay(state) && state.phase !== "over" && me && !me.left && !practice) {
    releaseMouse();
    if (!window.confirm("게임을 그만두고 처음 화면으로 갈까요?\n남은 친구들은 계속 게임을 해요.")) return;
  }
  unpublishLobby();
  if (state && me) {
    if (me.seat !== undefined && !practice) net.setPos?.(roomCode, me.seat, null).catch(() => {});
    await act((s) => {
      E.leaveGame(s, myId, now());
      return s.players.some((p) => !p.left && !p.bot) ? s : null; // 아무도 없으면 방을 지워요
    });
  }
  leaveRoom();
}

function myName() { return $("name").value.trim(); }
function needName() {
  const name = myName();
  if (!name) { $("name").focus(); toast("이름을 먼저 써 주세요."); return null; }
  store("name", name);
  return name;
}

async function createRoom() {
  const name = needName();
  if (!name || !online) return;
  const button = $("create");
  button.disabled = true;
  button.textContent = "방 만드는 중…";
  try {
    net = online; practice = false;
    for (let tries = 0; tries < 8; tries++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const made = await net.update(code, (s) => (s ? undefined : E.createRoom(myId, name, now())));
      if (made) { store("room", code); await watch(code); return; }
    }
    toast("방을 만들지 못했어요. 다시 눌러 주세요.");
  } catch (e) {
    console.error(e);
    toast("방을 만들지 못했어요. 인터넷 연결을 확인해 주세요.");
  } finally {
    button.disabled = !online;
    button.textContent = "새 방 만들기";
  }
}

async function joinRoom(code, { silent = false } = {}) {
  const name = myName() || load("name");
  if (!name) { $("name").focus(); return toast("이름을 먼저 써 주세요."); }
  if (!/^\d{4}$/.test(code)) return toast("방 번호 4자리를 써 주세요.");
  if (!online) return toast("지금은 온라인에 연결되지 않았어요.");
  store("name", name);
  net = online; practice = false;
  const current = await watch(code);
  const fail = (msg) => { leaveRoom(); if (!silent) toast(msg); };
  if (!current) return fail("그런 방이 없어요. 번호를 다시 확인해 주세요.");
  const meNow = E.findPlayer(current, myId);
  if (meNow && meNow.left) return fail("이미 나온 방이에요.");
  if (!meNow) {
    try {
      await net.update(code, (s) => { if (!s) throw new Error("그런 방이 없어요."); return E.addPlayer(s, myId, name); });
    } catch (e) { return fail(e.message); }
  }
  store("room", code);
}

const BOT_NAMES = ["콩이", "모찌", "보리", "두부", "구름"];
async function startPractice() {
  const name = myName() || load("name") || "나";
  unpublishLobby();
  if (unsubscribe) unsubscribe();
  practice = true;
  net = self.Net.memoryBackend();
  await net.update("연습", () => {
    const s = E.createRoom(myId, name, now());
    E.addBot(s, myId, "bot1", BOT_NAMES[0]);
    E.addBot(s, myId, "bot2", BOT_NAMES[1]);
    return s;
  });
  await watch("연습");
}

// ---------- 새 상태 받기 ----------
function receive(s) {
  const before = state;
  state = s;
  if (s && s.ev && s.ev.n > seenEv) { seenEv = s.ev.n; if (before && inPlay(before) && (s.game || 0) === (before.game || 0)) effect(s, s.ev); }
  render();
}

function effect(s, ev) {
  const seeker = E.seekerId(s);
  if (ev.kind === "seek") {
    play("seek");
    toast(seeker === myId ? "찾기 시작! 친구들을 찾아요." : "술래가 눈을 떴어요! 움직이면 들킬 수 있어요.");
  } else if (ev.kind === "found") {
    const target = E.findPlayer(s, ev.target);
    if (ev.target === myId) { play("caught"); toast("앗, 찾혔어요! 이제 유령이 되어 구경해요.", 3500); }
    else { play("found"); toast(`${iga(target?.name ?? "친구")} 찾혔어요!`); }
    flash();
  } else if (ev.kind === "round") {
    play("start");
    resetMyLook();
  } else if (ev.kind === "roundEnd") {
    const survived = E.stillHidden(s).some((p) => p.id === myId);
    if (seeker === myId) play(Object.keys(s.found || {}).length ? "win" : "lose");
    else play(survived ? "win" : "lose");
  }
}
function flash() { const f = document.createElement("div"); f.className = "flash"; $("game").append(f); setTimeout(() => f.remove(), 600); }

function summary(s) {
  return { phase: s.phase, count: s.players.length, game: s.game || 0, left: s.players.filter((p) => p.left).map((p) => p.id).join(",") };
}
function react(s) {
  const prev = prevSummary, cur = summary(s);
  prevSummary = cur;
  if (!prev) return;
  if (cur.phase === "lobby") { if (prev.phase === "lobby" && cur.count > prev.count) play("join"); if (prev.phase !== "lobby" && $("modal").open) $("modal").close(); return; }
  if (prev.phase === "lobby" || cur.game !== prev.game) { showOrder(s); announcedOver = false; return; }
  if (cur.left !== prev.left) {
    s.players.filter((p) => p.left && !prev.left.split(",").includes(p.id) && p.id !== myId).forEach((p) => toast(`${iga(p.name)} 나갔어요.`));
  }
}

function showOrder(s) {
  const box = $("order");
  box.innerHTML = `<div class="order-card"><h2>술래 순서를 무작위로 정했어요</h2><ol class="order-list">${s.players.map((p, i) => `<li><span class="order-no">${i + 1}</span>${blob(p.seat ?? i)}<span>${esc(p.name)}${p.id === myId ? " (나)" : ""}</span></li>`).join("")}</ol><p>${s.players[0].id === myId ? "내가 첫 번째 술래예요!" : `첫 술래는 ${esc(s.players[0].name)}`}</p></div>`;
  box.classList.remove("hidden");
  clearTimeout(showOrder.t);
  showOrder.t = setTimeout(() => box.classList.add("hidden"), 3500);
  box.onclick = () => box.classList.add("hidden");
}

// ---------- 화면 그리기 ----------
function render() {
  if (!roomCode) return show("home");
  if (!state) { leaveRoom(); return toast("방이 사라졌어요."); }
  const me = E.findPlayer(state, myId);
  if (!me || me.left) {
    if (!me && state.phase === "lobby" && !(state.kicked || []).includes(myId)) return; // 들어가는 중
    const kicked = (state.kicked || []).includes(myId);
    leaveRoom();
    return toast(kicked ? "방장이 나를 방에서 내보냈어요." : "이미 게임이 시작된 방이에요.");
  }
  react(state);
  syncLobby();
  if (state.phase === "lobby") { stopPositions(); renderLobby(); }
  else renderGame();
  renderChat();
}

// ---------- 대기실 ----------
function renderLobby() {
  show("lobby");
  const isHost = state.hostId === myId;
  $("lobby-title").textContent = practice ? "혼자 연습하기" : "친구를 기다리는 중";
  $("lobby-sub").textContent = practice ? "로봇 친구들과 연습해요. 준비되면 시작하세요." : "친구들은 첫 화면의 방 목록에서 이 방을 눌러요";
  const codeBox = $("lobby-code");
  codeBox.classList.toggle("hidden", practice);
  if (!practice) {
    codeBox.innerHTML = `<span class="code-label">방 번호</span>${[...roomCode].map((d) => `<b>${d}</b>`).join("")}`;
    codeBox.setAttribute("aria-label", `방 번호 ${roomCode}`);
  }
  $("lobby-players").innerHTML = "";
  state.players.forEach((p, i) => {
    const li = document.createElement("li");
    li.innerHTML = `${blob(i)}<span class="pname">${esc(p.name)}${p.id === myId ? " (나)" : ""}</span>${p.id === state.hostId ? '<span class="tag">방장</span>' : ""}${p.bot ? '<span class="tag bot">로봇</span>' : ""}`;
    if (isHost && p.id !== myId && !p.bot) {
      const kick = document.createElement("button");
      kick.className = "tiny-button";
      kick.textContent = "내보내기";
      kick.onclick = () => { if (window.confirm(`${eul(p.name)} 방에서 내보낼까요?`)) act((s) => E.kick(s, myId, p.id, now())); };
      li.append(kick);
    }
    $("lobby-players").append(li);
  });
  for (let i = state.players.length; i < E.MAX_PLAYERS; i++) {
    const li = document.createElement("li");
    li.className = "empty-seat";
    li.textContent = "빈 자리";
    $("lobby-players").append(li);
  }
  $("bot-row").classList.toggle("hidden", !practice);
  $("bot-add").disabled = state.players.length >= E.MAX_PLAYERS;
  $("bot-remove").disabled = !state.players.some((p) => p.bot) || state.players.length <= 2;
  const st = state.settings;
  renderSeg($("set-laps"), E.LAP_OPTIONS.map((r) => [r, `${r}번`]), st.laps, isHost, (v) => ({ laps: v }));
  renderSeg($("set-hide"), E.HIDE_OPTIONS.map((r) => [r, `${r}초`]), st.hideSec, isHost, (v) => ({ hideSec: v }));
  renderSeg($("set-seek"), E.SEEK_OPTIONS.map((r) => [r, r >= 120 ? `${Math.floor(r / 60)}분 ${r % 60 ? `${r % 60}초` : ""}`.trim() : `${r}초`]), st.seekSec, isHost, (v) => ({ seekSec: v }));
  $("settings-who").textContent = isHost ? "" : "(방장이 정해요)";
  const enough = state.players.length >= E.MIN_PLAYERS;
  $("start").classList.toggle("hidden", !isHost);
  $("start").disabled = !enough;
  $("lobby-hint").textContent = isHost ? (enough ? `${state.players.length}명 모였어요. 준비되면 시작하세요!` : "친구가 들어오길 기다리는 중…") : "방장이 시작하길 기다리는 중…";
}

function renderSeg(box, options, value, enabled, toSettings) {
  box.innerHTML = "";
  for (const [v, label] of options) {
    const b = document.createElement("button");
    b.className = "seg-button";
    b.textContent = label;
    b.setAttribute("aria-pressed", String(v === value));
    b.disabled = !enabled;
    b.onclick = () => { if (v === value) return; play("tap"); act((s) => E.setSettings(s, myId, toSettings(v))); };
    box.append(b);
  }
}

// ---------- 3D 세상 ----------
let world = null;
let myRole = null;             // 'hider' | 'seeker' | 'ghost'
let roleKey = "";
let picked = null;             // 뽑은 무늬
function ensureWorld() {
  if (world) return world;
  world = createWorld($("view"));
  fitStage();
  return world;
}

// 이번 판에서 내 역할
function roleOf(s, id) {
  if (!inPlay(s)) return "hider";
  if (E.isSeeker(s, id)) return "seeker";
  if (s.found?.[id]) return "ghost";
  return "hider";
}

function resetMyLook() {
  if (!world) return;
  world.setColors([WHITE, WHITE, WHITE]);
  world.setEyes(false);
  picked = null;
  paintTools();
}

function renderGame() {
  show("game");
  ensureWorld();
  if ((state.game || 0) !== seenGame) { seenGame = state.game || 0; startPositions(); roleKey = ""; }
  const role = state.phase === "over" ? "hider" : roleOf(state, myId);
  const key = `${state.game}-${state.round}-${role}`;
  if (key !== roleKey) {
    const fresh = roleKey.split("-").slice(0, 2).join("-") !== `${state.game}-${state.round}`;
    roleKey = key;
    myRole = role;
    world.setRole(role, { id: myId, spawn: fresh });
    if (fresh) resetMyLook();
    world.me.frozen = false;
  }
  world.start(onFrame);
  renderHud();
  if (state.phase === "over" && !announcedOver) { announcedOver = true; setTimeout(results, 900); }
}

// 다른 친구를 이번 판 규칙에 맞게 보이거나 숨기기
function applyVisibility() {
  if (!world || !state || !inPlay(state)) return;
  const seeker = E.seekerId(state);
  for (const p of state.players) {
    if (p.id === myId) continue;
    const data = positions.get(p.seat);
    if (!E.inGame(p) || !data) { world.removeOther(p.id); continue; }
    const isSeek = p.id === seeker && state.phase !== "over";
    const theirGhost = state.phase === "seek" && !!state.found?.[p.id];        // 찾힌 친구는 유령
    let visible = true;
    if (myRole === "seeker" && state.phase === "hide") visible = false;          // 술래는 눈을 감고 있어요
    if (theirGhost && myRole !== "ghost") visible = false;                       // 유령은 유령끼리만 보여요
    world.setOther(p.id, data, { seeker: isSeek, visible, ghost: theirGhost });
  }
}

// ---------- 위치 주고받기 ----------
const positions = new Map();   // seat → data
let posUnsubs = [];
let lastSent = "", lastSentAt = 0;
function startPositions() {
  stopPositions();
  for (const p of state.players) {
    if (p.id === myId) continue;
    const unsub = net.watchPos(roomCode, p.seat, (data) => {
      if (data && data.g !== state?.game) return; // 지난 게임 위치는 무시
      if (data) positions.set(p.seat, data); else positions.delete(p.seat);
    });
    posUnsubs.push(unsub);
  }
}
function stopPositions() {
  posUnsubs.forEach((u) => u && u());
  posUnsubs = [];
  positions.clear();
  if (world) world.clearOthers();
}
function sendPosition(force = false) {
  if (!state || !inPlay(state) || state.phase === "over") return;
  const me = E.findPlayer(state, myId);
  if (!me || me.seat === undefined) return;
  const snap = { ...world.snapshot(), g: state.game || 0, id: myId };
  const key = JSON.stringify(snap);
  const t = performance.now();
  if (!force && key === lastSent && t - lastSentAt < 2500) return;
  if (!force && t - lastSentAt < 110) return;
  lastSent = key; lastSentAt = t;
  net.setPos(roomCode, me.seat, snap).catch(() => {});
}

// ---------- 한 화면마다 ----------
function onFrame(dt) {
  if (!state || !inPlay(state)) return;
  world.me.frozen = (myRole === "seeker" && state.phase === "hide") || state.phase === "over";
  sendPosition();
  applyVisibility();
  if (practice) driveBots(dt);
  updateCrosshair();
}

let missUntil = 0;
function updateCrosshair() {
  const c = $("crosshair");
  c.classList.toggle("miss", performance.now() < missUntil);
  c.classList.toggle("hidden", state.phase === "over" || (myRole === "seeker" && state.phase === "hide"));
}

// ---------- 화면 위 정보 ----------
function secondsLeft() { return Math.max(0, Math.ceil((E.phaseEnds(state) - now()) / 1000)); }
const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
let hudHtml = "";
function renderHud() {
  const s = state, seeker = E.findPlayer(s, E.seekerId(s));
  const sec = s.phase === "over" ? 0 : secondsLeft();
  $("phase-name").textContent = s.phase === "hide" ? "숨는 시간" : s.phase === "seek" ? "찾는 시간" : s.phase === "result" ? "다음 판까지" : "게임 끝";
  $("phase-time").textContent = s.phase === "over" ? "" : mmss(sec);
  $("phase-pill").classList.toggle("hurry", s.phase !== "result" && sec <= 10 && s.phase !== "over");
  $("round-pill").textContent = s.phase === "over" ? "수고했어요!" : `${s.round} / ${s.order.length}판 · 술래 ${seeker?.id === myId ? "나" : seeker?.name ?? ""}`;
  // 친구 목록 (점수와 상태)
  const isHost = s.hostId === myId;
  const listHtml = s.players.map((p) => {
    const st = !E.inGame(p) ? ["", "나감"] : p.id === seeker?.id && s.phase !== "over" ? ["seeker", "술래"]
      : s.found?.[p.id] ? ["found", "찾혔어요"] : s.phase === "result" ? ["safe", "끝까지 숨음"] : ["", "숨는 중"];
    const kick = isHost && !practice && p.id !== myId && E.inGame(p) && s.phase !== "over" ? `<button class="kick" data-kick="${p.id}" title="${esc(p.name)} 내보내기">×</button>` : "";
    return `<li class="${p.id === myId ? "me" : ""} ${E.inGame(p) ? "" : "gone"}">${blob(p.seat)}<span class="pname">${esc(p.name)}</span><span class="st ${st[0]}">${st[1]}</span><span class="sc">${p.score}</span>${kick}</li>`;
  }).join("");
  // 바뀐 게 있을 때만 다시 그려요 (단추를 누르는 순간 사라지지 않게)
  if (listHtml !== hudHtml) { hudHtml = listHtml; $("hud-players").innerHTML = listHtml; }
  $("hud-players").querySelectorAll("[data-kick]").forEach((b) => (b.onclick = () => {
    const p = E.findPlayer(state, b.dataset.kick);
    releaseMouse();
    if (p && window.confirm(`${eul(p.name)} 방에서 내보낼까요?`)) act((x) => E.kick(x, myId, p.id, now()));
  }));
  // 아래 도구
  const hiding = myRole === "hider" && ["hide", "seek"].includes(s.phase);
  $("paint-bar").classList.toggle("hidden", !hiding);
  $("seek-bar").classList.toggle("hidden", !(myRole === "seeker" && s.phase === "seek"));
  $("seek-left").textContent = `남은 친구 ${E.stillHidden(s).length}명`;
  paintTools();
  renderCover(sec);
}

function renderCover(sec) {
  const s = state, cover = $("cover");
  const seeker = E.findPlayer(s, E.seekerId(s));
  if (s.phase === "hide" && myRole === "seeker") {
    cover.className = "cover";
    cover.innerHTML = `<h2>내가 술래예요!</h2><p>친구들이 숨는 동안 눈을 감고 기다려요.</p><div class="count">${sec}</div><div class="help"><span><kbd>W A S D</kbd>또는 방향키</span><span>움직이기</span><span><kbd>마우스</kbd></span><span>둘러보기</span><span><kbd>클릭</kbd>또는<kbd>F</kbd></span><span>가까이 보고 찾았다!</span><span><kbd>Space</kbd></span><span>점프</span></div>`;
  } else if (s.phase === "result") {
    const r = s.results?.[0];
    const found = Object.keys(s.found || {}).map((id) => E.findPlayer(s, id)).filter(Boolean);
    const safe = E.stillHidden(s);
    cover.className = "cover result";
    cover.innerHTML = `<h2>${r?.why === "seeker-left" ? "술래가 나갔어요" : safe.length ? "끝까지 숨은 친구가 있어요!" : `${esc(seeker?.name ?? "술래")}, 모두 찾았어요!`}</h2>
      <div class="res-list">${safe.map((p) => `<span class="res">${blob(p.seat)}${esc(p.name)}<small>숨기 성공 +${E.POINTS.survive}</small></span>`).join("")}${found.map((p) => `<span class="res found">${blob(p.seat)}${esc(p.name)}<small>찾힘</small></span>`).join("")}</div>
      <p>${seeker ? `술래 ${esc(seeker.name)}: ${found.length}명 찾아서 +${found.length * E.POINTS.find + (!safe.length && found.length ? E.POINTS.all : 0)}점` : ""}</p>
      <p>${s.seekerAt + 1 < s.order.length ? `${sec}초 뒤 다음 판` : `${sec}초 뒤 최종 성적`}</p>`;
  } else {
    cover.className = "cover hidden";
    cover.innerHTML = "";
  }
  const showHint = activeScreen === "game" && !mouseLocked && !cover.innerHTML && s.phase !== "over" && !(myRole === "seeker" && s.phase === "hide");
  $("click-hint").classList.toggle("hidden", !showHint || mouseHintSeen > 2);
}

function paintTools() {
  if (!world) return;
  const c = world.char;
  $("swatch").style.background = picked === null ? "repeating-linear-gradient(45deg,#fff 0 4px,#e3e9f2 4px 8px)" : swatchCss(picked);
  [0, 1, 2].forEach((i) => ($(`dot${i}`).style.background = swatchCss(c.colors[i])));
  document.querySelectorAll("[data-pose]").forEach((b) => b.classList.toggle("on", c.pose === b.dataset.pose));
  $("eyes").classList.toggle("on", c.eyesClosed);
  $("eyes").firstChild.textContent = c.eyesClosed ? "눈 뜨기" : "눈 감기";
}

// ---------- 내 행동 ----------
const canHide = () => state && myRole === "hider" && ["hide", "seek"].includes(state.phase);
function pickColor() {
  if (!canHide()) return;
  const r = world.pickColor();
  if (!r || r.paint === null) { play("bad"); return toast("가까이 있는 물건을 화면 가운데에 두고 뽑아요."); }
  picked = r.paint;
  play("pick");
  paintTools();
}
function paintPart(part) {
  if (!canHide()) return;
  if (picked === null) { play("bad"); return toast("먼저 색을 뽑아요. (E)"); }
  const c = world.char.colors.slice();
  if (part === "all") c.fill(picked); else c[part] = picked;
  world.setColors(c);
  play("paint");
  paintTools();
  sendPosition(true);
}
const POSE_ORDER = ["stand", "crouch", "flat", "wall"];
function setPose(p) {
  if (!canHide()) return;
  if (!world.setPose(p)) { play("bad"); return toast("위가 막혀서 일어날 수 없어요."); }
  play("pose");
  paintTools();
  sendPosition(true);
}
function toggleEyes() {
  if (!canHide()) return;
  world.setEyes(!world.char.eyesClosed);
  play("pose");
  paintTools();
  sendPosition(true);
}
function tryTag() {
  if (!state || state.phase !== "seek" || myRole !== "seeker") return;
  if (performance.now() < missUntil) return;
  const t = world.aimTarget(4.5);
  const target = t && E.findPlayer(state, t.id);
  if (!target || state.found?.[t.id] || !E.inGame(target)) {
    missUntil = performance.now() + 1200;
    play("miss");
    return;
  }
  act((s) => E.find(s, myId, t.id, now()));
}

// 마우스 잠그기 (둘러보기)
let mouseLocked = false, mouseHintSeen = 0;
function releaseMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener("pointerlockchange", () => {
  mouseLocked = document.pointerLockElement === $("view");
  if (mouseLocked) mouseHintSeen++;
  if (state && activeScreen === "game") renderCover(state.phase === "over" ? 0 : secondsLeft());
});
$("view").addEventListener("click", () => {
  if (!state || activeScreen !== "game") return;
  if (!mouseLocked) { $("view").requestPointerLock?.(); return; }
  if (myRole === "seeker") tryTag(); else pickColor();
});
document.addEventListener("keydown", (e) => {
  if (activeScreen !== "game" || $("modal").open) return;
  const typing = document.activeElement === $("game-chat-input");
  if (e.key === "Enter") {
    if (practice) return;
    if (!typing) { e.preventDefault(); releaseMouse(); $("game-chat-input").focus(); }
    return;
  }
  if (e.key === "Escape" && typing) { $("game-chat-input").blur(); return; }
  if (typing || ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  const k = e.code;
  if (k === "KeyE") pickColor();
  else if (k === "Digit1") paintPart(0);
  else if (k === "Digit2") paintPart(1);
  else if (k === "Digit3") paintPart(2);
  else if (k === "Digit4") paintPart("all");
  else if (k === "KeyC") setPose(POSE_ORDER[(POSE_ORDER.indexOf(world.char.pose) + 1) % POSE_ORDER.length]);
  else if (k === "KeyQ") toggleEyes();
  else if (k === "KeyF") tryTag();
});
$("pick").onclick = pickColor;
document.querySelectorAll("[data-part]").forEach((b) => (b.onclick = () => paintPart(b.dataset.part === "all" ? "all" : Number(b.dataset.part))));
document.querySelectorAll("[data-pose]").forEach((b) => (b.onclick = () => setPose(b.dataset.pose)));
$("eyes").onclick = toggleEyes;
$("tag").onclick = tryTag;
// 단추를 누른 뒤에도 키보드로 움직일 수 있게
document.querySelectorAll(".tool").forEach((b) => b.addEventListener("mouseup", () => b.blur()));

// ---------- 시간 ----------
let lastTick = -1, advAsked = "";
function tick() {
  if (!state || activeScreen !== "game" || !inPlay(state) || state.phase === "over") return;
  renderHud();
  const sec = secondsLeft();
  if (sec <= 5 && sec > 0 && sec !== lastTick && state.phase !== "result") { lastTick = sec; play("tick"); }
  // 시간이 다 되면 다음 단계로. 방장은 바로, 다른 친구는 조금 뒤에 (방장 화면이 꺼졌을 때를 위해)
  const grace = state.hostId === myId ? 0 : 2500;
  const key = `${roomCode}-${state.game}-${state.roundNo}-${state.phase}`;
  if (now() >= E.phaseEnds(state) + grace && advAsked !== key) {
    advAsked = key;
    net.update(roomCode, (s) => (s ? E.advance(s, now()) : undefined)).catch(() => {});
  }
}

// ---------- 결과 ----------
function openModal(html) {
  releaseMouse();
  $("modal-content").innerHTML = html;
  if (!$("modal").open) $("modal").showModal();
  $("modal-content").querySelectorAll("[data-close]").forEach((el) => (el.onclick = () => $("modal").close()));
}
function results() {
  if (!state || state.phase !== "over") return;
  const ranks = state.players.filter(E.inGame).sort((a, b) => b.score - a.score || b.survived - a.survived);
  const win = E.findPlayer(state, state.winner);
  const isHost = state.hostId === myId;
  play(win?.id === myId ? "win" : "lose");
  openModal(`<button class="dialog-close" data-close aria-label="닫기">×</button><div class="dialog-kicker">최종 성적표</div><h2>${win?.id === myId ? "축하해요, 내가 1등!" : `${esc(win?.name ?? "친구")}의 승리!`}</h2><div>${ranks.map((p, n) => `<div class="ranking"><span>${n + 1}. ${esc(p.name)}${p.id === myId ? " (나)" : ""}</span><b>${p.score}점 · 숨기 성공 ${p.survived}번 · 찾기 ${p.finds}명</b></div>`).join("")}</div><p class="panel-note">끝까지 숨으면 ${E.POINTS.survive}점, 술래가 한 명 찾을 때마다 ${E.POINTS.find}점, 모두 찾으면 ${E.POINTS.all}점 더</p>${isHost ? '<button class="action-button" id="play-again">같은 친구들과 다시 하기</button>' : '<p class="panel-note">방장이 다시 하기를 누르면 대기실로 가요.</p>'}<button class="secondary-button" id="result-home">처음으로</button>`);
  if (isHost) $("play-again").onclick = () => { $("modal").close(); act((s) => E.backToLobby(s, myId)); };
  $("result-home").onclick = () => { $("modal").close(); goHome(); };
}

$("rules").onclick = () => openModal(`<button class="dialog-close" data-close aria-label="닫기">×</button><div class="dialog-kicker">게임 방법</div><h2>물감 숨바꼭질</h2><ol>
<li><b>숨기:</b> 술래가 눈을 감은 동안 학교 어디든 가서 숨어요. 교실, 도서실, 미술실, 복도, 운동장이 있어요.</li>
<li><b>무늬 뽑기:</b> 물건을 화면 가운데에 두고 <b>E</b>(또는 클릭)를 누르면 그 색과 무늬를 뽑아요.</li>
<li><b>칠하기:</b> <b>1</b> 머리, <b>2</b> 몸, <b>3</b> 발, <b>4</b> 전부. 색만 아니라 나뭇결이나 벽돌 같은 무늬까지 그대로 입어요.</li>
<li><b>자세:</b> <b>C</b>로 서기·웅크리기·납작·벽 붙기. 웅크리면 책상 밑에도 들어가고, 벽 붙기를 하면 벽처럼 납작해져요. <b>Q</b>로 눈을 감으면 하얀 눈이 안 보여요.</li>
<li><b>술래:</b> 돌아다니며 이상한 곳을 찾아요. 친구를 화면 가운데에 두고 가까이에서 <b>클릭</b>(또는 <b>F</b>)! 틀리면 잠깐 못 눌러요.</li>
<li><b>점수:</b> 끝까지 숨으면 ${E.POINTS.survive}점, 술래는 한 명 찾을 때마다 ${E.POINTS.find}점, 모두 찾으면 ${E.POINTS.all}점 더. 술래는 판마다 바뀌어요.</li>
</ol><p class="panel-note">움직이기: W A S D 또는 방향키 · 달리기: Shift · 점프: Space · 채팅: Enter</p><button class="action-button" data-close>알겠어요</button>`);

// ---------- 연습 모드 로봇 ----------
const bots = new Map();   // id → { body, char-ish data, plan }
const WAYPOINTS = [
  [0, 4], [-10, 4], [10, 4], [-20, 6], [20, 6], [-8, 14], [8, 14], [0, 20], [-18, 22], [18, 22], [-22, 12], [22, 12], [0, 27], [-24, 27], [21, 9],
  [-13, -1], [0, -1], [13, -1], [-13, -4], [0, -4], [13, -4], [-18, -4], [18, -4],
  [-13, -7], [0, -7], [13, -7], [-17, -11], [-9, -11], [-13, -14.5], [-2, -12], [2, -12], [0, -14.5], [9, -11], [17, -11], [13, -14.5],
];
const LINKS = (() => {
  const near = (a, b, d) => Math.hypot(WAYPOINTS[a][0] - WAYPOINTS[b][0], WAYPOINTS[a][1] - WAYPOINTS[b][1]) <= d;
  const L = WAYPOINTS.map(() => []);
  const link = (a, b) => { if (!L[a].includes(b)) { L[a].push(b); L[b].push(a); } };
  for (let a = 0; a < 15; a++) for (let b = a + 1; b < 15; b++) if (near(a, b, 14)) link(a, b);
  [[15, 1], [16, 0], [17, 2], [15, 18], [16, 19], [17, 20], [18, 19], [19, 20], [18, 21], [20, 22], [18, 23], [19, 24], [20, 25],
    [23, 26], [23, 27], [26, 28], [27, 28], [26, 27], [24, 29], [24, 30], [29, 31], [30, 31], [29, 30], [25, 32], [25, 33], [32, 34], [33, 34], [32, 33]].forEach(([a, b]) => link(a, b));
  return L;
})();
function route(from, to) {
  const prev = new Map([[from, -1]]), q = [from];
  while (q.length) { const n = q.shift(); if (n === to) break; for (const m of LINKS[n]) if (!prev.has(m)) { prev.set(m, n); q.push(m); } }
  const path = [];
  for (let n = to; n !== -1 && n !== undefined; n = prev.get(n)) path.unshift(n);
  return path;
}
const nearestWp = (x, z) => WAYPOINTS.reduce((best, w, i) => (Math.hypot(w[0] - x, w[1] - z) < Math.hypot(WAYPOINTS[best][0] - x, WAYPOINTS[best][1] - z) ? i : best), 0);
const colorDist = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255)) / 441;

function botState(p) {
  let b = bots.get(p.id);
  if (!b || b.game !== state.game || b.roundNo !== state.roundNo) {
    const seek = E.isSeeker(state, p.id);
    const spawn = seek ? { x: 0, z: -4 } : { x: (Math.random() - 0.5) * 6, z: 3 + Math.random() * 2 };
    b = { game: state.game, roundNo: state.roundNo, body: { x: spawn.x, y: 0, z: spawn.z, vy: 0, ground: true, h: POSES.stand.h }, r: Math.PI, pose: "stand", colors: [WHITE, WHITE, WHITE], eyes: 0, path: [], goal: null, spot: null, stuck: 0, think: 0, chase: null, sent: 0 };
    bots.set(p.id, b);
  }
  return b;
}
function walk(b, tx, tz, speed, dt) {
  const dx = tx - b.body.x, dz = tz - b.body.z, d = Math.hypot(dx, dz);
  if (d < 0.25) return true;
  const step = Math.min(d, speed * dt);
  const bx = b.body.x, bz = b.body.z;
  world.physics.step(b.body, (dx / d) * step, (dz / d) * step, dt, false);
  b.r = Math.atan2(dx, dz);
  if (Math.hypot(b.body.x - bx, b.body.z - bz) < step * 0.3) b.stuck += dt; else b.stuck = 0;
  return false;
}
function driveBots(dt) {
  if (!state || !["hide", "seek", "result"].includes(state.phase)) return;
  for (const p of state.players) {
    if (!p.bot || !E.inGame(p)) continue;
    const b = botState(p);
    const seeking = E.isSeeker(state, p.id);
    if (state.phase === "result") { /* 가만히 */ }
    else if (!seeking && !state.found?.[p.id]) {
      // 숨는 로봇: 자리를 고르고 걸어가서 그 색으로 칠해요
      if (!b.spot) { b.spot = world.hideSpot(); b.path = route(nearestWp(b.body.x, b.body.z), nearestWp(b.spot.x, b.spot.z)).map((i) => WAYPOINTS[i]); b.path.push([b.spot.x, b.spot.z]); }
      if (state.phase === "hide" && b.path.length) {
        const [tx, tz] = b.path[0];
        if (walk(b, tx, tz, 4, dt)) b.path.shift();
        if (b.stuck > 1.2) { b.path.shift(); b.stuck = 0; }
      } else if (!b.settled) {
        if (state.phase === "seek" || !b.path.length) {
          if (b.path.length && state.phase === "seek") { b.body.x = b.spot.x; b.body.z = b.spot.z; } // 시간 안에 못 가면 그 자리로
          b.settled = true;
          b.colors = [b.spot.color, b.spot.color, b.spot.color];
          b.pose = b.spot.pose || "crouch";
          b.body.h = POSES[b.pose].h;
          b.eyes = Math.random() < 0.6 ? 1 : 0;
          b.r = b.spot.yaw;
        }
      }
    } else if (seeking && state.phase === "seek") seekerBot(p, b, dt);
    world.physics.step(b.body, 0, 0, dt, false);
    const data = { x: +b.body.x.toFixed(2), y: +b.body.y.toFixed(2), z: +b.body.z.toFixed(2), r: +b.r.toFixed(2), p: b.pose, c: b.colors, e: b.eyes, g: state.game || 0, id: p.id };
    positions.set(p.seat, data);
  }
}
// 술래 로봇: 돌아다니다가 잘 안 숨은 친구를 발견하면 다가가서 찾아요
function seekerBot(p, b, dt) {
  b.think -= dt;
  const meSeat = E.findPlayer(state, myId)?.seat;
  if (b.think <= 0) {
    b.think = 0.5;
    if (!b.chase) {
      for (const h of E.stillHidden(state)) {
        const pos = h.id === myId ? { ...world.snapshot() } : positions.get(h.seat);
        if (!pos) continue;
        const d = Math.hypot(pos.x - b.body.x, pos.z - b.body.z);
        if (d > 11 || !world.lineOfSight(b.body, pos)) continue;
        const bg = world.backgroundColor(b.body, pos);
        const camo = 1 - colorDist(paintAverage(pos.c?.[1] ?? WHITE), bg);
        const eyes = pos.e ? 0 : 0.12;
        const small = { stand: 1, crouch: 0.75, flat: 0.5 }[pos.p] || 1;
        const chance = Math.max(0.02, (1 - camo) * 0.9 + eyes) * small * (1 - d / 13);
        if (Math.random() < chance) { b.chase = h.id; break; }
      }
    }
  }
  if (b.chase) {
    const h = E.findPlayer(state, b.chase);
    const pos = b.chase === myId ? world.snapshot() : positions.get(h?.seat);
    if (!h || state.found?.[b.chase] || !pos) { b.chase = null; return; }
    const d = Math.hypot(pos.x - b.body.x, pos.z - b.body.z);
    walk(b, pos.x, pos.z, 4.4, dt);
    if (d < 1.6) {
      const id = b.chase;
      b.chase = null;
      net.update(roomCode, (s) => (s && s.phase === "seek" ? E.find(s, p.id, id, now()) : undefined)).catch(() => {});
    } else if (b.stuck > 2) { b.chase = null; b.stuck = 0; }
    return;
  }
  if (!b.path.length) {
    const goal = Math.floor(Math.random() * WAYPOINTS.length);
    b.path = route(nearestWp(b.body.x, b.body.z), goal).map((i) => WAYPOINTS[i]);
  }
  const [tx, tz] = b.path[0];
  if (walk(b, tx, tz, 3.6, dt)) b.path.shift();
  if (b.stuck > 1.5) { b.path = []; b.stuck = 0; }
}

// ---------- 채팅 ----------
let chatSeen = -1, chatLastSent = 0, peekTimer = null;
function resetChat() { chatSeen = -1; $("lobby-chat-list").innerHTML = ""; $("game-chat-list").innerHTML = ""; }
function renderChat() {
  const chat = Array.isArray(state?.chat) ? state.chat : [];
  const news = chatSeen < 0 ? [] : chat.filter((m) => m.t > chatSeen && m.id !== myId);
  const html = chat.length ? chat.map((m) => `<li class="chat-msg ${m.id === myId ? "mine" : ""}">${m.id !== myId ? `<span class="chat-name">${esc(m.name)}</span>` : ""}<span class="chat-text">${esc(cleanText(m.text))}</span></li>`).join("") : '<li class="chat-empty">아직 메시지가 없어요.</li>';
  for (const id of ["lobby-chat-list", "game-chat-list"]) { const list = $(id); if (list.innerHTML !== html) { list.innerHTML = html; list.scrollTop = list.scrollHeight; } }
  if (news.length) play("chat");
  chatSeen = chat.length ? chat[chat.length - 1].t : 0;
}
async function sendChat(e) {
  e.preventDefault();
  const input = e.target.querySelector("input");
  const text = cleanText(input.value);
  if (!text || !roomCode) { input.blur(); return; }
  const t = now();
  if (t - chatLastSent < 1500) return toast("조금 천천히 보내 주세요.");
  const mine = (state?.chat || []).filter((m) => m.id === myId);
  const last = mine[mine.length - 1];
  if (last && last.text === text && t - last.t < 10000) return toast("같은 말을 연속으로 보낼 수 없어요.");
  if (mine.filter((m) => t - m.t < 20000).length >= 5) return toast("잠깐 쉬었다가 보내 주세요.");
  chatLastSent = t;
  input.value = "";
  if (input.id === "game-chat-input") input.blur(); // 보내면 다시 움직일 수 있게
  await act((s) => E.addChat(s, myId, text, t));
}

// ---------- 열려 있는 방 목록 ----------
let lobbyKey = "", lobbyCode = null, openRooms = {}, lobbyError = false;
function syncLobby() {
  if (practice || !online || !roomCode || !state) return;
  const host = E.findPlayer(state, state.hostId);
  const open = state.hostId === myId && state.phase === "lobby" && state.players.length < E.MAX_PLAYERS && host;
  if (!open) { if (lobbyCode === roomCode) unpublishLobby(); return; }
  const key = `${roomCode}|${host.name}|${state.players.length}`;
  if (key === lobbyKey) return;
  lobbyKey = key; lobbyCode = roomCode;
  online.setLobby(roomCode, { host: host.name, count: state.players.length, max: E.MAX_PLAYERS, ts: state.createdAt || Date.now() }).catch(() => {});
}
function unpublishLobby() {
  if (!lobbyCode || !online) return;
  online.setLobby(lobbyCode, null).catch(() => {});
  lobbyCode = null; lobbyKey = "";
}
function renderOpenRooms() {
  const list = $("room-list");
  const t = Date.now();
  const rooms = Object.entries(openRooms)
    .filter(([code, r]) => /^\d{4}$/.test(code) && r && r.count < (r.max || E.MAX_PLAYERS) && t - (r.ts || 0) < 3 * 60 * 60 * 1000)
    .sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0) || a[0].localeCompare(b[0]));
  const message = !online ? "온라인에 연결되지 않았어요. '혼자 연습하기'는 할 수 있어요."
    : lobbyError ? "방 목록을 불러오지 못했어요. 방 번호로 들어가 주세요."
    : rooms.length ? "" : "아직 열린 방이 없어요. 새 방을 만들어 보세요!";
  if (message) { list.innerHTML = `<li class="room-empty">${message}</li>`; return; }
  list.innerHTML = rooms.map(([c, r]) => `<li class="room-item"><div class="room-info"><b>${esc(r.host)}의 방</b><span>${r.count}/${r.max || E.MAX_PLAYERS}명 · 기다리는 중</span></div><button class="small-button" data-room="${c}">들어가기</button></li>`).join("");
  list.querySelectorAll("[data-room]").forEach((b) => (b.onclick = () => { if (needName()) joinRoom(b.dataset.room); }));
}

// ---------- 옛 버전 막기 ----------
async function checkVersion() {
  if (location.protocol === "file:") return;
  try {
    const res = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const newest = (await res.text()).trim();
    if (newest && newest !== VERSION) {
      if (sessionStorage.getItem("ph-reloaded") !== newest) { sessionStorage.setItem("ph-reloaded", newest); location.reload(); }
      else toast("새 버전이 있어요. 키보드에서 Ctrl+Shift+R (맥은 Cmd+Shift+R)을 눌러 주세요.", 8000);
    }
  } catch { /* 확인 못 해도 진행 */ }
}

// ---------- 첫 화면 그림: 학교 앞 말랑이들 ----------
async function drawHomeArt() {
  const canvas = $("home-canvas");
  try {
    const THREE = await import("./vendor/three.module.min.js");
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(640, 470, false);
    renderer.setClearColor(0xbfe2f5);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb7a88e, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 8, 6); scene.add(sun);
    const cam = new THREE.PerspectiveCamera(42, 640 / 470, 0.1, 50); cam.position.set(0, 2.2, 6.4); cam.lookAt(0, 0.8, 0);
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); scene.add(m); return m; };
    box(14, 0.1, 10, 0x6fae4f, 0, -0.05, 0);
    box(10, 3.4, 0.4, 0xe7dcc7, 0, 1.7, -2.6);
    box(1.6, 2.4, 0.42, 0x6b4a2c, 0, 1.2, -2.6);
    [-3.4, 3.4].forEach((x) => box(2, 1.2, 0.42, 0xbfe3f2, x, 2, -2.58));
    const lockers = [0xe76f51, 0xf4a261, 0x2a9d8f, 0x6a4c93];
    lockers.forEach((c, i) => box(0.62, 1.9, 0.5, c, -3.2 + i * 0.64, 0.95, -2.1));
    box(1.2, 0.7, 0.9, 0xd9b382, 2.8, 0.35, -0.6);
    // 사물함 색으로 칠한 말랑이 (잘 안 보여요!) 와 하얀 말랑이, 술래
    const a = makeCharacter(); a.setColors([0xf4a261, 0xf4a261, 0xf4a261]); a.setEyes(true); a.setPose("crouch"); a.root.position.set(-2.55, 0, -1.6); scene.add(a.root);
    const b = makeCharacter(); b.root.position.set(1.2, 0, 1.2); b.root.rotation.y = -0.4; scene.add(b.root);
    const c = makeCharacter(); c.setColors([0x6fae4f, 0x6fae4f, 0x6fae4f]); c.setPose("flat"); c.root.position.set(-1, 0, 2); scene.add(c.root);
    const s = makeCharacter({ seeker: true }); s.root.position.set(3.4, 0, 1.6); s.root.rotation.y = -1.1; scene.add(s.root);
    let t0 = performance.now();
    const loop = () => {
      if (activeScreen === "home") {
        const t = (performance.now() - t0) / 1000;
        [a, b, c, s].forEach((ch, i) => ch.animate(0.016, i === 3 && Math.sin(t) > 0));
        s.root.rotation.y = -1.1 + Math.sin(t * 0.7) * 0.6;
        renderer.render(scene, cam);
      }
      requestAnimationFrame(loop);
    };
    loop();
  } catch (e) { console.error(e); }
}

// ---------- 시작 ----------
async function main() {
  fitStage();
  window.addEventListener("resize", fitStage);
  drawHomeArt();
  paintSound();
  checkVersion();
  $("sound").onclick = () => { soundOn = !soundOn; store("sound", soundOn ? "on" : "off"); paintSound(); play("tap"); toast(soundOn ? "소리를 켰어요." : "소리를 껐어요."); };
  $("home-btn").onclick = goHome;
  $("lobby-chat-form").addEventListener("submit", sendChat);
  $("game-chat-form").addEventListener("submit", sendChat);
  $("name").value = load("name") || "";
  $("create").onclick = createRoom;
  $("join").onclick = () => { if (needName()) joinRoom($("code").value.trim()); };
  $("code").addEventListener("keydown", (e) => { if (e.key === "Enter" && needName()) joinRoom($("code").value.trim()); });
  $("name").addEventListener("keydown", (e) => { if (e.key === "Enter" && online) createRoom(); });
  $("practice").onclick = startPractice;
  $("start").onclick = () => act((s) => E.startGame(s, myId, Math.random, now()));
  $("leave").onclick = goHome;
  $("bot-add").onclick = () => act((s) => {
    const i = BOT_NAMES.findIndex((n, k) => !E.findPlayer(s, `bot${k + 1}`));
    return i < 0 ? s : E.addBot(s, myId, `bot${i + 1}`, BOT_NAMES[i]);
  });
  $("bot-remove").onclick = () => act((s) => {
    const list = s.players.filter((p) => p.bot);
    if (list.length && s.players.length > 2) s.players = s.players.filter((p) => p !== list[list.length - 1]);
    return s;
  });
  setInterval(tick, 250);
  show("home");

  online = await self.Net.connect(self.FIREBASE_CONFIG);
  net = online;
  const badge = $("mode-badge");
  if (online) {
    badge.textContent = "온라인 · 다른 기기와 함께할 수 있어요";
    badge.classList.add("online");
    $("create").disabled = false;
    online.watchLobby((all) => { openRooms = all; lobbyError = false; renderOpenRooms(); }, () => { lobbyError = true; renderOpenRooms(); });
    const savedRoom = load("room");
    if (savedRoom) await joinRoom(savedRoom, { silent: true });
  } else {
    badge.textContent = location.protocol === "file:" ? "파일로 열었어요 · 혼자 연습하기만 할 수 있어요" : "온라인에 연결하지 못했어요 · 혼자 연습하기는 할 수 있어요";
    badge.classList.add("offline");
    renderOpenRooms();
  }
}

main().catch((e) => { console.error("게임 시작 실패", e); $("mode-badge").textContent = "게임을 시작하지 못했어요. 새로고침해 주세요."; });

// 테스트용 (화면 검사 스크립트가 읽어요)
self.__ph = { get state() { return state; }, myId, get net() { return net; }, get roomCode() { return roomCode; }, get world() { return world; }, get role() { return myRole; }, positions, bots };
