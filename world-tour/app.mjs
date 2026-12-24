// 주사위 세계여행 — 화면과 버튼을 연결하는 코드
import * as E from "./engine.mjs?v=20261224-0458";
const VERSION = "20261224-0458";
const { TILES, GROUPS, CARDS, BUILDINGS, rent, owned, assets } = E;
const { cleanText } = self.ChatFilter;
const $ = (id) => document.getElementById(id);

// ---------- 그림 ----------
const paths = {
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6.5h14M5 17.5h14"/>',
  plane: '<path d="M2 13.5 22 5l-5.5 15-4-5.2L7 18l1.5-5.2Z"/><path d="m12.5 14.8 4-6.7"/>',
  key: '<circle cx="7.5" cy="8.5" r="4"/><path d="m10.5 11.5 9 9m-4-4 2-2m-4 0 2-2"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5c0-1.5 1.1-2.2 2.5-2.2s2.5.8 2.5 2c0 3-5 1.6-5 4.6 0 1.2 1.1 2.1 2.5 2.1s2.5-.7 2.5-2.2M12 5.5v13"/>',
  heart: '<path d="M12 20s-8-4.6-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.4-8 11-8 11Z"/>',
  palm: '<path d="M12 21c0-5 .5-8 1.5-11M5 10c1.5-3 5-4 8.5-2-3-2-7-1-8.5 2Zm8.5-2c2.5-2.5 6-2 7.5 0-3-1-5.5-.5-7.5 0Zm0 0c.5-3 3-5 6-5-2.5 1-4.5 2.5-6 5Zm0 0c-2-2.5-5-3-7.5-2M8 21h9"/>',
  flag: '<path d="M5 21V4m0 1h11l-2 4 2 4H5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="15" r=".8" fill="currentColor"/><circle cx="15" cy="9" r=".8" fill="currentColor"/><circle cx="9" cy="15" r=".8" fill="currentColor"/>',
  book: '<path d="M4 5.5C7 4 9.5 4.3 12 6c2.5-1.7 5-2 8-.5V19c-3-1.4-5.5-1.1-8 .5-2.5-1.6-5-1.9-8-.5Z"/><path d="M12 6v13.5"/>',
  sound: '<path d="M4 9.5h4l5-4v13l-5-4H4Z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  muted: '<path d="M4 9.5h4l5-4v13l-5-4H4Z"/><path d="m17 10 4 4m0-4-4 4"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M6 9.5V20h12V9.5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>',
  moon: '<path d="M19 15.5A8 8 0 0 1 8.5 5 8 8 0 1 0 19 15.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  building: '<path d="M4 21h16M6 21V6h12v15M9 3h6v3M9 10h1m4 0h1m-6 4h1m4 0h1m-4 7v-4h2v4"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0V3Zm0 2H3v3a5 5 0 0 0 5 5m9-8h4v3a5 5 0 0 1-5 5M12 15v6m-4 0h8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.globe}</svg>`;
const flag = (t) => `<img class="country-flag" src="flags/${t.flag}.svg" alt="${t.country} 국기" width="30" height="20">`;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const buildingFigure = (level) => `<svg class="building-figure" viewBox="0 0 48 48" role="img" aria-label="${["", "별장", "빌딩", "호텔"][level]}">${["",
  '<ellipse cx="23" cy="42" rx="19" ry="3" fill="#233f5b" opacity=".18"/><path d="m8 22 19 5v15L8 36Z" fill="#ffedbb"/><path d="m27 27 13-10v15L27 42Z" fill="#cda96e"/><path d="m3 23 13-18 17 5-6 18Z" fill="#5ea85b"/><path d="m16 5 17 5 11 9-17 9Z" fill="#378650"/><path d="m3 23 13-18 17 5" fill="none" stroke="#a0d17e" stroke-width="2"/><path d="m13 26 6 2v7l-6-2Z" fill="#5996ae"/><path d="m23 30 4 1v11l-4-1Z" fill="#986443"/><path d="m32 26 4-3v6l-4 3Z" fill="#f5d685"/>',
  '<ellipse cx="23" cy="42" rx="18" ry="3" fill="#233f5b" opacity=".18"/><path d="m9 10 18 6v27L9 36Z" fill="#6bb6e2"/><path d="m27 16 12-8v27l-12 8Z" fill="#3475b1"/><path d="m9 10 12-8 18 6-12 8Z" fill="#aad7ed"/><path d="m13 15 4 1v5l-4-1Zm8 2 3 1v5l-3-1Zm-8 7 4 1v5l-4-1Zm8 2 3 1v5l-3-1Zm-8 7 4 1v5l-4-1Z" fill="#e9f5ff"/><path d="m30 17 5-3v5l-5 3Zm0 9 5-3v5l-5 3Z" fill="#a3d5ef"/><path d="m21 35 5 2v6l-5-2Z" fill="#245887"/>',
  '<ellipse cx="23" cy="42" rx="21" ry="3" fill="#233f5b" opacity=".2"/><path d="m5 15 24 6v22L5 36Z" fill="#ef815e"/><path d="m29 21 14-9v22l-14 9Z" fill="#bf493e"/><path d="m2 15 14-10 30 7-17 11Z" fill="#f3b061"/><path d="m5 15 24 6 14-9" fill="none" stroke="#ffe0a2" stroke-width="1.5"/><path d="m12 19 4 1v6l-4-1Zm8 2 4 1v6l-4-1Zm-8 9 4 1v5l-4-1Zm22-7 5-3v5l-5 3Z" fill="#ffe6a3"/><path d="m21 33 6 1v8l-6-2Z" fill="#973b35"/><path d="M18 3h12v11H18Z" fill="#b23a38" stroke="#f8d393" stroke-width="1.3"/><path d="M21 5v6m6-6v6m-6-3h6" fill="none" stroke="#fff1c8" stroke-width="1.7"/>'][level]}</svg>`;
document.querySelectorAll("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const builtNames = (prop) => (prop?.b || []).map((x, k) => (x ? BUILDINGS[k].name : null)).filter(Boolean);
const figures = (prop) => (prop?.b || []).map((x, k) => (x ? buildingFigure(k + 1) : "")).join("");
const builtLabel = (prop) => builtNames(prop).join("·") || "땅만";

const COLORS = ["#3478ed", "#ec7153", "#9a71db", "#2f9a6a"];
const PALES = ["#e0ecf8", "#f9e9e3", "#ece7f6", "#dff2e8"];
const AVATARS = ["user", "moon", "sun", "star"];
const avatarIcon = (p, i) => icon(p.bot ? "globe" : AVATARS[i]);
const PREFIX = "wt";

// ---------- 저장소 (탭을 닫았다 열어도 같은 자리로) ----------
function load(key) { try { return localStorage.getItem(`${PREFIX}-${key}`); } catch { return null; } }
function store(key, value) { try { if (value === null) localStorage.removeItem(`${PREFIX}-${key}`); else localStorage.setItem(`${PREFIX}-${key}`, value); } catch { /* 저장 못 해도 진행 */ } }
let myId = load("id");
if (!myId) { myId = "u" + Math.random().toString(36).slice(2, 10); store("id", myId); }

// ---------- 소리 ----------
let soundOn = load("sound") !== "off";
let audioCtx = null;
function tone(freq = 440, duration = 0.09, type = "sine", vol = 0.05) {
  if (!soundOn) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type;
    o.connect(g); g.connect(audioCtx.destination);
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    o.start(); o.stop(audioCtx.currentTime + duration);
  } catch { /* 소리가 안 돼도 진행 */ }
}
const melody = (notes, gap = 0.09, type = "triangle") => notes.forEach((f, i) => setTimeout(() => tone(f, gap * 1.6, type), i * gap * 1000));
const SOUNDS = {
  tap: () => tone(520, 0.05),
  join: () => melody([523, 659]),
  start: () => melody([392, 523, 659, 784]),
  myturn: () => melody([660, 880], 0.11),
  buy: () => melody([660, 880, 990], 0.08),
  build: () => melody([523, 784, 1046], 0.08),
  pay: () => melody([440, 330], 0.1, "sine"),
  bonus: () => melody([784, 988], 0.08),
  card: () => melody([700, 900, 700], 0.07),
  fly: () => melody([400, 600, 800, 1000], 0.06, "sine"),
  bad: () => tone(180, 0.18, "square", 0.03),
  chat: () => tone(880, 0.06),
  win: () => melody([523, 659, 784, 1046, 784, 1046], 0.12),
  lose: () => melody([523, 440, 392], 0.16),
  tick: () => tone(1000, 0.04, "square", 0.02),
};
const play = (name) => SOUNDS[name]?.();
function paintSound() {
  $("sound").innerHTML = icon(soundOn ? "sound" : "muted");
  $("sound").setAttribute("aria-label", soundOn ? "소리 끄기" : "소리 켜기");
  $("sound").title = soundOn ? "소리 끄기" : "소리 켜기";
}

// ---------- 상태 ----------
let online = null, net = null, roomCode = null, unsubscribe = null;
let state = null;        // 화면에 보이는 상태 (주사위·말이 움직이는 동안에는 이전 상태)
let latest = null;       // 가장 최근에 받은 상태
let practice = false;
let seenEv = 0, seenGame = -1, prevSummary = null;
let anim = null;         // { who, pos } 말이 움직이는 중
let selected = null, tab = "log", announcedOver = false;
let activeScreen = "home";

const now = () => (net ? net.now() : Date.now());
const myIndex = () => (state && state.players ? E.indexOf(state, myId) : -1);
const inPlay = (s = state) => s && s.phase !== "lobby";
const myTurn = () => inPlay() && state.phase !== "over" && state.players[state.current]?.id === myId && !anim;
const nameAt = (i) => state.players[i]?.name ?? "친구";
function josa(name, withB, withoutB) {
  const code = String(name).slice(-1).charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return `${name}${withB}(${withoutB})`;
  return name + ((code - 0xac00) % 28 ? withB : withoutB);
}
const iga = (n) => josa(n, "이", "가");
const eul = (n) => josa(n, "을", "를");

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
  $("chat-tab").classList.toggle("hidden", practice);
  $("lobby-chat").classList.toggle("hidden", practice);
  $("lobby").classList.toggle("no-chat", practice);
  if (practice && tab === "chat") tab = "log";
  if (id === "home") { $("chat-peek").classList.add("hidden"); $("order").classList.add("hidden"); $("card-show").classList.add("hidden"); if ($("modal").open) $("modal").close(); }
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
function fitStage() {
  const s = Math.max(0.3, Math.min(window.innerWidth / 1366, window.innerHeight / 650));
  document.documentElement.style.setProperty("--s", String(s));
  document.documentElement.style.setProperty("--left", `${Math.max(0, (window.innerWidth - 1366 * s) / 2)}px`);
}

// ---------- 방 들어가기 / 나가기 ----------
function watch(code) {
  if (unsubscribe) unsubscribe();
  roomCode = code;
  state = latest = null;
  seenEv = 0; seenGame = -1; prevSummary = null; anim = null; announcedOver = false; selected = null;
  resetChat();
  return new Promise((resolve) => {
    let first = true;
    unsubscribe = net.subscribe(code, (s) => {
      if (first) {
        first = false;
        if (s) { seenEv = s.evN || 0; seenGame = s.game || 0; }
        resolve(s);
      }
      receive(s);
    });
  });
}

function leaveRoom() {
  unpublishLobby();
  if (unsubscribe) unsubscribe();
  unsubscribe = null;
  roomCode = null;
  state = latest = null;
  anim = null;
  if (!practice) store("room", null);
  practice = false;
  net = online;
  show("home");
  renderOpenRooms();
}

async function goHome() {
  if (!roomCode) return show("home");
  const me = latest && E.findPlayer(latest, myId);
  if (latest && inPlay(latest) && latest.phase !== "over" && me && !me.left && !practice) {
    if (!window.confirm("게임을 그만두고 처음 화면으로 갈까요?\n남은 친구들은 계속 게임을 해요.")) return;
  }
  unpublishLobby();
  if (latest && me) {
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

const BOT_NAMES = ["루나", "레오", "미오"];
async function startPractice() {
  const name = myName() || load("name") || "나";
  unpublishLobby();
  if (unsubscribe) unsubscribe();
  practice = true;
  net = self.Net.memoryBackend();
  await net.update("연습", () => {
    const s = E.createRoom(myId, name, now());
    s.settings.rounds = 20;
    s.settings.turnSec = 0;
    E.addBot(s, myId, "bot1", BOT_NAMES[0]);
    E.addBot(s, myId, "bot2", BOT_NAMES[1]);
    return s;
  });
  await watch("연습");
}

// ---------- 새 상태 받기: 주사위와 말 움직임을 보여 준 뒤에 화면을 바꿔요 ----------
function receive(s) {
  latest = s;
  if (anim) return; // 움직이는 중이면 끝난 뒤에 반영
  apply();
}

function apply() {
  const s = latest;
  if (s && inPlay(s) && (s.game || 0) !== seenGame) { seenGame = s.game || 0; seenEv = s.evN || 0; state = s; return render(); }
  if (s && inPlay(s) && s.ev && s.ev.n > seenEv && state && inPlay(state) && (s.ev.kind === "move" || s.ev.kind === "rest" || (s.ev.kind === "fly" && s.ev.triple))) {
    const ev = s.ev;
    seenEv = ev.n;
    return animateMove(s, ev);
  }
  if (s && s.ev && s.ev.n > seenEv) { seenEv = s.ev.n; effect(s, s.ev); }
  state = s;
  render();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = () => 1 + Math.floor(Math.random() * 6);
async function animateMove(next, ev) {
  const who = E.indexOf(state, ev.by);
  anim = { who, pos: state.players[who]?.pos ?? ev.from };
  selected = null;
  render();
  document.querySelector(".dice-area").classList.add("rolling");
  for (let n = 0; n < 7; n++) { renderDice([rnd(), rnd()]); tone(200 + n * 45, 0.04); await wait(75); }
  document.querySelector(".dice-area").classList.remove("rolling");
  renderDice(ev.dice);
  if (ev.kind === "move") {
    for (let n = 1; n <= ev.steps; n++) {
      anim.pos = (ev.from + n) % 32;
      renderBoard();
      tone(420 + n * 12, 0.035);
      await wait(110);
    }
  }
  await wait(150);
  anim = null;
  effect(next, ev);
  // 그 사이 받은 새 상태까지 한꺼번에 반영
  if (latest !== next && latest && latest.ev && latest.ev.n > seenEv) return apply();
  state = latest;
  render();
}

// 일어난 일에 맞는 소리와 작은 효과
function effect(s, ev) {
  const mine = ev.by === myId;
  if (ev.triple) { play("pay"); toast(`${mine ? "내가" : iga(s.players[E.indexOf(s, ev.by)]?.name ?? "친구")} 더블 세 번! 무인도로 가요.`, 3200); return; }
  if (ev.double) { setTimeout(() => play("bonus"), 250); toast(mine ? "더블! 할 일을 마치면 한 번 더 굴려요." : `${iga(s.players[E.indexOf(s, ev.by)]?.name ?? "친구")} 더블! 한 번 더 굴려요.`); }
  if (ev.kind === "move" || ev.kind === "fly") {
    if (ev.kind === "fly") play("fly");
    const last = s.moneyEvents?.[0];
    const t = TILES[s.players[E.indexOf(s, ev.by)]?.pos];
    if (s.card) { play("card"); showCard(s, ev); }
    else if (t?.type === "city" && s.properties[s.players[s.current]?.pos] && last && last.from !== null && last.to !== null) play("pay");
    else if (last && last.to === E.indexOf(s, ev.by) && last.from === null && t?.type === "fund") play("bonus");
  } else if (ev.kind === "buy") {
    play("buy");
    const extra = ev.built?.length ? ` (${ev.built.join("·")})` : "";
    if (mine) { celebrate(); toast(`${TILES[ev.tile].name}, 이제 내 도시예요!${extra}`); }
    else toast(`${iga(s.players[E.indexOf(s, ev.by)].name)} ${eul(TILES[ev.tile].name)} 샀어요.${extra}`);
  } else if (ev.kind === "build") {
    play("build");
    if (mine) { celebrate(); toast(`${eul(ev.built.join("·"))} 지었어요! 통행료가 올랐어요.`); }
    setTimeout(() => document.querySelector(`#tile-${ev.tile} .buildings`)?.classList.add("new-building"), 30);
  } else if (ev.kind === "takeover") {
    play("buy");
    const from = E.findPlayer(s, ev.from)?.name ?? "친구";
    const by = s.players[E.indexOf(s, ev.by)]?.name ?? "친구";
    if (mine) { celebrate(); toast(`${from}의 ${eul(TILES[ev.tile].name)} 사들였어요!`); }
    else if (ev.from === myId) toast(`${iga(by)} 내 도시 ${eul(TILES[ev.tile].name)} 사 갔어요. 돈은 나에게 들어왔어요.`, 3600);
    else toast(`${iga(by)} ${from}의 ${eul(TILES[ev.tile].name)} 사들였어요.`);
  }
  if (ev.kind === "fly" && s.card) { play("card"); showCard(s, ev); }
}

// 행운 카드를 모두의 화면 가운데에 잠깐 보여 줘요
function showCard(s, ev) {
  const who = s.players[E.indexOf(s, ev.by)]?.name ?? "친구";
  const box = $("card-show");
  box.innerHTML = `<div class="lucky-card"><span class="lucky-kicker">${icon("key")}행운 카드 · ${esc(ev.by === myId ? "나" : who)}</span><b>${esc(s.card.title)}</b><p>${esc(s.card.text)}</p></div>`;
  box.classList.remove("hidden");
  clearTimeout(showCard.t);
  showCard.t = setTimeout(() => box.classList.add("hidden"), 3200);
  box.onclick = () => box.classList.add("hidden");
}

function celebrate() {
  const layer = document.createElement("span");
  layer.className = "celebration";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 20; i++) {
    const piece = document.createElement("i");
    piece.style.cssText = `--confetti:${["#f3be42", "#4388e8", "#ef7a5a", "#7dbd91"][i % 4]};--dx:${(Math.random() - 0.5) * 320}px;--dy:${-70 - Math.random() * 190}px;--rot:${Math.random() * 700 - 350}deg;--delay:${i * 8}ms`;
    layer.append(piece);
  }
  document.querySelector(".board-center").append(layer);
  setTimeout(() => layer.remove(), 1200);
}

// ---------- 효과음과 알림: 바뀐 점 찾기 ----------
function summary(s) {
  return {
    phase: s.phase, count: s.players.length, game: s.game || 0,
    turn: inPlay(s) && s.phase !== "over" ? s.players[s.current]?.id : null,
    left: s.players.filter((p) => p.left).map((p) => p.id).join(","),
  };
}
function react(s) {
  const prev = prevSummary, cur = summary(s);
  prevSummary = cur;
  if (!prev) { if (inPlay(s) && s.phase !== "over" && s.turnNo === 1 && now() - s.turnStart < 4000) showOrder(s); return; }
  if (cur.phase === "lobby") { if (prev.phase === "lobby" && cur.count > prev.count) play("join"); if (prev.phase !== "lobby") $("modal").open && $("modal").close(); return; }
  if (prev.phase === "lobby" || cur.game !== prev.game) { showOrder(s); play("start"); announcedOver = false; return; }
  if (cur.left !== prev.left) {
    s.players.filter((p) => p.left && !prev.left.split(",").includes(p.id) && p.id !== myId)
      .forEach((p) => toast(`${iga(p.name)} 나갔어요. 남은 친구들끼리 계속해요.`));
  }
  if (cur.phase === "over" && prev.phase !== "over") { setTimeout(() => play(s.players[s.winner]?.id === myId ? "win" : "lose"), 300); return; }
  if (cur.turn === myId && prev.turn !== myId) setTimeout(() => play("myturn"), 300);
}

function showOrder(s) {
  const box = $("order");
  box.innerHTML = `<div class="order-card"><h2>순서를 무작위로 정했어요</h2><ol class="order-list">${s.players.map((p, i) => `<li><span class="order-no">${i + 1}</span><span class="avatar" style="--color:${COLORS[i]};--pale:${PALES[i]}">${avatarIcon(p, i)}</span><span>${esc(p.name)}${p.id === myId ? " (나)" : ""}</span></li>`).join("")}</ol><p>${s.players[0].id === myId ? "내가 먼저 해요!" : `${esc(iga(s.players[0].name))} 먼저 해요`}</p></div>`;
  box.classList.remove("hidden");
  clearTimeout(showOrder.t);
  showOrder.t = setTimeout(() => box.classList.add("hidden"), 3800);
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
  if (state.phase === "lobby") renderLobby();
  else renderGame();
  renderChat();
  driveBots();
}

// ---------- 대기실 ----------
function renderLobby() {
  show("lobby");
  const isHost = state.hostId === myId;
  $("lobby-title").textContent = practice ? "혼자 연습하기" : "친구를 기다리는 중";
  $("lobby-sub").textContent = practice ? "로봇 여행자와 함께 연습해요. 준비되면 시작하세요." : "친구들은 첫 화면의 방 목록에서 이 방을 눌러요";
  const codeBox = $("lobby-code");
  codeBox.classList.toggle("hidden", practice);
  if (!practice) {
    codeBox.innerHTML = `<span class="code-label">방 번호</span>${[...roomCode].map((d) => `<b>${d}</b>`).join("")}`;
    codeBox.setAttribute("aria-label", `방 번호 ${roomCode}`);
  }
  $("lobby-players").innerHTML = "";
  state.players.forEach((p, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="avatar" style="--color:${COLORS[i]};--pale:${PALES[i]}">${avatarIcon(p, i)}</span><span class="pname">${esc(p.name)}${p.id === myId ? " (나)" : ""}</span>${p.id === state.hostId ? '<span class="tag">방장</span>' : ""}${p.bot ? '<span class="tag bot">로봇</span>' : ""}`;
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
  renderSeg($("set-rounds"), E.ROUND_OPTIONS.map((r) => [r, `${r}라운드`]), st.rounds, isHost, (v) => ({ rounds: v }));
  renderSeg($("set-time"), [[30, "30초"], [60, "60초"], [0, "없음"]], st.turnSec, isHost, (v) => ({ turnSec: v }));
  renderSeg($("set-takeover"), [[true, "돼요"], [false, "안 돼요"]], st.takeover !== false, isHost, (v) => ({ takeover: v }));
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

// ---------- 게임판 ----------
function grid(i) {
  if (i <= 8) return [9 - i, 1];
  if (i <= 16) return [1, i - 7];
  if (i <= 24) return [i - 15, 9];
  return [9, 33 - i];
}
const board = $("board");
TILES.forEach((t, i) => {
  const cell = document.createElement("button");
  cell.type = "button";
  cell.id = `tile-${i}`;
  cell.className = `tile ${t.type} ${t.type !== "city" ? "special" : ""} ${i % 8 === 0 ? "corner" : ""}`;
  const [r, c] = grid(i);
  cell.style.gridRow = r;
  cell.style.gridColumn = c;
  cell.dataset.edge = r === 9 ? "bottom" : r === 1 ? "top" : c === 1 ? "left" : "right";
  if (t.type === "city") cell.style.setProperty("--group", GROUPS[t.group]);
  cell.addEventListener("click", () => { selected = i; play("tap"); renderDetail(); renderBoard(); });
  board.append(cell);
});

const ownerLabel = (owner) => (owner === myIndex() ? "내 땅" : `${nameAt(owner)} 땅`);
function renderBoard() {
  const me = myIndex();
  TILES.forEach((t, i) => {
    const el = $(`tile-${i}`), property = state.properties[i], mine = property?.owner === me;
    const occupants = state.players.map((p, n) => ({ p, n })).filter(({ p, n }) => E.inGame(p) && (anim && n === anim.who ? anim.pos : p.pos) === i);
    el.classList.toggle("selected", selected === i);
    el.classList.toggle("has-token", occupants.length > 0);
    const nb = E.builtCount(property);
    el.classList.toggle("built", nb > 0);
    el.classList.toggle("owned", !!property);
    el.classList.toggle("mine", mine);
    el.style.setProperty("--owner", property ? COLORS[property.owner] : "transparent");
    const price = t.type === "city" ? `${t.price}만` : t.type === "start" ? "+40만원" : t.type === "tax" ? "20만원" : t.type === "chance" ? "카드 뽑기" : t.type === "island" ? "한 차례 휴식" : t.type === "fund" ? `${state.fund}만원` : "도시 고르기";
    el.innerHTML = `<span class="tile-face"><span class="tile-icon">${t.type === "city" ? flag(t) : icon(t.icon)}</span><span class="tile-name">${t.name}</span><span class="tile-price">${price}</span>${property ? `<span class="owner-strip">${esc(ownerLabel(property.owner))}</span>${nb ? `<span class="buildings level-${Math.min(3, nb)} ${nb > 1 ? "multi" : ""}">${figures(property)}</span>` : ""}` : ""}</span><span class="token-wrap">${occupants.map(({ p, n }) => `<span class="token ${state.current === n ? "current" : ""}" style="--token:${COLORS[n]}">${esc([...p.name][0] || "?")}</span>`).join("")}</span>`;
    el.setAttribute("aria-label", `${t.name}${t.type === "city" ? `, 값 ${t.price}만원` : ""}${property ? `, ${ownerLabel(property.owner)}, ${builtLabel(property)}, 통행료 ${rent(state, i)}만원` : ""}${occupants.length ? `, ${occupants.map((x) => x.p.name).join(", ")} 있음` : ""}`);
  });
}

const pipPositions = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const diceHTML = (n) => pipPositions[n].map((p) => `<i class="pip" style="grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}"></i>`).join("");
function renderDice(d = state.dice) {
  [1, 2].forEach((n, i) => { $(`dice${n}`).innerHTML = diceHTML(d[i]); $(`dice${n}`).setAttribute("aria-label", `주사위 ${d[i]}`); });
}

function renderPlayers() {
  const isHost = state.hostId === myId;
  $("traveler-count").textContent = practice ? "나 + 로봇" : `${state.players.filter((p) => !p.left).length}명`;
  $("players").innerHTML = state.players.map((p, i) => {
    const active = state.current === i && state.phase !== "over";
    const keeps = [p.escape ? "탈출권" : "", p.coupon ? "할인권" : ""].filter(Boolean).join("·");
    const status = p.left ? "나갔어요" : p.bankrupt ? "여행 끝 (파산)" : `도시 ${owned(state, i).length}개 · ${p.skip ? "쉬어 가요" : `${p.laps || 0}바퀴`}${keeps ? ` · ${keeps}` : ""}`;
    const kick = isHost && !practice && p.id !== myId && !p.left && state.phase !== "over" ? `<button class="kick" data-kick="${esc(p.id)}" aria-label="${esc(p.name)} 내보내기" title="내보내기">×</button>` : "";
    return `<div data-player="${i}" class="player-card ${active ? "active" : ""} ${p.bankrupt || p.left ? "bankrupt" : ""}" style="--color:${COLORS[i]};--pale:${PALES[i]}">${kick}<div class="avatar" title="${p.bot ? "로봇" : ""}">${avatarIcon(p, i)}</div><div class="player-info"><div class="player-name"><span class="pn">${esc(p.name)}</span></div><small>${p.id === myId ? '<span class="you-badge">나</span>' : ""}${status}</small></div><div class="money">${p.cash.toLocaleString()}<small>만원</small></div></div>`;
  }).join("");
  $("players").querySelectorAll("[data-kick]").forEach((b) => (b.onclick = () => {
    const p = E.findPlayer(state, b.dataset.kick);
    if (p && window.confirm(`${eul(p.name)} 내보낼까요?\n그 친구의 도시는 다시 빈 도시가 돼요.`)) act((s) => E.kick(s, myId, p.id, now()));
  }));
  $("legend").innerHTML = state.players.map((p, i) => (p.left ? "" : `<i class="legend-dot" style="background:${COLORS[i]}"></i>${esc(i === myIndex() ? "내 땅" : p.name)}`)).join("");
}

function secondsLeft() {
  if (!state.settings.turnSec || state.phase === "over") return null;
  return Math.max(0, Math.ceil((state.turnStart + state.settings.turnSec * 1000 - now()) / 1000));
}

function renderCenter() {
  const cur = state.players[state.current], over = state.phase === "over", mine = myTurn();
  const tag = $("turn-pennant");
  const sec = secondsLeft();
  tag.textContent = over ? "여행 끝" : anim ? "이동 중" : `${cur.id === myId ? "내 차례" : `${cur.name}의 차례`}${sec !== null ? ` · ${sec}초` : ""}`;
  tag.classList.toggle("hurry", sec !== null && sec <= 5 && !over);
  tag.style.setProperty("--turn-color", COLORS[state.current]);
  const center = document.querySelector(".board-center");
  center.classList.toggle("over", over);
  center.classList.toggle("thinking", !mine && !over);
  $("round").textContent = String(Math.min(state.round, state.maxRounds)).padStart(2, "0");
  $("round-max").textContent = ` / ${state.maxRounds}`;
  $("center-message").textContent = over ? `${state.players[state.winner]?.name ?? "모두"}의 멋진 여행이 완성됐어요.`
    : anim ? "새로운 도시로 가는 중이에요."
    : mine && state.phase === "ready" ? (state.doubles ? "더블! 한 번 더 주사위를 굴려요." : "내 차례예요. 주사위를 굴려요.") : state.event || `${cur.name}의 차례예요.`;
  if (over) {
    document.querySelector(".center-title h2").innerHTML = state.players[state.winner]?.id === myId ? "내가 바로 <em>땅부자.</em>" : "즐거웠던 <em>세계일주.</em>";
    $("roll-label").textContent = "여행 결과 보기";
    $("roll").disabled = false;
    $("turn-hint").textContent = "끝까지 여행한 모두에게 박수!";
  } else {
    document.querySelector(".center-title h2").innerHTML = "세계<span>여행</span>";
    const me = state.players[myIndex()];
    $("roll-label").textContent = anim ? "여행하는 중…" : !mine ? `${cur.name}의 차례` : state.phase === "ready" ? (me.skip ? (me.pos === E.ISLAND ? "굴리기 (더블이면 탈출)" : "쉬어 가기") : state.doubles ? "한 번 더 굴리기" : "주사위 굴리기") : state.phase === "travel" ? "갈 곳 고르기" : state.phase === "sell" ? "팔 도시 고르기" : state.phase === "end" ? (state.again ? "한 번 더 굴리러 가기" : "차례 마치기") : "도착한 도시 보기";
    $("roll").disabled = !mine;
    $("turn-hint").textContent = !E.inGame(me) ? "친구들의 여행을 구경해요" : anim ? "어떤 도시가 기다리고 있을까요?" : !mine ? "친구가 여행하는 중이에요" : state.phase === "ready" ? (state.doubles ? "더블이 나와서 한 번 더!" : "") : state.phase === "end" ? (state.again ? "더블! 한 번 더 굴릴 수 있어요" : "다 했으면 차례를 마쳐요") : "오른쪽 여행 안내에서 골라요";
  }
}

function renderDetail() {
  const me = myIndex();
  const cur = state.players[state.current];
  const currentTile = cur.pos;
  // 돈이 모자랄 때: 팔 도시 고르기 (다른 칸을 눌러도 이 화면이 먼저)
  if (state.phase === "sell" && state.debt && !anim) return renderSell(me);
  const i = selected ?? (state.phase !== "ready" && !anim ? currentTile : null), t = TILES[i];
  const human = myTurn() && state.phase !== "over";
  $("detail-heading").textContent = i === null ? "여행 안내" : t.type === "city" ? "도시 안내" : "칸 안내";
  $("detail-tag").textContent = i === null ? "READY" : t?.en ?? "";
  let html = "";
  if (i === null) {
    html = `<div class="intro-ticket"><div class="ticket-icon">${icon("plane")}</div><h3>이번에는 어디로 갈까요?</h3><p>도착한 도시를 사고, 출발을 한 바퀴 돈 뒤에는 건물도 지어요.<br>${state.maxRounds}라운드 뒤, 돈과 도시 값을 더해 가장 많은 사람이 이겨요.</p><div class="tip">${icon("info")}판의 도시를 누르면 정보를 볼 수 있어요.</div></div>`;
  } else if (t.type === "city") {
    const property = state.properties[i], isLanding = i === currentTile;
    const acting = human && isLanding && ["buy", "build", "takeover"].includes(state.phase);
    html = `<div class="place-banner" style="--city:${GROUPS[t.group]}"><div class="ticket-icon">${flag(t)}</div><div><small>${t.country}</small><h3>${t.name}</h3></div><span class="banner-figures">${figures(property)}</span></div>`;
    if (!acting) html += `<div class="stats"><div><div class="stat-label">${property ? "주인" : "땅값"}</div><div class="stat-value">${property ? esc(property.owner === me ? "나" : nameAt(property.owner)) : `${t.price}<small>만원</small>`}</div></div><div><div class="stat-label">통행료${property ? " · " + builtLabel(property) : ""}</div><div class="stat-value">${property ? rent(state, i) : E.baseRent(t)}<small>만원</small></div></div></div>`;
    if (acting && state.phase === "buy") html += pickerHTML("buy", i, property, me);
    else if (acting && state.phase === "build") html += pickerHTML("build", i, property, me);
    else if (acting && state.phase === "takeover") {
      const price = E.takeoverPrice(state, i);
      html += `<div class="takeover-box"><b>${esc(nameAt(property.owner))}의 도시를 사들일 수 있어요!</b><p>통행료를 냈어요. 주인에게 <b>${price}만원</b>(도시 값 ${E.value(state, i)}만원의 1.5배)을 주면 건물까지 모두 내 것이 돼요. 지금 통행료 ${rent(state, i)}만원.</p></div><button class="action-button" data-action="takeover">${price}만원에 사들이기</button><button class="secondary-button" data-action="end">사지 않고 차례 마치기</button>`;
    } else {
      const note = property
        ? property.owner === me
          ? E.builtCount(property) === 3 ? "별장·빌딩·호텔을 다 지은 내 도시예요." : E.canBuildYet(state, me) ? "이 도시에 도착하면 건물을 골라 지을 수 있어요." : "출발을 한 바퀴 돌면 도착했을 때 건물을 지을 수 있어요."
          : `${esc(nameAt(property.owner))}의 도시예요. 도착하면 통행료를 내요.${state.settings.takeover !== false && E.builtCount(property) < 3 ? ` 통행료를 낸 뒤 ${E.takeoverPrice(state, i)}만원에 사들일 수 있어요.` : ""}`
        : human && isLanding && state.phase === "end" ? "살 돈이 모자라요." : "이 도시에 도착하면 살 수 있어요.";
      html += `<p class="panel-note">${note}</p>`;
    }
  } else {
    const texts = {
      start: ["즐거운 여행의 시작", "출발을 지나거나 도착하면 월급 40만원을 받아요. 한 바퀴를 돌아야 건물을 지을 수 있어요."],
      island: ["잠시 쉬어 가요", "다음 내 차례를 한 번 쉬어요. 무인도 탈출권이 있으면 쉬지 않아요."],
      tax: ["여행자 세금", "20만원을 내요. 낸 돈은 모두의 기금에 모여요."],
      fund: ["모두의 기금", `지금까지 모인 ${state.fund}만원을 도착한 사람이 받아요.`],
      travel: ["어디로 가 볼까요?", "가고 싶은 칸으로 바로 날아가요. 출발을 넘어가면 월급도 받아요. 내 도시로 가면 건물을 지을 수 있어요."],
      chance: ["행운 카드", `도착하면 카드를 한 장 뽑아요. 카드는 ${CARDS.length}가지예요.`],
    };
    html = `<div class="intro-ticket"><div class="ticket-icon">${icon(t.icon)}</div><h3>${texts[t.type][0]}</h3><p>${texts[t.type][1]}</p></div>`;
    if (i === currentTile && state.card && !anim) html += `<div class="chance-card"><b>${state.card.title}</b>${state.card.text}</div>`;
    if (human && i === currentTile && state.phase === "travel") html += '<button class="action-button" data-action="travel" style="margin-top:15px">갈 곳 고르기</button>';
  }
  if (human && state.phase === "end" && !html.includes('data-action="end"')) html += '<button class="action-button" data-action="end" style="margin-top:12px">차례 마치기</button>';
  if (human && ["buy", "build", "travel", "takeover"].includes(state.phase) && i !== currentTile) html += '<button class="secondary-button" data-action="landing">도착한 곳으로 돌아가기</button>';
  $("destination").innerHTML = html;
  bindDetail(i, me);
}

// 땅 사기·건물 짓기에서 건물 고르기
function pickerHTML(kind, i, property, me) {
  const t = TILES[i], lapsOk = E.canBuildYet(state, me);
  const rows = BUILDINGS.map((b, k) => {
    const has = !!property?.b?.[k];
    const off = has || !lapsOk;
    return `<label class="pick ${has ? "has" : ""} ${off ? "off" : ""}"><input type="checkbox" data-pick="${k}" ${has ? "checked" : ""} ${off ? "disabled" : ""}>${buildingFigure(k + 1)}<span class="pick-name">${b.name}</span><span class="pick-cost">${has ? "있어요" : `${E.buildCost(t, k)}만원`}</span></label>`;
  }).join("");
  const lapNote = lapsOk ? "" : '<p class="panel-note lap-note">출발을 한 바퀴 돌아야 건물을 지을 수 있어요. 지금은 땅만 살 수 있어요.</p>';
  const head = kind === "buy" ? `<p class="pick-head">땅값 <b>${t.price}만원</b>${lapsOk ? " · 건물도 함께 고를 수 있어요" : ""}</p>` : '<p class="pick-head">내 도시에 도착했어요! 지을 건물을 골라요</p>';
  return `${head}<div class="picks">${rows}</div>${lapNote}<p class="pick-total" id="pick-total"></p><button class="action-button" data-action="${kind}" id="pick-go"></button><button class="secondary-button" data-action="end">${kind === "buy" ? "사지 않고" : "짓지 않고"} 차례 마치기</button>`;
}

function bindDetail(i, me) {
  const box = $("destination");
  box.querySelectorAll("[data-action]").forEach((b) => b.addEventListener("click", () => action(b.dataset.action, b.dataset.index)));
  const go = $("pick-go");
  if (!go) return;
  const t = TILES[i], property = state.properties[i], kind = go.dataset.action;
  const update = () => {
    const picks = [...box.querySelectorAll("[data-pick]")].map((c) => c.checked && !c.disabled);
    const has = property?.b || [0, 0, 0];
    const total = (kind === "buy" ? t.price : 0) + picks.reduce((a, x, k) => a + (x ? E.buildCost(t, k) : 0), 0);
    const after = has.map((x, k) => (x || picks[k] ? 1 : 0));
    const cash = state.players[me].cash;
    const enough = cash >= total;
    $("pick-total").innerHTML = `합계 <b>${total}만원</b> · 가진 돈 ${cash}만원 · 통행료 ${E.rentWith(state, i, after, me)}만원${enough ? "" : ' <span class="cash-out">돈이 모자라요</span>'}`;
    const names = picks.map((x, k) => (x ? BUILDINGS[k].name : null)).filter(Boolean);
    go.textContent = kind === "buy" ? `${total}만원에 사기${names.length ? ` (땅+${names.join("·")})` : ""}` : names.length ? `${total}만원에 ${names.join("·")} 짓기` : "지을 건물을 골라요";
    go.disabled = !enough || (kind === "build" && !names.length);
    play("tap");
  };
  box.querySelectorAll("[data-pick]").forEach((c) => c.addEventListener("change", update));
  update();
}

function renderSell(me) {
  const d = state.debt, cur = state.players[state.current], mine = cur.id === myId && !anim;
  $("detail-heading").textContent = "돈이 모자라요";
  $("detail-tag").textContent = "SELL";
  const need = Math.max(0, d.amount - cur.cash);
  let html = `<div class="sell-box"><b>${esc(d.reason)} ${d.amount}만원</b><p>${mine ? `<b>${need}만원</b>이 더 필요해요. 팔 도시를 눌러요. 산 값 그대로 돌려받아요.` : `${esc(iga(cur.name))} 은행에 팔 도시를 고르는 중이에요.`}</p></div>`;
  if (mine) {
    html += `<div class="sell-list">${owned(state, state.current).map((i) => `<button class="holding sell-item" data-action="sell" data-index="${i}" style="--city:${GROUPS[TILES[i].group]}"><span><i></i>${flag(TILES[i])}${TILES[i].name}<span class="mini-figs">${figures(state.properties[i])}</span></span><small class="cash-in">+${E.sellPrice(state, i)}만원</small></button>`).join("")}</div>`;
  }
  $("destination").innerHTML = html;
  bindDetail(null, me);
}

function moneyReceipt(s, e) {
  const who = (p) => (p === null ? "은행" : esc(s.players[p]?.name ?? "친구"));
  return `<div class="receipt-reason">${e.reason}</div><div class="receipt-flow">${e.from !== null ? `<span class="cash-out">${who(e.from)} <b>−${e.amount}만원</b></span>` : '<span class="cash-bank">은행에서</span>'}<span class="cash-flow-divider">→</span>${e.to !== null ? `<span class="cash-in">${who(e.to)} <b>+${e.amount}만원</b></span>` : '<span class="cash-bank">은행으로</span>'}</div>`;
}
let moneySeen = { game: -1, seq: 0 }, pops = [], popTimer;
function renderMoney() {
  const s = state;
  if (moneySeen.game !== s.game) { moneySeen = { game: s.game, seq: s.moneySequence || 0 }; pops = []; }
  const fresh = (s.moneyEvents || []).filter((e) => e.id > moneySeen.seq).reverse();
  if (fresh.length) { moneySeen.seq = s.moneySequence; pops = fresh; clearTimeout(popTimer); popTimer = setTimeout(() => { pops = []; if (state && inPlay()) renderPlayers(); }, 3800); }
  document.querySelectorAll(".cash-pop-stack").forEach((el) => el.remove());
  s.players.forEach((p, i) => {
    const changes = pops.filter((e) => e.from === i || e.to === i).slice(-2);
    if (!changes.length) return;
    const stack = document.createElement("div");
    stack.className = "cash-pop-stack";
    stack.setAttribute("aria-hidden", "true");
    stack.innerHTML = changes.map((e) => `<span class="cash-pop ${e.to === i ? "cash-in" : "cash-out"}"><b>${e.to === i ? "+" : "−"}${e.amount}만원</b><small>${e.reason}</small></span>`).join("");
    document.querySelector(`.player-card[data-player="${i}"]`)?.append(stack);
  });
  const last = s.moneyEvents?.[0];
  $("money-notice").innerHTML = last ? moneyReceipt(s, last) : '<span class="cash-placeholder">들어온 돈은 <b class="cash-in">+초록</b>, 나간 돈은 <b class="cash-out">−빨강</b>으로 보여요.</span>';
}

function renderJournal() {
  const me = myIndex();
  $("owned-count").textContent = owned(state, me).length;
  ["log", "money", "assets", "chat"].forEach((t) => { $(`${t}-tab`).classList.toggle("active", tab === t); $(`${t}-tab`).setAttribute("aria-selected", String(tab === t)); });
  $("journal").classList.toggle("hidden", tab === "chat");
  $("game-chat").classList.toggle("hidden", tab !== "chat");
  if (tab === "chat") { chatUnread = 0; updateUnread(); $("chat-peek").classList.add("hidden"); const l = $("game-chat-list"); l.scrollTop = l.scrollHeight; return; }
  if (tab === "money") {
    $("journal").innerHTML = (state.moneyEvents || []).length ? state.moneyEvents.slice(0, 30).map((e) => `<div class="money-history-row">${moneyReceipt(state, e)}</div>`).join("") : '<div class="empty-state">아직 들어오고 나간 돈이 없어요.</div>';
  } else if (tab === "log") {
    $("journal").innerHTML = state.logs.slice(0, 18).map((l) => `<div class="log-row">${icon({ buy: "flag", rent: "coin", bonus: "heart", chance: "key", build: "building", danger: "info", sale: "coin" }[l.kind] || "globe")}<span>${esc(l.text)}</span></div>`).join("");
  } else {
    const mine = owned(state, me);
    $("journal").innerHTML = mine.length ? mine.map((i) => `<button class="holding" style="--city:${GROUPS[TILES[i].group]}" data-index="${i}"><span><i></i>${flag(TILES[i])}${TILES[i].name}<span class="mini-figs">${figures(state.properties[i])}</span></span><small>${builtLabel(state.properties[i])} · 통행료 ${rent(state, i)}만</small></button>`).join("") : '<div class="empty-state">아직 산 도시가 없어요.<br>첫 번째 도시의 주인이 되어 봐요.</div>';
    $("journal").querySelectorAll("[data-index]").forEach((el) => (el.onclick = () => { selected = Number(el.dataset.index); renderDetail(); renderBoard(); }));
  }
}

function renderGame() {
  show("game");
  if (!anim) renderDice();
  renderBoard();
  renderPlayers();
  renderMoney();
  renderCenter();
  renderDetail();
  renderJournal();
  if (state.phase === "over" && !announcedOver) { announcedOver = true; setTimeout(results, 700); }
}

// ---------- 내 차례 행동 ----------
const card = () => Math.floor(Math.random() * CARDS.length);
function action(type, index) {
  if (!myTurn()) return;
  if (type === "landing") { selected = state.players[state.current].pos; return renderDetail(); }
  if (type === "travel") return openTravel();
  selected = null;
  const picks = [...document.querySelectorAll("#destination [data-pick]")].map((c) => c.checked && !c.disabled);
  if (type === "buy") act((s) => E.buy(s, myId, picks));
  if (type === "build") act((s) => E.build(s, myId, picks));
  if (type === "takeover") act((s) => E.takeover(s, myId));
  if (type === "sell") { play("pay"); act((s) => E.sellCity(s, myId, Number(index))); }
  if (type === "end") act((s) => E.endTurn(s, myId, now()));
}

$("roll").onclick = () => {
  if (!state || !inPlay()) return;
  if (state.phase === "over") return results();
  if (!myTurn()) return;
  if (state.phase === "ready") { const d = [rnd(), rnd()], c = card(); act((s) => E.roll(s, myId, d, c)); }
  else if (state.phase === "end") action("end");
  else if (state.phase === "travel") openTravel();
  else { selected = state.players[state.current].pos; renderDetail(); }
};
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && activeScreen === "game" && !$("modal").open && !["BUTTON", "INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) { e.preventDefault(); $("roll").click(); }
});

function openModal(html) {
  $("modal-content").innerHTML = html;
  if (!$("modal").open) $("modal").showModal();
  $("modal-content").querySelectorAll("[data-close]").forEach((el) => (el.onclick = () => $("modal").close()));
}

function openTravel() {
  if (!myTurn() || state.phase !== "travel") return;
  const here = state.players[state.current].pos, me = myIndex();
  const label = (t, i) => {
    const pay = i < here ? " · 출발 지나서 +40만원" : "";
    if (t.type !== "city") return `${t.name}${pay}`;
    const prop = state.properties[i];
    const who = !prop ? `땅값 ${t.price}만원` : prop.owner === me ? `내 도시${E.canBuildYet(state, me) || pay ? " · 건물 짓기" : ""}` : `${nameAt(prop.owner)}의 도시 · 통행료 ${rent(state, i)}만원`;
    return `${t.name} · ${who}${pay}`;
  };
  openModal(`<button class="dialog-close" data-close aria-label="닫기">×</button><div class="dialog-kicker">세계여행</div><h2>어디로 갈까요?</h2><p>고른 칸으로 바로 날아가요. 출발을 넘어가면 월급 40만원을 받아요. 내 도시로 가면 건물을 지을 수 있어요.</p><label for="travel-choice" class="panel-note">갈 곳</label><select id="travel-choice" class="travel-select">${[...TILES.keys()].filter((i) => i !== E.TRAVEL).map((i) => `<option value="${i}">${esc(label(TILES[i], i))}</option>`).join("")}</select><button class="action-button" id="fly">여기로 가기</button>`);
  $("fly").onclick = () => {
    const i = Number($("travel-choice").value);
    $("modal").close();
    const c = card();
    act((s) => E.travel(s, myId, i, c));
  };
}

function results() {
  if (!state || state.phase !== "over") return;
  const ranks = state.players.map((p, i) => ({ p, i, total: assets(state, i) })).sort((a, b) => (E.inGame(b.p) ? b.total : -1) - (E.inGame(a.p) ? a.total : -1));
  const win = state.players[state.winner];
  const isHost = state.hostId === myId;
  openModal(`<button class="dialog-close" data-close aria-label="닫기">×</button><div class="winner-icon">${icon("trophy")}</div><div class="dialog-kicker">최종 성적표</div><h2>${win?.id === myId ? "축하해요, 내가 1등!" : `${esc(win?.name ?? "여행자")}의 멋진 승리!`}</h2><div>${ranks.map((r, n) => `<div class="ranking"><span>${n + 1}. ${esc(r.p.name)}${r.p.id === myId ? " (나)" : ""}${r.p.left ? " · 나감" : r.p.bankrupt ? " · 파산" : ""}</span><b>${E.inGame(r.p) ? `${r.total.toLocaleString()}만원` : "-"}</b></div>`).join("")}</div><p class="rules-small">총자산 = 가진 돈 + 내 도시 값 + 지은 건물 값</p>${isHost ? '<button class="action-button" id="play-again">같은 친구들과 다시 하기</button>' : '<p class="panel-note wait-host">방장이 다시 하기를 누르면 대기실로 가요.</p>'}<button class="secondary-button" id="result-home">처음으로</button>`);
  if (isHost) $("play-again").onclick = () => { $("modal").close(); act((s) => E.backToLobby(s, myId)); };
  $("result-home").onclick = () => { $("modal").close(); goHome(); };
}

$("rules").onclick = () => openModal(`<button class="dialog-close" data-close aria-label="닫기">×</button><div class="dialog-kicker">게임 방법</div><h2>주사위 세계여행</h2><div class="building-legend">${[1, 2, 3].map((l) => `<div>${buildingFigure(l)}<span>${BUILDINGS[l - 1].name}</span></div>`).join("")}</div><ol class="rules-list"><li><b>도시를 사요.</b> 주사위 2개를 굴려 나온 수만큼 가요. 주인 없는 도시에 도착하면 땅을 살 수 있어요.</li><li><b>더블!</b> 두 주사위가 같으면 한 번 더 굴려요. 세 번 연속 더블이면 무인도로 가요. 무인도에서 더블이 나오면 바로 나와요.</li><li><b>건물은 한 바퀴 돈 뒤에.</b> 출발을 한 바퀴 돌면, 도착한 내 도시에 별장·빌딩·호텔을 골라 지어요. 땅을 살 때 함께 지어도 돼요. 같은 색 도시를 다 모으면 통행료 2배!</li><li><b>다른 사람 도시 사기.</b> 친구 도시에 통행료를 낸 뒤, 도시 값의 1.5배를 주면 사들일 수 있어요. 세 건물이 다 있는 도시는 못 사요. (방장이 끌 수 있어요)</li><li><b>돈이 모자라면</b> 팔 도시를 내가 골라요. 산 값 그대로 돌려받아요. 다 팔아도 모자라면 파산.</li><li><b>특별한 칸.</b> 출발 +40만원, 행운 카드 ${CARDS.length}가지, 무인도 한 번 쉬기, 세계여행은 가고 싶은 칸으로 (출발을 넘으면 월급).</li><li><b>누가 이길까요?</b> 정한 라운드가 끝나면 돈 + 도시 값 + 건물 값이 가장 많은 사람이 이겨요.</li></ol><button class="action-button" data-close>알겠어요</button>`);

// ---------- 연습 모드 로봇 ----------
let botKey = "";
function driveBots() {
  if (!practice || !state || !inPlay() || state.phase === "over" || anim) return;
  const cur = state.players[state.current];
  if (!cur.bot) return;
  const key = `${state.game}-${state.turnNo}-${state.phase}-${state.evN}`;
  if (botKey === key) return;
  botKey = key;
  const same = (s) => s && `${s.game}-${s.turnNo}-${s.phase}-${s.evN}` === key;
  const id = cur.id;
  const delay = state.phase === "ready" ? 900 : 1100;
  setTimeout(() => {
    net.update(roomCode, (s) => {
      if (!same(s)) return undefined;
      if (s.phase === "ready") return E.roll(s, id, [rnd(), rnd()], card());
      if (s.phase === "travel") return E.travel(s, id, E.botTravelChoice(s), card());
      if (s.phase === "takeover" && E.botWantsTakeover(s)) return E.takeover(s, id);
      if (s.phase === "buy" && E.botWantsBuy(s)) return E.buy(s, id, E.botPicks(s, s.players[s.current].cash - TILES[s.players[s.current].pos].price));
      if (s.phase === "build") { const picks = E.botPicks(s, s.players[s.current].cash); if (picks.some(Boolean)) return E.build(s, id, picks); }
      return E.endTurn(s, id, Date.now());
    }).catch((e) => console.error(e));
  }, delay);
}

// ---------- 시간 ----------
let lastTick = -1, timeoutAsked = "";
function tick() {
  if (!state || activeScreen !== "game" || !inPlay() || state.phase === "over" || !state.settings.turnSec) return;
  renderCenter();
  const sec = secondsLeft();
  if (myTurn() && sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; play("tick"); }
  const deadline = state.turnStart + state.settings.turnSec * 1000;
  const key = `${roomCode}-${state.game}-${state.turnNo}`;
  // 내 차례면 바로, 친구 차례면 조금 더 기다렸다가 (그 친구 화면이 꺼졌을 때를 위해)
  const grace = state.players[state.current].id === myId ? 0 : 5000;
  if (now() >= deadline + grace && timeoutAsked !== key && !anim) {
    timeoutAsked = key;
    const turnNo = state.turnNo, d = [rnd(), rnd()], c = card();
    if ($("modal").open && state.players[state.current].id === myId) $("modal").close();
    net.update(roomCode, (s) => (s ? E.timeOut(s, turnNo, now(), d, c) : undefined)).catch(() => {});
  }
}

// ---------- 채팅 (대기실 오른쪽 칸 + 게임 중 '채팅' 탭) ----------
let chatSeen = -1, chatUnread = 0, chatLastSent = 0, peekTimer = null;
function resetChat() { chatSeen = -1; chatUnread = 0; $("lobby-chat-list").innerHTML = ""; $("game-chat-list").innerHTML = ""; updateUnread(); }
const chatVisible = () => activeScreen === "lobby" || (activeScreen === "game" && tab === "chat");
function updateUnread() { const b = $("chat-unread"); b.textContent = chatUnread > 9 ? "9+" : String(chatUnread); b.classList.toggle("hidden", chatUnread === 0); }
function renderChat() {
  const chat = Array.isArray(state?.chat) ? state.chat : [];
  const news = chatSeen < 0 ? [] : chat.filter((m) => m.t > chatSeen && m.id !== myId);
  const html = chat.length ? chat.map((m) => `<li class="chat-msg ${m.id === myId ? "mine" : ""}">${m.id !== myId ? `<span class="chat-name">${esc(m.name)}</span>` : ""}<span class="chat-text">${esc(cleanText(m.text))}</span></li>`).join("") : '<li class="chat-empty">아직 메시지가 없어요. 인사해 볼까요?</li>';
  for (const id of ["lobby-chat-list", "game-chat-list"]) { const list = $(id); if (list.innerHTML !== html) list.innerHTML = html; list.scrollTop = list.scrollHeight; }
  if (news.length) {
    play("chat");
    if (!chatVisible()) {
      chatUnread += news.length; updateUnread();
      const last = news[news.length - 1];
      $("chat-peek").textContent = `${last.name}: ${cleanText(last.text)}`;
      $("chat-peek").classList.remove("hidden");
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => $("chat-peek").classList.add("hidden"), 3500);
    }
  }
  if (chatVisible()) { chatUnread = 0; updateUnread(); }
  chatSeen = chat.length ? chat[chat.length - 1].t : 0;
}
async function sendChat(e) {
  e.preventDefault();
  const input = e.target.querySelector("input");
  const text = cleanText(input.value);
  if (!text || !roomCode) return;
  const t = now();
  if (t - chatLastSent < 1500) return toast("조금 천천히 보내 주세요.");
  const mine = (latest?.chat || []).filter((m) => m.id === myId);
  const last = mine[mine.length - 1];
  if (last && last.text === text && t - last.t < 10000) return toast("같은 말을 연속으로 보낼 수 없어요.");
  if (mine.filter((m) => t - m.t < 20000).length >= 5) return toast("잠깐 쉬었다가 보내 주세요.");
  chatLastSent = t;
  input.value = "";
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
      if (sessionStorage.getItem("wt-reloaded") !== newest) { sessionStorage.setItem("wt-reloaded", newest); location.reload(); }
      else toast("새 버전이 있어요. 키보드에서 Ctrl+Shift+R (맥은 Cmd+Shift+R)을 눌러 주세요.", 8000);
    }
  } catch { /* 확인 못 해도 진행 */ }
}

// ---------- 첫 화면 그림 ----------
function drawHomeArt() {
  $("home-die1").innerHTML = diceHTML(5);
  $("home-die2").innerHTML = diceHTML(3);
  const picks = [1, 13, 18, 21, 25, 31];
  $("home-flags").innerHTML = picks.map((i, n) => `<span class="home-tile" style="--group:${GROUPS[TILES[i].group]};--i:${n}">${flag(TILES[i])}<b>${TILES[i].name}</b><small>${TILES[i].price}만</small></span>`).join("");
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
  $("chat-peek").onclick = () => { if (activeScreen === "game") { tab = "chat"; renderJournal(); } };
  $("name").value = load("name") || "";
  $("create").onclick = createRoom;
  $("join").onclick = () => { if (needName()) joinRoom($("code").value.trim()); };
  $("code").addEventListener("keydown", (e) => { if (e.key === "Enter" && needName()) joinRoom($("code").value.trim()); });
  $("name").addEventListener("keydown", (e) => { if (e.key === "Enter" && online) createRoom(); });
  $("practice").onclick = startPractice;
  $("start").onclick = () => act((s) => E.startGame(s, myId, Math.random, now()));
  $("leave").onclick = goHome;
  $("bot-add").onclick = () => act((s) => {
    const i = [0, 1, 2].find((k) => !E.findPlayer(s, `bot${k + 1}`));
    return i === undefined ? s : E.addBot(s, myId, `bot${i + 1}`, BOT_NAMES[i]);
  });
  $("bot-remove").onclick = () => act((s) => {
    const bots = s.players.filter((p) => p.bot);
    if (bots.length && s.players.length > 2) s.players = s.players.filter((p) => p !== bots[bots.length - 1]);
    return s;
  });
  ["log", "money", "assets", "chat"].forEach((t) => ($(`${t}-tab`).onclick = () => { tab = t; renderJournal(); if (t === "chat") setTimeout(() => $("game-chat-input").focus(), 30); }));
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
self.__wt = { get state() { return latest; }, myId, get net() { return net; }, get roomCode() { return roomCode; } };
