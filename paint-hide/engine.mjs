// 물감 숨바꼭질 — 게임 규칙 (화면과 상관없이 돌아가는 부분)
// 한 판: 숨기(술래는 눈 감기) → 찾기 → 결과. 술래는 판마다 차례로 바뀌어요.
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const LAP_OPTIONS = [1, 2];        // 모두 술래를 몇 번씩 해 볼까요
export const HIDE_OPTIONS = [40, 60];     // 숨는 시간 (초)
export const SEEK_OPTIONS = [90, 150];    // 찾는 시간 (초)
export const RESULT_SEC = 7;              // 결과 보여 주는 시간
export const POINTS = { survive: 3, find: 2, all: 2 };

export const inGame = (p) => p && !p.left;
export const indexOf = (s, id) => s.players.findIndex((p) => p.id === id);
export const findPlayer = (s, id) => s.players.find((p) => p.id === id);

function josa(name, withB, withoutB) {
  const code = String(name).slice(-1).charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return `${name}${withB}(${withoutB})`;
  return name + ((code - 0xac00) % 28 ? withB : withoutB);
}
export const eul = (n) => josa(n, '을', '를');
export const iga = (n) => josa(n, '이', '가');

export function log(s, text) { s.logs = [text, ...(s.logs || [])].slice(0, 20); }
function event(s, ev) { s.evN = (s.evN || 0) + 1; s.ev = { n: s.evN, ...ev }; }

// 이번 판 술래
export const seekerId = (s) => s.order?.[s.seekerAt] ?? null;
export const isSeeker = (s, id) => seekerId(s) === id;
export const hiders = (s) => s.players.filter((p) => inGame(p) && p.id !== seekerId(s));
export const stillHidden = (s) => hiders(s).filter((p) => !s.found?.[p.id]);
export const phaseEnds = (s) => s.phaseStart + 1000 * (s.phase === 'hide' ? s.settings.hideSec : s.phase === 'seek' ? s.settings.seekSec : RESULT_SEC);

// ---------- 방 ----------
export function createRoom(hostId, hostName, now = Date.now()) {
  return {
    v: 1, phase: 'lobby', hostId,
    players: [{ id: hostId, name: hostName }],
    settings: { laps: 1, hideSec: 40, seekSec: 90 },
    kicked: [], chat: [], createdAt: now, game: 0,
  };
}

export function addPlayer(s, id, name) {
  const existing = findPlayer(s, id);
  if (existing) { if (s.phase === 'lobby') existing.name = name; return s; }
  if (s.phase !== 'lobby') throw new Error('이미 게임이 시작된 방이에요.');
  if ((s.kicked || []).includes(id)) throw new Error('이 방에는 다시 들어갈 수 없어요.');
  if (s.players.length >= MAX_PLAYERS) throw new Error(`방이 꽉 찼어요. (최대 ${MAX_PLAYERS}명)`);
  s.players.push({ id, name });
  return s;
}

export function addBot(s, byId, id, name) {
  if (byId !== s.hostId) throw new Error('방장만 할 수 있어요.');
  addPlayer(s, id, name);
  findPlayer(s, id).bot = true;
  return s;
}

export function setSettings(s, byId, next) {
  if (byId !== s.hostId) throw new Error('방장만 바꿀 수 있어요.');
  if (s.phase !== 'lobby') throw new Error('게임 중에는 바꿀 수 없어요.');
  if (LAP_OPTIONS.includes(next.laps)) s.settings.laps = next.laps;
  if (HIDE_OPTIONS.includes(next.hideSec)) s.settings.hideSec = next.hideSec;
  if (SEEK_OPTIONS.includes(next.seekSec)) s.settings.seekSec = next.seekSec;
  return s;
}

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function startGame(s, byId, rng = Math.random, now = Date.now()) {
  if (byId !== s.hostId) throw new Error('방장만 시작할 수 있어요.');
  if (s.phase !== 'lobby') throw new Error('이미 시작했어요.');
  const people = s.players.filter((p) => !p.left);
  if (people.length < MIN_PLAYERS) throw new Error(`${MIN_PLAYERS}명 이상 모여야 해요.`);
  // 자리 번호(seat)는 색깔과 위치 저장에 써요
  s.players = shuffle(people, rng).map((p, seat) => ({ id: p.id, name: p.name, seat, ...(p.bot ? { bot: true } : {}), score: 0, finds: 0, survived: 0, left: false }));
  const order = [];
  for (let lap = 0; lap < s.settings.laps; lap++) order.push(...s.players.map((p) => p.id));
  Object.assign(s, { order, seekerAt: 0, round: 1, logs: [], results: [], game: (s.game || 0) + 1, ev: null, evN: 0, winner: null });
  beginRound(s, now);
  return s;
}

function beginRound(s, now) {
  s.phase = 'hide';
  s.phaseStart = now;
  s.found = {};
  s.roundNo = (s.roundNo || 0) + 1;
  const seeker = findPlayer(s, seekerId(s));
  log(s, `${s.round}판: 술래는 ${seeker.name}! 다른 친구들은 숨어요.`);
  event(s, { kind: 'round' });
}

function endRound(s, now, why) {
  const seeker = findPlayer(s, seekerId(s));
  const survivors = stillHidden(s);
  const foundIds = Object.keys(s.found || {});
  if (why !== 'seeker-left') {
    survivors.forEach((p) => { p.score += POINTS.survive; p.survived += 1; });
    if (seeker) {
      seeker.score += foundIds.length * POINTS.find;
      if (!survivors.length && foundIds.length) seeker.score += POINTS.all;
    }
  }
  s.results = [{ round: s.round, seeker: seeker?.name, found: foundIds.map((id) => findPlayer(s, id)?.name), survived: survivors.map((p) => p.name), why }, ...(s.results || [])].slice(0, 12);
  log(s, why === 'seeker-left' ? '술래가 나가서 이번 판은 점수 없이 끝나요.'
    : survivors.length ? `${s.round}판 끝! 끝까지 숨은 친구: ${survivors.map((p) => p.name).join(', ')}` : `${s.round}판 끝! ${seeker.name}, 모두 찾았어요!`);
  s.phase = 'result';
  s.phaseStart = now;
  event(s, { kind: 'roundEnd', why });
}

function nextRound(s, now) {
  // 나간 사람 차례는 건너뛰어요
  let at = s.seekerAt + 1;
  while (at < s.order.length && !inGame(findPlayer(s, s.order[at]))) at++;
  if (at >= s.order.length || s.players.filter(inGame).length < MIN_PLAYERS) return finish(s);
  s.seekerAt = at;
  s.round += 1;
  beginRound(s, now);
}

function finish(s) {
  s.phase = 'over';
  const alive = s.players.filter(inGame).sort((a, b) => b.score - a.score || b.survived - a.survived);
  s.winner = alive[0]?.id ?? null;
  log(s, alive.length ? `게임 끝! ${alive[0].name}의 승리예요.` : '게임 끝!');
  event(s, { kind: 'over' });
}

// 시간이 지나면 다음 단계로 (누가 불러도 결과가 같아요)
export function advance(s, now = Date.now()) {
  if (!s || !['hide', 'seek', 'result'].includes(s.phase)) return undefined;
  if (now < phaseEnds(s)) return undefined;
  if (s.phase === 'hide') {
    s.phase = 'seek';
    s.phaseStart = now;
    log(s, `찾기 시작! ${findPlayer(s, seekerId(s)).name}, 친구들을 찾아요.`);
    event(s, { kind: 'seek' });
  } else if (s.phase === 'seek') endRound(s, now, 'time');
  else nextRound(s, now);
  return s;
}

// 술래가 찾았어요 (술래 화면에서 가까이 보고 누른 친구)
export function find(s, byId, targetId, now = Date.now()) {
  if (s.phase !== 'seek') throw new Error('지금은 찾을 수 없어요.');
  if (!isSeeker(s, byId)) throw new Error('술래만 찾을 수 있어요.');
  const target = findPlayer(s, targetId);
  if (!inGame(target) || targetId === byId || s.found[targetId]) return s;
  s.found[targetId] = now;
  findPlayer(s, byId).finds += 1;
  log(s, `${findPlayer(s, byId).name}, ${eul(target.name)} 찾았어요!`);
  event(s, { kind: 'found', target: targetId, by: byId });
  if (!stillHidden(s).length) endRound(s, now, 'all');
  return s;
}

// 게임에서 빠지기 (나가기·내보내기 공통)
function removeFromGame(s, id, now, text) {
  const i = indexOf(s, id);
  if (i < 0) return s;
  const p = s.players[i];
  if (s.phase === 'lobby') s.players.splice(i, 1);
  else {
    if (p.left) return s;
    p.left = true;
    if (s.phase !== 'over') {
      log(s, text);
      const alive = s.players.filter(inGame);
      if (alive.length < MIN_PLAYERS) finish(s);
      else if (['hide', 'seek'].includes(s.phase)) {
        if (seekerId(s) === id) endRound(s, now, 'seeker-left');
        else if (s.phase === 'seek' && !stillHidden(s).length) endRound(s, now, 'all');
      }
    }
  }
  if (s.hostId === id) {
    const next = s.players.find((x) => !x.left && !x.bot && x.id !== id);
    if (next) s.hostId = next.id;
  }
  return s;
}

export function leaveGame(s, id, now = Date.now()) {
  const p = findPlayer(s, id);
  return removeFromGame(s, id, now, `${iga(p ? p.name : '친구')} 나갔어요.`);
}

export function kick(s, byId, targetId, now = Date.now()) {
  if (byId !== s.hostId) throw new Error('방장만 내보낼 수 있어요.');
  if (byId === targetId) throw new Error('나를 내보낼 수는 없어요.');
  const p = findPlayer(s, targetId);
  if (!p) return s;
  s.kicked = [...(s.kicked || []), targetId];
  return removeFromGame(s, targetId, now, `방장이 ${eul(p.name)} 내보냈어요.`);
}

export function backToLobby(s, byId) {
  if (byId !== s.hostId) throw new Error('방장만 할 수 있어요.');
  const people = s.players.filter((p) => !p.left).map((p) => ({ id: p.id, name: p.name, ...(p.bot ? { bot: true } : {}) }));
  const keep = { v: s.v, hostId: s.hostId, settings: s.settings, kicked: s.kicked || [], chat: s.chat || [], createdAt: s.createdAt, game: s.game || 0 };
  return { ...keep, phase: 'lobby', players: people };
}

export function addChat(s, id, text, now = Date.now()) {
  const p = findPlayer(s, id);
  if (!p) throw new Error('방에 있는 사람만 쓸 수 있어요.');
  s.chat = [...(s.chat || []), { id, name: p.name, text: String(text).slice(0, 60), t: now }].slice(-30);
  return s;
}
