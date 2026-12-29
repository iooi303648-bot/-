// 쓱쓱 그림퀴즈 — 게임 규칙 (화면과 상관없이 돌아가는 부분)
// 한 차례: 제시어 고르기 → 그리기(맞히기) → 정답 공개. 출제자는 차례로 바뀌어요.
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const LAP_OPTIONS = [1, 2, 3];          // 한 사람이 몇 번씩 그릴까요
export const TIME_OPTIONS = [60, 90, 120];     // 그리는 시간 (초)
export const LEVELS = ["easy", "normal", "hard", "all", "mix"];
export const FINISH_OPTIONS = ["first", "everyone"]; // 한 명이 맞히면 끝 / 모두 맞힐 때까지
export const PICK_SEC = 15, IDLE_SEC = 20, SHOW_SEC = 7;
const USED_MAX = 400;

export const inGame = (p) => p && !p.left;
export const indexOf = (s, id) => s.players.findIndex((p) => p.id === id);
export const findPlayer = (s, id) => s.players.find((p) => p.id === id);
function josa(name, a, b) {
  const code = String(name).slice(-1).charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return `${name}${a}(${b})`;
  return name + ((code - 0xac00) % 28 ? a : b);
}
export const eul = (n) => josa(n, "을", "를");
export const iga = (n) => josa(n, "이", "가");
function event(s, ev) { s.evN = (s.evN || 0) + 1; s.ev = { n: s.evN, ...ev }; }

export const drawerId = (s) => s.order?.[s.at] ?? null;
export const isDrawer = (s, id) => drawerId(s) === id;
export const guessers = (s) => s.players.filter((p) => inGame(p) && p.id !== drawerId(s));
export const hasSolved = (s, id) => (s.solved || []).some((x) => x.id === id);
export function phaseEnds(s) {
  if (s.phase === "pick") return s.phaseStart + PICK_SEC * 1000;
  if (s.phase === "draw") return s.phaseStart + s.settings.drawSec * 1000;
  return s.phaseStart + SHOW_SEC * 1000;
}

// ---------- 제시어 숨기기 ----------
// 방 정보에 제시어를 그대로 적으면 누구나 읽을 수 있어서, 알아볼 수 없는 글자로 바꿔 둬요.
export function hide(word, salt) { return [...word].map((c, i) => (c.charCodeAt(0) ^ (salt.charCodeAt(i % salt.length) * 257 + i * 31)).toString(36)).join("."); }
export function unhide(code, salt) { return code.split(".").map((x, i) => String.fromCharCode(parseInt(x, 36) ^ (salt.charCodeAt(i % salt.length) * 257 + i * 31))).join(""); }
export const wordOf = (s) => (s.w ? unhide(s.w, s.salt) : "");
// 띄어쓰기와 문장 부호는 틀려도 괜찮아요
export const normalize = (t) => String(t ?? "").normalize("NFC").toLowerCase().replace(/[\s.,!?~·'"-]/g, "");
export const isAnswer = (s, text) => !!s.w && normalize(text) === normalize(wordOf(s));
export const letterCount = (s) => normalize(wordOf(s)).length;

// 한 글자 차이면 "아까워요" (쓴 사람에게만 알려 줘요)
export function isClose(s, text) {
  const a = normalize(text), b = normalize(wordOf(s));
  if (b.length < 3 || a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
// 힌트: 처음엔 글자 수, 절반이 지나면 주제, 마지막 1/4에는 첫 글자의 초성
export function hints(s, now = Date.now()) {
  const word = wordOf(s), total = s.settings.drawSec * 1000, left = Math.max(0, phaseEnds(s) - now);
  const boxes = [...word].map((c) => (c === " " ? " " : ""));
  if (left <= total / 4) {
    const c = word.charCodeAt(0);
    boxes[0] = c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : word[0];
  }
  return { boxes, cat: left <= total / 2 ? s.cat : null };
}

// ---------- 방 ----------
export function createRoom(hostId, hostName, now = Date.now()) {
  return {
    v: 1, phase: "lobby", hostId, players: [{ id: hostId, name: hostName }],
    settings: { laps: 2, drawSec: 90, level: "easy", finish: "first" },
    kicked: [], chat: [], used: [], createdAt: now, game: 0,
  };
}
export function addPlayer(s, id, name) {
  const existing = findPlayer(s, id);
  if (existing) { if (s.phase === "lobby") existing.name = name; return s; }
  if (s.phase !== "lobby") throw new Error("이미 게임이 시작된 방이에요.");
  if ((s.kicked || []).includes(id)) throw new Error("이 방에는 다시 들어갈 수 없어요.");
  if (s.players.length >= MAX_PLAYERS) throw new Error(`방이 꽉 찼어요. (최대 ${MAX_PLAYERS}명)`);
  s.players.push({ id, name });
  return s;
}
export function addBot(s, byId, id, name) {
  if (byId !== s.hostId) throw new Error("방장만 할 수 있어요.");
  addPlayer(s, id, name);
  findPlayer(s, id).bot = true;
  return s;
}
export function setSettings(s, byId, next) {
  if (byId !== s.hostId) throw new Error("방장만 바꿀 수 있어요.");
  if (s.phase !== "lobby") throw new Error("게임 중에는 바꿀 수 없어요.");
  if (LAP_OPTIONS.includes(next.laps)) s.settings.laps = next.laps;
  if (TIME_OPTIONS.includes(next.drawSec)) s.settings.drawSec = next.drawSec;
  if (LEVELS.includes(next.level)) s.settings.level = next.level;
  if (FINISH_OPTIONS.includes(next.finish)) s.settings.finish = next.finish;
  return s;
}
function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function startGame(s, byId, rng = Math.random, now = Date.now()) {
  if (byId !== s.hostId) throw new Error("방장만 시작할 수 있어요.");
  if (s.phase !== "lobby") throw new Error("이미 시작했어요.");
  const people = s.players.filter((p) => !p.left);
  if (people.length < MIN_PLAYERS) throw new Error(`${MIN_PLAYERS}명 이상 모여야 해요.`);
  s.players = shuffle(people, rng).map((p, seat) => ({ id: p.id, name: p.name, seat, ...(p.bot ? { bot: true } : {}), score: 0, hits: 0, drawn: 0, left: false }));
  const order = [];
  for (let k = 0; k < s.settings.laps; k++) order.push(...s.players.map((p) => p.id));
  Object.assign(s, { order, at: 0, turnNo: s.turnNo || 0, game: (s.game || 0) + 1, ev: null, evN: 0, winner: null });
  beginTurn(s, now);
  return s;
}
function beginTurn(s, now) {
  Object.assign(s, { phase: "pick", phaseStart: now, turnNo: (s.turnNo || 0) + 1, w: null, salt: null, cat: null, solved: [], votes: [], inked: false, why: null });
  event(s, { kind: "turn" });
}

// 출제자가 제시어를 골라요
export function chooseWord(s, byId, word, cat, salt, now = Date.now()) {
  if (s.phase !== "pick") throw new Error("지금은 고를 수 없어요.");
  if (!isDrawer(s, byId)) throw new Error("출제자만 고를 수 있어요.");
  Object.assign(s, { w: hide(word, salt), salt, cat, phase: "draw", phaseStart: now });
  event(s, { kind: "draw" });
  return s;
}
export function markInked(s, byId) {
  if (s.phase !== "draw" || !isDrawer(s, byId) || s.inked) return undefined;
  s.inked = true;
  return s;
}

function endTurn(s, now, why) {
  const word = wordOf(s);
  const d = findPlayer(s, drawerId(s));
  if (why === "letters") {
    // 글자로 쓴 그림: 이번 차례 점수를 모두 되돌려요
    (s.solved || []).forEach((x) => { const p = findPlayer(s, x.id); if (p) { p.score -= x.pts; p.hits -= 1; } });
    if (d) d.score -= (s.solved || []).reduce((n, x) => n + (x.dpts || 0), 0);
  } else if (d && s.solved?.length) d.drawn += 1;
  if (word) s.used = [...(s.used || []), word].slice(-USED_MAX);
  s.phase = "show";
  s.phaseStart = now;
  s.why = why;
  event(s, { kind: "turnEnd", why });
}
function nextTurn(s, now) {
  let at = s.at + 1;
  while (at < s.order.length && !inGame(findPlayer(s, s.order[at]))) at++;
  if (at >= s.order.length || s.players.filter(inGame).length < MIN_PLAYERS) return finish(s);
  s.at = at;
  beginTurn(s, now);
}
function finish(s) {
  s.phase = "over";
  s.winner = ranking(s)[0]?.id ?? null;
  event(s, { kind: "over" });
}
export const ranking = (s) => s.players.filter(inGame).sort((a, b) => b.score - a.score || b.hits - a.hits || a.seat - b.seat);

// 시간이 지나면 다음 단계로 (누가 불러도 결과가 같아요)
export function advance(s, now = Date.now()) {
  if (!s || !["pick", "draw", "show"].includes(s.phase)) return undefined;
  if (s.phase === "draw" && !s.inked && now >= s.phaseStart + IDLE_SEC * 1000) { endTurn(s, now, "idle"); return s; }
  if (now < phaseEnds(s)) return undefined;
  if (s.phase === "pick") endTurn(s, now, "nopick");
  else if (s.phase === "draw") endTurn(s, now, "time");
  else nextTurn(s, now);
  return s;
}

// 채팅에 쓴 말. 정답이면 점수, 아니면 그냥 채팅 (shown: 비속어를 가린 글)
export function say(s, id, text, shown = text, now = Date.now()) {
  const p = findPlayer(s, id);
  if (!inGame(p)) throw new Error("방에 있는 사람만 쓸 수 있어요.");
  if (s.phase === "draw") {
    if (isDrawer(s, id)) throw new Error("그리는 동안에는 말할 수 없어요.");
    const right = isAnswer(s, text);
    if (right && !hasSolved(s, id)) {
      const total = s.settings.drawSec * 1000, left = Math.max(0, Math.min(total, phaseEnds(s) - now));
      const pts = 5 + Math.round((5 * left) / total);          // 빨리 맞힐수록 5~10점
      const dpts = s.settings.finish === "first" ? 5 : 2;       // 출제자 점수
      const d = findPlayer(s, drawerId(s));
      p.score += pts; p.hits += 1;
      if (d) d.score += dpts;
      s.solved = [...(s.solved || []), { id, pts, dpts }];
      addChat(s, { id, name: p.name, text: `정답! +${pts}점`, ok: 1, t: now });
      event(s, { kind: "solved", id });
      if (s.settings.finish === "first" || guessers(s).every((g) => hasSolved(s, g.id))) endTurn(s, now, "solved");
      return s;
    }
    // 이미 맞힌 친구가 정답을 흘리지 못하게
    if (hasSolved(s, id) && normalize(text).includes(normalize(wordOf(s)))) throw new Error("아직 맞히는 친구가 있어요. 정답은 비밀!");
  }
  addChat(s, { id, name: p.name, text: String(shown).slice(0, 60), t: now });
  return s;
}
function addChat(s, m) {
  const last = s.chat?.[s.chat.length - 1];
  if (last && m.t <= last.t) m.t = last.t + 1;   // 순서가 섞이지 않게
  s.chat = [...(s.chat || []), m].slice(-40);
}

// 출제자가 넘기기
export function pass(s, byId, now = Date.now()) {
  if (!["pick", "draw"].includes(s.phase) || !isDrawer(s, byId)) throw new Error("출제자만 넘길 수 있어요.");
  if (s.solved?.length) endTurn(s, now, "solved"); else endTurn(s, now, "pass");
  return s;
}
// "글자로 썼어요" 신고: 맞히는 친구의 절반이 넘게 누르면 (둘이 할 때는 한 명) 이번 차례는 무효
export const votesNeeded = (s) => Math.floor(guessers(s).filter((p) => !p.bot).length / 2) + 1;
export function voteLetters(s, byId, now = Date.now()) {
  if (s.phase !== "draw" || isDrawer(s, byId) || !inGame(findPlayer(s, byId))) throw new Error("지금은 신고할 수 없어요.");
  if ((s.votes || []).includes(byId)) return s;
  s.votes = [...(s.votes || []), byId];
  if (s.votes.length >= votesNeeded(s)) endTurn(s, now, "letters");
  return s;
}

// ---------- 나가기·내보내기 ----------
function removeFromGame(s, id, now) {
  const i = indexOf(s, id);
  if (i < 0) return s;
  const p = s.players[i];
  if (s.phase === "lobby") s.players.splice(i, 1);
  else {
    if (p.left) return s;
    const wasDrawer = isDrawer(s, id);
    p.left = true;
    if (s.phase !== "over") {
      if (s.players.filter(inGame).length < MIN_PLAYERS) finish(s);
      else if (["pick", "draw"].includes(s.phase)) {
        if (wasDrawer) endTurn(s, now, "left");
        else if (s.phase === "draw" && s.solved.length && guessers(s).every((g) => hasSolved(s, g.id))) endTurn(s, now, "solved");
      }
    }
  }
  if (s.hostId === id) {
    const next = s.players.find((x) => !x.left && !x.bot && x.id !== id);
    if (next) s.hostId = next.id;
  }
  return s;
}
export const leaveGame = (s, id, now = Date.now()) => removeFromGame(s, id, now);
export function kick(s, byId, targetId, now = Date.now()) {
  if (byId !== s.hostId) throw new Error("방장만 내보낼 수 있어요.");
  if (byId === targetId) throw new Error("나를 내보낼 수는 없어요.");
  if (!findPlayer(s, targetId)) return s;
  s.kicked = [...(s.kicked || []), targetId];
  return removeFromGame(s, targetId, now);
}
export function backToLobby(s, byId) {
  if (byId !== s.hostId) throw new Error("방장만 할 수 있어요.");
  const people = s.players.filter((p) => !p.left).map((p) => ({ id: p.id, name: p.name, ...(p.bot ? { bot: true } : {}) }));
  // 나온 제시어(used)는 그대로 둬서 다음 게임에서도 겹치지 않아요
  return { v: s.v, phase: "lobby", hostId: s.hostId, players: people, settings: s.settings, kicked: s.kicked || [], chat: s.chat || [], used: s.used || [], createdAt: s.createdAt, game: s.game || 0, turnNo: s.turnNo || 0 };
}
