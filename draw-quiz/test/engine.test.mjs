import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../engine.mjs";
import { WORDS, offer, poolSize } from "../words.mjs";
import { effective } from "../board.mjs";
const T = 1000000;
function room(n = 3, set = {}) {
  let s = E.createRoom("a", "가람", T);
  ["b", "c", "d", "e"].slice(0, n - 1).forEach((id) => E.addPlayer(s, id, id));
  E.setSettings(s, "a", set);
  return E.startGame(s, "a", () => 0.999, T); // 섞이지 않음: a, b, c
}
const pick = (s, w = "눈사람") => E.chooseWord(s, E.drawerId(s), w, "자연", "x1y2z3", T);

test("제시어: 2000개 넘고 겹치지 않아요", () => {
  assert.ok(WORDS.length >= 2000, WORDS.length);
  assert.equal(new Set(WORDS.map((w) => E.normalize(w.w))).size, WORDS.length);
  assert.ok(WORDS.every((w) => w.w.length <= 20 && /^[가-힣 ]+$/.test(w.w)));
  for (const lv of E.LEVELS) assert.ok(poolSize(lv) >= 300);
});
test("제시어: 꾸미는 말, 속담, 사자성어 없이 낱말만 나와요", () => {
  assert.ok(!E.LEVELS.includes("mix"));
  assert.ok(WORDS.every((w) => !["속담과 표현", "사자성어"].includes(w.cat)));
  const ids = new Set(WORDS.map((w) => w.id));
  for (const lv of [...E.LEVELS, "mix"]) for (let i = 0; i < 200; i++) assert.ok(offer(lv).every((o) => ids.has(o.w))); // 예전 방에 섞기가 남아 있어도 낱말만
});
test("제시어: 나온 말은 다시 안 나와요", () => {
  const used = [];
  for (let i = 0; i < 100; i++) { const o = offer("easy", used); assert.equal(o.length, 3); assert.ok(o.every((x) => !used.includes(x.id))); used.push(o[0].id); }
  assert.equal(offer("easy", WORDS.map((w) => w.id)).length, 3); // 다 나와도 멈추지 않아요
});
test("제시어는 방 정보에 그대로 안 적혀요", () => {
  const s = pick(room());
  assert.ok(!JSON.stringify(s).includes("눈사람"));
  assert.equal(E.wordOf(s), "눈사람");
  for (const w of WORDS) assert.equal(E.unhide(E.hide(w.w, "abc123"), "abc123"), w.w);
});
test("빨리 맞힐수록 점수가 높고, 띄어쓰기는 괜찮아요", () => {
  const fast = pick(room()); E.say(fast, "b", "눈 사람!", undefined, T);
  assert.equal(E.findPlayer(fast, "b").score, 10); assert.equal(E.findPlayer(fast, "a").score, 5);
  assert.equal(fast.phase, "show"); assert.deepEqual(fast.used, ["눈사람"]);
  const slow = pick(room()); E.say(slow, "b", "눈사람", undefined, T + 89000);
  assert.equal(E.findPlayer(slow, "b").score, 5);
});
test("모두 맞힐 때까지: 정답은 채팅에 안 보이고, 맞힌 친구가 흘릴 수 없어요", () => {
  const s = pick(room(3, { finish: "everyone" }));
  E.say(s, "b", "눈사람", undefined, T);
  assert.equal(s.phase, "draw");
  assert.ok(!JSON.stringify(s.chat).includes("눈사람"));
  assert.throws(() => E.say(s, "b", "답은 눈사람이야"));
  E.say(s, "c", "눈사람", undefined, T + 1);
  assert.equal(s.phase, "show"); assert.equal(E.findPlayer(s, "a").score, 4);
});
test("출제자는 그리는 동안 말할 수 없어요", () => { const s = pick(room()); assert.throws(() => E.say(s, "a", "눈사람")); });
test("20초 동안 안 그리면 넘어가고, 그리면 끝까지 가요", () => {
  const s = pick(room());
  assert.equal(E.advance(s, T + 19000), undefined);
  E.advance(s, T + 20000); assert.equal(s.why, "idle");
  const q = pick(room()); E.markInked(q, "a");
  assert.equal(E.advance(q, T + 30000), undefined);
  E.advance(q, T + 90000); assert.equal(q.why, "time");
});
test("안 고르면 넘어가고, 출제자가 바뀌고, 끝나요", () => {
  const s = room(2, { laps: 1 }); let t = T;
  t += 15000; E.advance(s, t); assert.equal(s.why, "nopick");
  t += 7000; E.advance(s, t); assert.equal(E.drawerId(s), "b");
  t += 15000; E.advance(s, t); t += 7000; E.advance(s, t); assert.equal(s.phase, "over");
});
test("글자로 썼다고 신고하면 점수를 되돌려요", () => {
  const s = pick(room(4, { finish: "everyone" }));
  E.say(s, "b", "눈사람", undefined, T);
  E.voteLetters(s, "c", T); assert.equal(s.phase, "draw");
  E.voteLetters(s, "c", T); assert.equal(s.phase, "draw");
  E.voteLetters(s, "d", T); assert.equal(s.why, "letters");
  assert.deepEqual(s.players.map((p) => p.score), [0, 0, 0, 0]);
});
test("아까운 답과 힌트", () => {
  const s = pick(room());
  assert.ok(E.isClose(s, "눈사랑")); assert.ok(E.isClose(s, "눈사")); assert.ok(!E.isClose(s, "사람눈")); assert.ok(!E.isClose(s, "눈사람"));
  assert.deepEqual(E.hints(s, T), { boxes: ["", "", ""], cat: null });
  assert.equal(E.hints(s, T + 46000).cat, "자연");
  assert.equal(E.hints(s, T + 80000).boxes[0], "ㄴ");
});
test("나가기: 출제자가 나가면 다음 차례, 방장이 넘어가고, 한 명 남으면 끝", () => {
  const s = pick(room()); E.leaveGame(s, "a", T);
  assert.equal(s.why, "left"); assert.equal(s.hostId, "b");
  E.kick(s, "b", "c", T); assert.equal(s.phase, "over");
});
test("다시 하기: 나온 제시어를 기억해요", () => {
  let s = pick(room(2, { laps: 1 })); E.say(s, "b", "눈사람", undefined, T); E.leaveGame(s, "b", T);
  s = E.backToLobby(s, "a"); assert.deepEqual(s.used, ["눈사람"]); assert.equal(s.players.length, 1);
});
test("그림: 되돌리기는 이어진 선을 한 번에 지워요", () => {
  const A = [0, 0, 4, 1, 1], B = [0, 1, 4, 2, 2], C = [4, 1, 4, 3, 3];
  assert.deepEqual(effective([A, B, C, [3]]), [A]);
  assert.deepEqual(effective([A, [2], [3]]), [A]);
  assert.deepEqual(effective([A, [2], B]), [B]);
  assert.deepEqual(effective([[3], A]), [A]);
});
test("아무렇게나 200판 해도 끝나요", () => {
  for (let g = 0; g < 200; g++) {
    const n = 2 + (g % 4), s = room(n, { laps: 1 + (g % 3), finish: g % 2 ? "first" : "everyone" }); let t = T;
    for (let k = 0; k < 2000 && s.phase !== "over"; k++) {
      t += Math.random() * 9000; const id = s.players[Math.floor(Math.random() * n)].id;
      try {
        const r = Math.random();
        if (s.phase === "pick" && r < 0.7) E.chooseWord(s, E.drawerId(s), "사과", "과일", "q", t);
        else if (r < 0.2) E.say(s, id, "사과", "사과", t); else if (r < 0.4) E.markInked(s, id); else if (r < 0.43) E.voteLetters(s, id, t); else if (r < 0.435) E.leaveGame(s, id, t);
      } catch { /* 규칙에 막힌 행동 */ }
      E.advance(s, t);
    }
    assert.equal(s.phase, "over"); assert.ok(s.players.every((p) => p.score >= 0));
  }
});
