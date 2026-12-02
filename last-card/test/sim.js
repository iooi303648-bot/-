// 자동 대결: node test/sim.js [판 수]
// 로봇끼리 수천 판을 돌리면서 규칙이 깨지는지(카드가 사라지거나 늘어나는지 등) 검사해요.
const R = require("../rules.js");
const Bot = require("../bot.js");
const assert = require("node:assert");

function rngFrom(seed) {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function checkInvariants(s) {
  if (s.phase !== "lobby") {
    const all = s.deck.concat(s.discard, ...s.players.map((p) => p.hand));
    assert.strictEqual(all.length, R.CARD_COUNT, "카드 수가 108이 아님");
    assert.strictEqual(new Set(all).size, R.CARD_COUNT, "같은 카드가 두 번 있음");
    assert.ok(R.COLORS.includes(s.color), "지금 색이 이상함");
  }
  if (s.phase === "play") {
    assert.ok(!R.currentPlayer(s).left, "나간 사람 차례");
    assert.ok(s.discard.length >= 1, "버린 더미가 비었음");
    if (s.pending) assert.ok(s.settings.stack, "쌓기 없음인데 쌓임");
    if (s.drew) assert.ok(R.currentPlayer(s).hand.includes(s.drewId), "뽑은 카드가 손에 없음");
  }
}

// ---- 작은 규칙 확인 ----
const ids = (pred) => [...Array(R.CARD_COUNT).keys()].filter((i) => pred(R.card(i)));
const find = (color, kind, num = -1, skip = 0) => ids((c) => c.color === color && c.kind === kind && c.num === num)[skip];
assert.strictEqual(ids(() => true).length, 108);
for (const col of R.COLORS) {
  assert.strictEqual(ids((c) => c.color === col).length, 25);
  assert.strictEqual(ids((c) => c.color === col && c.num === 0).length, 1);
  assert.strictEqual(ids((c) => c.color === col && c.num === 7).length, 2);
  assert.strictEqual(ids((c) => c.color === col && c.kind === "plus2").length, 2);
}
assert.strictEqual(ids((c) => c.kind === "wild").length, 4);
assert.strictEqual(ids((c) => c.kind === "wild4").length, 4);

function fixture(n, settings = {}) {
  let s = R.createRoom("a", "가");
  for (let i = 1; i < n; i++) R.addPlayer(s, "abcdef"[i], "나다라마바"[i - 1]);
  R.setSettings(s, "a", settings);
  s = R.startGame(s, "a", rngFrom(7), 0);
  // 순서를 a,b,c... 로 고정
  s.players.sort((x, y) => x.id.localeCompare(y.id));
  s.turn = 0;
  return s;
}
// 카드를 손에 쥐여 주기 (다른 곳에서 빼 와요)
function give(s, pid, cards) {
  const want = new Set(cards);
  const p = R.findPlayer(s, pid);
  const freed = p.hand.filter((c) => !want.has(c));
  s.players.forEach((q) => { q.hand = q.hand.filter((c) => !want.has(c)); });
  s.deck = s.deck.filter((c) => !want.has(c)).concat(freed);
  s.discard = s.discard.filter((c) => !want.has(c));
  p.hand = cards.slice();
}
function setTop(s, id, color) {
  s.players.forEach((q) => { q.hand = q.hand.filter((c) => c !== id); });
  s.deck = s.deck.filter((c) => c !== id);
  s.discard = s.discard.filter((c) => c !== id).concat(s.discard.filter((c) => c === id)).concat(id).filter((c, i, a) => a.indexOf(c) === i);
  s.color = color || R.card(id).color;
}

{
  // 색/숫자 맞추기
  const s = fixture(3);
  setTop(s, find("r", "num", 5));
  give(s, "a", [find("r", "num", 2), find("b", "num", 5), find("b", "num", 6), find("g", "skip"), 100]);
  const ok = R.playableIds(s, "a").map(R.cardLabel).sort();
  assert.deepStrictEqual(ok, ["빨강 2", "색 바꾸기", "파랑 5"].sort());
  assert.throws(() => R.playCard(s, "a", find("b", "num", 6), null, false, 1));
  assert.throws(() => R.playCard(s, "a", 100, null, false, 1), /색/);
  R.playCard(s, "a", 100, "g", false, 1);
  assert.strictEqual(s.color, "g");
  assert.strictEqual(R.currentPlayer(s).id, "b");
  checkInvariants(s);
}
{
  // 쉬어, 거꾸로
  const s = fixture(4);
  setTop(s, find("r", "num", 5));
  give(s, "a", [find("r", "skip"), find("r", "rev"), find("r", "num", 1)]);
  R.playCard(s, "a", find("r", "skip"), null, false, 1);
  assert.strictEqual(R.currentPlayer(s).id, "c");
  give(s, "c", [find("r", "rev", -1, 1), find("r", "num", 2), find("r", "num", 3)]);
  R.playCard(s, "c", find("r", "rev", -1, 1), null, false, 2);
  assert.strictEqual(R.currentPlayer(s).id, "b", "거꾸로 다음은 반대 방향");
  checkInvariants(s);
}
{
  // 둘이면 거꾸로 = 쉬어
  const s = fixture(2);
  setTop(s, find("b", "num", 5));
  give(s, "a", [find("b", "rev"), find("r", "num", 1)]);
  R.playCard(s, "a", find("b", "rev"), null, false, 1);
  assert.strictEqual(R.currentPlayer(s).id, "a");
}
{
  // +2 쌓기
  const s = fixture(3, { stack: true });
  setTop(s, find("g", "num", 5));
  give(s, "a", [find("g", "plus2"), find("r", "num", 1), find("r", "num", 2)]);
  give(s, "b", [find("b", "plus2"), find("b", "num", 1), find("b", "num", 2)]);
  const cBefore = 7;
  give(s, "c", [find("p", "num", 1), find("p", "num", 2), find("p", "num", 3), find("p", "num", 4), find("p", "num", 5), find("p", "num", 6), find("p", "num", 7)]);
  R.playCard(s, "a", find("g", "plus2"), null, false, 1);
  assert.strictEqual(s.pending, 2);
  assert.deepStrictEqual(R.playableIds(s, "b"), [find("b", "plus2")]);
  assert.throws(() => R.playCard(s, "b", find("b", "num", 1), null, false, 2));
  R.playCard(s, "b", find("b", "plus2"), null, false, 2);
  assert.strictEqual(s.pending, 4);
  R.drawCard(s, "c", 3);
  assert.strictEqual(R.findPlayer(s, "c").hand.length, cBefore + 4);
  assert.strictEqual(R.currentPlayer(s).id, "a");
  assert.strictEqual(s.pending, 0);
  checkInvariants(s);
}
{
  // 쌓기 없음: 다음 사람이 바로 받고 쉬어요
  const s = fixture(3, { stack: false });
  setTop(s, find("g", "num", 5));
  give(s, "a", [104, find("r", "num", 1), find("r", "num", 2)]);
  const bBefore = R.findPlayer(s, "b").hand.length;
  R.playCard(s, "a", 104, "r", false, 1);
  assert.strictEqual(R.findPlayer(s, "b").hand.length, bBefore + 4);
  assert.strictEqual(R.currentPlayer(s).id, "c");
  assert.strictEqual(s.pending, 0);
  checkInvariants(s);
}
{
  // 뽑은 뒤에는 그 카드만, 아니면 넘기기
  const s = fixture(3);
  setTop(s, find("g", "num", 5));
  give(s, "a", [find("r", "num", 1), find("r", "num", 2)]);
  s.deck.push(find("g", "num", 9)); // 맨 위
  R.drawCard(s, "a", 1);
  assert.ok(s.drew);
  assert.strictEqual(R.currentPlayer(s).id, "a");
  assert.deepStrictEqual(R.playableIds(s, "a"), [find("g", "num", 9)]);
  assert.throws(() => R.drawCard(s, "a", 2));
  R.passTurn(s, "a", 2);
  assert.strictEqual(R.currentPlayer(s).id, "b");
  assert.ok(!s.drew);
}
{
  // 한 장! 과 잡기
  const s = fixture(3);
  setTop(s, find("g", "num", 5));
  give(s, "a", [find("g", "num", 1), find("r", "num", 2)]);
  R.playCard(s, "a", find("g", "num", 1), null, false, 1);
  assert.strictEqual(R.catchable(s), "a");
  assert.throws(() => R.catchLast(s, "a"));
  R.catchLast(s, "c");
  assert.strictEqual(R.findPlayer(s, "a").hand.length, 3);
  assert.strictEqual(R.catchable(s), null);
  // 같이 누르면 못 잡아요
  give(s, "b", [find("g", "num", 2), find("r", "num", 3)]);
  R.playCard(s, "b", find("g", "num", 2), null, true, 2);
  assert.strictEqual(R.catchable(s), null);
  assert.throws(() => R.catchLast(s, "a"));
  // 늦게 누른 한 장!
  give(s, "c", [find("g", "num", 3), find("r", "num", 4)]);
  R.playCard(s, "c", find("g", "num", 3), null, false, 3);
  R.callLast(s, "c");
  assert.strictEqual(R.catchable(s), null);
  // 다음 사람이 무언가 하면 지나가요
  give(s, "a", [find("g", "num", 4), find("r", "num", 5), find("r", "num", 6)]);
  give(s, "c", [find("r", "num", 4)]);
  s.lastCard = { id: "c", called: false, turnNo: s.turnNo };
  R.playCard(s, "a", find("g", "num", 4), null, false, 4);
  assert.strictEqual(R.catchable(s), null);
  checkInvariants(s);
}
{
  // 시간 끝: 뽑고 넘기기, 쌓인 카드 받기
  const s = fixture(3, { turnSec: 20 });
  assert.strictEqual(R.timeOut(s, s.turnNo, 1000), undefined);
  const n = R.currentPlayer(s).hand.length;
  R.timeOut(s, s.turnNo, 21000);
  assert.strictEqual(s.players[0].hand.length, n + 1);
  assert.strictEqual(R.currentPlayer(s).id, "b");
  assert.ok(!s.drew);
}
{
  // 나가기
  const s = fixture(3);
  R.leaveGame(s, "a", 5);
  assert.strictEqual(R.currentPlayer(s).id, "b");
  checkInvariants(s);
  R.leaveGame(s, "b", 6);
  assert.strictEqual(s.phase, "over");
  assert.strictEqual(s.winnerId, "c");
  checkInvariants(s);
}
console.log("규칙 확인 통과");

// ---- 자동 대결 ----
const games = Number(process.argv[2] || 3000);
const stats = { turns: 0, leaves: 0, catches: 0, timeouts: 0, reshuffles: 0, over: 0, maxHand: 0 };
for (let g = 0; g < games; g++) {
  const rng = rngFrom(g + 1);
  const n = 2 + (g % 5);
  let s = R.createRoom("p0", "사람0");
  for (let i = 1; i < n; i++) R.addBot(s, "p0", "p" + i, "로봇" + i);
  R.setSettings(s, "p0", { stack: g % 2 === 0, callLast: g % 3 !== 0, handSize: g % 4 === 0 ? 5 : 7, turnSec: 20 });
  s = JSON.parse(JSON.stringify(R.startGame(s, "p0", rng, 0)));
  let t = 0;
  let guard = 0;
  while (s.phase === "play" && guard++ < 3000) {
    t += 1000;
    const cur = R.currentPlayer(s);
    const r = rng();
    if (r < 0.002 && R.activePlayers(s).length > 2) {
      R.leaveGame(s, cur.id, t); stats.leaves++;
    } else if (r < 0.03) {
      R.timeOut(s, s.turnNo, t + 30000); stats.timeouts++;
    } else {
      const move = Bot.decide(s, cur.id, rng);
      if (move.kind === "play") R.playCard(s, cur.id, move.card, move.color, move.sayLast, t);
      else if (move.kind === "draw") R.drawCard(s, cur.id, t);
      else R.passTurn(s, cur.id, t);
    }
    const victim = R.catchable(s);
    if (victim && rng() < 0.5) {
      const by = R.activePlayers(s).find((p) => p.id !== victim);
      R.catchLast(s, by.id); stats.catches++;
    }
    if (s.deck.length === 0) stats.reshuffles++;
    stats.maxHand = Math.max(stats.maxHand, ...s.players.map((p) => p.hand.length));
    s = JSON.parse(JSON.stringify(s)); // Firebase에 저장했다가 다시 읽는 것처럼
    checkInvariants(s);
    stats.turns++;
  }
  assert.strictEqual(s.phase, "over", `${g}번째 판이 끝나지 않음`);
  stats.over++;
}
console.log(`${games}판 통과`, stats);
