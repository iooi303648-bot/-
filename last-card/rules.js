// 마지막 한 장 — 게임 규칙 (화면/네트워크와 상관없는 순수한 로직)
//
// 카드 108장
//   - 4가지 색(빨강·파랑·초록·보라)마다: 0 한 장, 1~9 두 장씩, 쉬어·거꾸로·+2 두 장씩 = 25장
//   - 색 바꾸기 4장, 색 바꾸기+4 4장
// 한 사람에게 7장(방장이 5장으로 바꿀 수 있어요). 버린 더미 맨 위 카드와
//   같은 색, 또는 같은 숫자(같은 그림)이면 낼 수 있어요. 색 바꾸기는 언제나 낼 수 있어요.
// 낼 카드가 없으면 한 장 뽑아요. 뽑은 카드가 맞으면 바로 낼 수 있어요.
// 쉬어: 다음 사람 건너뛰기 / 거꾸로: 순서 방향 바꾸기(둘이면 쉬어와 같아요)
// +2, +4: 다음 사람이 그만큼 뽑고 쉬어요. (방장 설정) 같은 카드를 겹쳐 내면 다음 사람에게 넘길 수 있어요.
// (방장 설정) 카드가 한 장 남으면 "한 장!"을 눌러야 해요. 안 누르면 다른 사람이 잡아서 2장 뽑게 해요.
// 손의 카드를 다 내면 승리.
(function (root) {
  "use strict";

  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 6;
  const CARD_COUNT = 108;
  const COLORS = ["r", "b", "g", "p"]; // 빨강, 파랑, 초록, 보라
  const COLOR_NAMES = { r: "빨강", b: "파랑", g: "초록", p: "보라" };
  const HAND_OPTIONS = [7, 5];
  const TURN_OPTIONS = [20, 40, 0];
  const CATCH_PENALTY = 2;
  const CHAT_KEEP = 40;
  const KIND_NAMES = { skip: "쉬어", rev: "거꾸로", plus2: "+2", wild: "색 바꾸기", wild4: "색 바꾸기+4" };

  // ---------- 카드 ----------
  // id 0~99: 색 카드 (색마다 25장), 100~103: 색 바꾸기, 104~107: 색 바꾸기+4
  function card(id) {
    if (id >= 104) return { color: null, kind: "wild4", num: -1 };
    if (id >= 100) return { color: null, kind: "wild", num: -1 };
    const color = COLORS[Math.floor(id / 25)];
    const k = id % 25;
    if (k === 0) return { color, kind: "num", num: 0 };
    if (k <= 18) return { color, kind: "num", num: ((k - 1) % 9) + 1 };
    if (k <= 20) return { color, kind: "skip", num: -1 };
    if (k <= 22) return { color, kind: "rev", num: -1 };
    return { color, kind: "plus2", num: -1 };
  }
  const isWild = (id) => id >= 100;
  function cardLabel(id) {
    const c = card(id);
    if (!c.color) return KIND_NAMES[c.kind];
    return `${COLOR_NAMES[c.color]} ${c.kind === "num" ? c.num : KIND_NAMES[c.kind]}`;
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- 방 상태 ----------
  function createRoom(hostId, hostName, now = Date.now()) {
    return {
      v: 1,
      phase: "lobby",
      hostId,
      players: [{ id: hostId, name: hostName, hand: [] }],
      settings: { handSize: 7, turnSec: 40, stack: true, callLast: true },
      deck: [],
      discard: [],
      color: null,
      dir: 1,
      turn: 0,
      turnNo: 0,
      turnStart: 0,
      pending: 0,        // 쌓인 +2/+4 장수
      pendingKind: null, // "plus2" | "wild4"
      drew: false,       // 이번 차례에 한 장 뽑았는지 (뽑은 뒤엔 그 카드만 내거나 넘기기)
      drewId: null,
      passes: 0,
      lastCard: null,    // { id, called, turnNo } 한 장 남은 사람
      ev: null,          // 마지막에 일어난 일 (효과음/알림용) { n, kind, by, ... }
      evN: 0,
      winnerId: null,
      results: null,
      round: 0,
      chat: [],
      createdAt: now,
    };
  }

  function findPlayer(state, id) { return state.players.find((p) => p.id === id); }
  function activePlayers(state) { return state.players.filter((p) => !p.left); }
  function currentPlayer(state) { return state.players[state.turn]; }
  function topCard(state) { return state.discard[state.discard.length - 1]; }

  function addPlayer(state, id, name) {
    const existing = findPlayer(state, id);
    if (existing) {
      if (state.phase === "lobby") existing.name = name;
      return state;
    }
    if (state.phase !== "lobby") throw new Error("이미 게임이 시작된 방이에요.");
    if (state.players.length >= MAX_PLAYERS) throw new Error(`방이 꽉 찼어요. (최대 ${MAX_PLAYERS}명)`);
    state.players.push({ id, name, hand: [] });
    return state;
  }

  function addBot(state, byId, id, name) {
    if (byId !== state.hostId) throw new Error("방장만 할 수 있어요.");
    addPlayer(state, id, name);
    findPlayer(state, id).bot = true;
    return state;
  }

  function setSettings(state, byId, settings) {
    if (byId !== state.hostId) throw new Error("방장만 바꿀 수 있어요.");
    if (state.phase !== "lobby") throw new Error("게임 중에는 바꿀 수 없어요.");
    const next = { ...state.settings };
    if (HAND_OPTIONS.includes(settings.handSize)) next.handSize = settings.handSize;
    if (TURN_OPTIONS.includes(settings.turnSec)) next.turnSec = settings.turnSec;
    if (typeof settings.stack === "boolean") next.stack = settings.stack;
    if (typeof settings.callLast === "boolean") next.callLast = settings.callLast;
    state.settings = next;
    return state;
  }

  function event(state, ev) {
    state.evN = (state.evN || 0) + 1;
    state.ev = { n: state.evN, ...ev };
  }

  // 더미에서 한 장 (비면 버린 더미를 섞어서 채워요). 카드가 하나도 없으면 null
  function takeFromDeck(state, rng = Math.random) {
    if (!state.deck.length && state.discard.length > 1) {
      const top = state.discard.pop();
      state.deck = shuffle(state.discard, rng);
      state.discard = [top];
    }
    return state.deck.length ? state.deck.pop() : null;
  }

  function giveCards(state, player, count) {
    let got = 0;
    for (let i = 0; i < count; i++) {
      const c = takeFromDeck(state);
      if (c === null) break;
      player.hand.push(c);
      got++;
    }
    return got;
  }

  function startGame(state, byId, rng = Math.random, now = Date.now()) {
    if (byId !== state.hostId) throw new Error("방장만 시작할 수 있어요.");
    if (state.phase !== "lobby") throw new Error("이미 시작했어요.");
    if (state.players.length < MIN_PLAYERS) throw new Error(`${MIN_PLAYERS}명 이상 모여야 해요.`);
    const deck = shuffle([...Array(CARD_COUNT).keys()], rng);
    const size = state.settings.handSize || 7;
    state.players = shuffle(state.players, rng).map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.bot ? { bot: true } : {}),
      hand: deck.splice(0, size),
    }));
    // 처음 뒤집는 카드는 숫자 카드로
    let first = deck.findIndex((id) => card(id).kind === "num");
    const top = deck.splice(first, 1)[0];
    state.deck = deck;
    state.discard = [top];
    state.color = card(top).color;
    state.dir = 1;
    state.phase = "play";
    state.turn = 0;
    state.turnNo = 1;
    state.turnStart = now;
    state.pending = 0;
    state.pendingKind = null;
    state.drew = false;
    state.drewId = null;
    state.passes = 0;
    state.lastCard = null;
    state.winnerId = null;
    state.results = null;
    state.round = (state.round || 0) + 1;
    event(state, { kind: "start" });
    return state;
  }

  function finish(state, winnerId) {
    state.phase = "over";
    state.winnerId = winnerId;
    state.lastCard = null;
    state.pending = 0;
    state.pendingKind = null;
    state.results = state.players
      .map((p) => ({ id: p.id, name: p.name, left: Boolean(p.left), count: p.hand.length }))
      .sort((a, b) => (a.id === winnerId ? -1 : b.id === winnerId ? 1 : 0) || a.left - b.left || a.count - b.count);
    return state;
  }

  // 다음 사람 (나간 사람은 건너뛰어요)
  function nextIndex(state, from) {
    const n = state.players.length;
    let idx = from;
    for (let i = 0; i < n; i++) {
      idx = (idx + state.dir + n) % n;
      if (!state.players[idx].left) return idx;
    }
    return from;
  }

  function nextTurn(state, now, steps = 1) {
    for (let i = 0; i < steps; i++) state.turn = nextIndex(state, state.turn);
    state.turnNo += 1;
    state.turnStart = now;
    state.drew = false;
    state.drewId = null;
    // "한 장!" 잡기는 다음 사람이 무언가 할 때까지만
    if (state.lastCard && state.lastCard.turnNo < state.turnNo) state.lastCard = null;
  }

  function requireTurn(state, id) {
    if (state.phase !== "play") throw new Error("지금은 게임 중이 아니에요.");
    const p = currentPlayer(state);
    if (!p || p.id !== id) throw new Error("내 차례가 아니에요.");
    return p;
  }

  // 이 카드를 지금 낼 수 있나요?
  function canPlay(state, id) {
    const c = card(id);
    if (state.pending > 0) {
      return Boolean(state.settings.stack) && c.kind === state.pendingKind;
    }
    if (isWild(id)) return true;
    if (c.color === state.color) return true;
    const t = card(topCard(state));
    if (c.kind === "num") return t.kind === "num" && t.num === c.num;
    return c.kind === t.kind;
  }

  function playableIds(state, id) {
    const p = findPlayer(state, id);
    if (!p || state.phase !== "play" || currentPlayer(state).id !== id) return [];
    if (state.drew) return state.drewId !== null && p.hand.includes(state.drewId) && canPlay(state, state.drewId) ? [state.drewId] : [];
    return p.hand.filter((c) => canPlay(state, c));
  }

  // 카드 내기. color: 색 바꾸기 카드일 때 고른 색. sayLast: 한 장 남기며 "한 장!"을 같이 눌렀는지
  function playCard(state, id, cardId, color = null, sayLast = false, now = Date.now()) {
    const p = requireTurn(state, id);
    if (!p.hand.includes(cardId)) throw new Error("내 손에 없는 카드예요.");
    if (state.drew && cardId !== state.drewId) throw new Error("뽑은 카드만 낼 수 있어요.");
    if (!canPlay(state, cardId)) {
      throw new Error(state.pending > 0 ? `이 카드는 낼 수 없어요. ${state.pending}장을 받아요.` : "색이나 숫자가 같아야 낼 수 있어요.");
    }
    const c = card(cardId);
    if (isWild(cardId) && !COLORS.includes(color)) throw new Error("바꿀 색을 골라 주세요.");
    p.hand = p.hand.filter((x) => x !== cardId);
    state.discard.push(cardId);
    state.color = isWild(cardId) ? color : c.color;
    state.passes = 0;
    const ev = { kind: "play", by: id, card: cardId, color: state.color };
    if (p.hand.length === 0) {
      event(state, ev);
      return finish(state, id);
    }
    const two = activePlayers(state).length === 2;
    if (c.kind === "skip") {
      ev.target = currentPlayerAfter(state, 1);
      nextTurn(state, now, 2);
    } else if (c.kind === "rev") {
      state.dir = -state.dir;
      ev.dir = state.dir;
      if (two) { ev.target = currentPlayerAfter(state, 1); nextTurn(state, now, 2); } else nextTurn(state, now, 1);
    } else if (c.kind === "plus2" || c.kind === "wild4") {
      state.pending += c.kind === "plus2" ? 2 : 4;
      state.pendingKind = c.kind;
      if (state.settings.stack) {
        nextTurn(state, now, 1);
      } else {
        // 쌓기 없음: 다음 사람이 바로 받고 쉬어요
        nextTurn(state, now, 1);
        const victim = currentPlayer(state);
        ev.target = victim.id;
        ev.took = giveCards(state, victim, state.pending);
        state.pending = 0;
        state.pendingKind = null;
        nextTurn(state, now, 1);
      }
    } else {
      nextTurn(state, now, 1);
    }
    if (p.hand.length === 1 && state.settings.callLast) {
      state.lastCard = { id, called: Boolean(sayLast), turnNo: state.turnNo };
      ev.called = Boolean(sayLast);
    }
    event(state, ev);
    return state;
  }

  function currentPlayerAfter(state, steps) {
    let idx = state.turn;
    for (let i = 0; i < steps; i++) idx = nextIndex(state, idx);
    return state.players[idx].id;
  }

  // 뽑기 버튼: 쌓인 +카드가 있으면 그만큼 받고 넘기고, 아니면 한 장 뽑아요.
  // 뽑은 뒤에는 그 카드를 내거나 넘겨요 (다른 사람에게는 '뽑았다'만 보여요).
  function drawCard(state, id, now = Date.now(), kind = "draw") {
    const p = requireTurn(state, id);
    if (state.pending > 0) {
      const took = giveCards(state, p, state.pending);
      event(state, { kind: "take", by: id, count: took, timeout: kind === "timeout" });
      state.pending = 0;
      state.pendingKind = null;
      state.passes = 0;
      nextTurn(state, now, 1);
      return state;
    }
    if (state.drew) {
      if (kind === "timeout") return passTurn(state, id, now, true);
      throw new Error("이미 한 장 뽑았어요.");
    }
    const c = takeFromDeck(state);
    if (c === null) {
      // 카드가 하나도 없어요: 그냥 넘겨요
      state.passes += 1;
      event(state, { kind: "pass", by: id, empty: true, timeout: kind === "timeout" });
      if (state.passes >= activePlayers(state).length * 2) {
        const best = activePlayers(state).slice().sort((a, b) => a.hand.length - b.hand.length)[0];
        return finish(state, best.id);
      }
      nextTurn(state, now, 1);
      return state;
    }
    p.hand.push(c);
    state.passes = 0;
    if (state.lastCard && state.lastCard.id === id) state.lastCard = null;
    event(state, { kind: "draw", by: id, timeout: kind === "timeout" });
    if (kind === "timeout") { nextTurn(state, now, 1); return state; }
    state.drew = true;
    state.drewId = c;
    return state;
  }

  // 뽑은 뒤 넘기기
  function passTurn(state, id, now = Date.now(), timeout = false) {
    requireTurn(state, id);
    if (!state.drew) throw new Error("먼저 한 장 뽑아요.");
    event(state, { kind: "keep", by: id, timeout });
    nextTurn(state, now, 1);
    return state;
  }

  // "한 장!" 누르기
  function callLast(state, id) {
    if (state.phase !== "play") throw new Error("지금은 게임 중이 아니에요.");
    const p = findPlayer(state, id);
    if (!p || p.left) throw new Error("방에 있는 사람만 할 수 있어요.");
    const lc = state.lastCard;
    if (lc && lc.id === id && !lc.called) {
      lc.called = true;
      event(state, { kind: "called", by: id });
    }
    return state;
  }

  // "잡았다!" — 한 장 남기고 "한 장!"을 안 누른 사람을 잡으면 그 사람이 2장 뽑아요
  function catchLast(state, byId) {
    if (state.phase !== "play") throw new Error("지금은 게임 중이 아니에요.");
    const lc = state.lastCard;
    if (!lc || lc.called) throw new Error("이미 지나갔어요.");
    if (lc.id === byId) throw new Error("나를 잡을 수는 없어요.");
    const by = findPlayer(state, byId);
    if (!by || by.left) throw new Error("방에 있는 사람만 할 수 있어요.");
    const target = findPlayer(state, lc.id);
    if (!target || target.left || target.hand.length !== 1) { state.lastCard = null; throw new Error("이미 지나갔어요."); }
    const took = giveCards(state, target, CATCH_PENALTY);
    state.lastCard = null;
    event(state, { kind: "caught", by: byId, target: target.id, count: took });
    return state;
  }

  // 지금 잡을 수 있는 사람 (없으면 null)
  function catchable(state) {
    const lc = state.lastCard;
    if (state.phase !== "play" || !lc || lc.called) return null;
    const t = findPlayer(state, lc.id);
    return t && !t.left && t.hand.length === 1 ? lc.id : null;
  }

  // 시간이 다 됐을 때: 누구나 부를 수 있어요. (그 사람 화면이 꺼져 있어도 게임이 멈추지 않게)
  function timeOut(state, turnNo, now = Date.now(), graceMs = 0) {
    if (state.phase !== "play" || state.turnNo !== turnNo) return undefined;
    const sec = state.settings.turnSec;
    if (!sec) return undefined;
    if (now < state.turnStart + sec * 1000 + graceMs) return undefined;
    const id = currentPlayer(state).id;
    if (state.drew) return passTurn(state, id, now, true);
    return drawCard(state, id, now, "timeout");
  }

  function removeFromGame(state, id, now) {
    const index = state.players.findIndex((p) => p.id === id);
    if (index === -1) return state;
    if (state.phase === "lobby") {
      state.players.splice(index, 1);
      if (state.hostId === id) {
        const next = state.players.find((p) => !p.bot);
        if (next) state.hostId = next.id;
        else state.players = []; // 사람이 없으면 방 정리
      }
      return state;
    }
    const player = state.players[index];
    if (player.left) return state;
    player.left = true;
    if (state.hostId === id) {
      const next = state.players.find((p) => !p.left && !p.bot);
      if (next) state.hostId = next.id;
    }
    if (state.phase !== "play") return state;
    // 나간 사람 카드는 더미 밑으로
    state.deck = player.hand.concat(state.deck);
    player.hand = [];
    if (state.lastCard && state.lastCard.id === id) state.lastCard = null;
    const left = activePlayers(state);
    if (left.length <= 1 || left.every((p) => p.bot)) {
      return finish(state, left[0] ? left[0].id : null);
    }
    if (state.turn === index) {
      state.pending = 0;
      state.pendingKind = null;
      nextTurn(state, now, 1);
    }
    event(state, { kind: "left", by: id });
    return state;
  }

  function leaveGame(state, id, now = Date.now()) {
    return removeFromGame(state, id, now);
  }

  function kick(state, byId, targetId, now = Date.now()) {
    if (byId !== state.hostId) throw new Error("방장만 내보낼 수 있어요.");
    if (byId === targetId) throw new Error("나 자신은 내보낼 수 없어요.");
    if (!findPlayer(state, targetId)) return state;
    removeFromGame(state, targetId, now);
    state.kicked = (state.kicked || []).concat(targetId).slice(-20);
    return state;
  }

  function backToLobby(state, byId) {
    if (byId !== state.hostId) throw new Error("방장만 할 수 있어요.");
    state.phase = "lobby";
    state.players = state.players.filter((p) => !p.left).map((p) => ({ id: p.id, name: p.name, ...(p.bot ? { bot: true } : {}), hand: [] }));
    state.deck = [];
    state.discard = [];
    state.color = null;
    state.dir = 1;
    state.turn = 0;
    state.turnNo = 0;
    state.pending = 0;
    state.pendingKind = null;
    state.drew = false;
    state.drewId = null;
    state.passes = 0;
    state.lastCard = null;
    state.ev = null;
    state.winnerId = null;
    state.results = null;
    return state;
  }

  function addChat(state, id, text, now = Date.now()) {
    const p = findPlayer(state, id);
    if (!p) throw new Error("방에 있는 사람만 말할 수 있어요.");
    state.chat = (state.chat || []).concat({ id, name: p.name, text: String(text).slice(0, 60), t: now }).slice(-CHAT_KEEP);
    return state;
  }

  const api = {
    MIN_PLAYERS, MAX_PLAYERS, CARD_COUNT, COLORS, COLOR_NAMES, HAND_OPTIONS, TURN_OPTIONS, CATCH_PENALTY, KIND_NAMES,
    card, isWild, cardLabel, shuffle, topCard, canPlay, playableIds, catchable,
    createRoom, findPlayer, activePlayers, currentPlayer, addPlayer, addBot, setSettings, startGame,
    playCard, drawCard, passTurn, callLast, catchLast, timeOut, leaveGame, kick, backToLobby, addChat,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof self !== "undefined" ? self : this);
