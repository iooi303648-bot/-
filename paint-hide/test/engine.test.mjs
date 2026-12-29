// 규칙 검사: node --test paint-hide/test/engine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.mjs';

function game(n = 3, laps = 1) {
  const s = E.createRoom('a', '가람', 0);
  ['b', 'c', 'd', 'e', 'f'].slice(0, n - 1).forEach((id, k) => E.addPlayer(s, id, ['나래', '다온', '라온', '마루', '바다'][k]));
  s.settings.laps = laps;
  E.startGame(s, 'a', () => 0.999, 0); // 섞어도 순서가 그대로
  return s;
}
const T = (s) => E.phaseEnds(s);

test('술래가 차례로 바뀌고, 모두 한 번씩 하면 끝나요', () => {
  const s = game(3);
  const seekers = [];
  while (s.phase !== 'over') {
    seekers.push(E.seekerId(s));
    E.advance(s, T(s)); // 숨기 → 찾기
    E.advance(s, T(s)); // 찾기 → 결과
    E.advance(s, T(s)); // 결과 → 다음 판
  }
  assert.deepEqual(seekers, s.players.map((p) => p.id));
  assert.equal(s.round, 3);
});

test('두 바퀴면 술래를 두 번씩', () => {
  const s = game(2, 2);
  assert.equal(s.order.length, 4);
});

test('시간 전에는 단계가 안 바뀌어요', () => {
  const s = game();
  assert.equal(E.advance(s, T(s) - 1), undefined);
  assert.equal(s.phase, 'hide');
});

test('숨는 동안에는 못 찾고, 술래만 찾을 수 있어요', () => {
  const s = game();
  const seeker = E.seekerId(s);
  const hider = E.hiders(s)[0].id;
  assert.throws(() => E.find(s, seeker, hider), /지금은/);
  E.advance(s, T(s));
  assert.throws(() => E.find(s, hider, seeker), /술래만/);
  E.find(s, seeker, hider, 5);
  assert.equal(s.found[hider], 5);
  assert.equal(s.phase, 'seek');
});

test('점수: 끝까지 숨으면 3점, 술래는 찾을 때마다 2점', () => {
  const s = game(3);
  const seeker = E.seekerId(s);
  const [h1, h2] = E.hiders(s);
  E.advance(s, T(s));
  E.find(s, seeker, h1.id);
  E.advance(s, T(s));
  assert.equal(s.phase, 'result');
  assert.equal(E.findPlayer(s, seeker).score, 2);
  assert.equal(h1.score, 0);
  assert.equal(h2.score, 3);
});

test('모두 찾으면 바로 끝나고 술래 보너스', () => {
  const s = game(3);
  const seeker = E.seekerId(s);
  E.advance(s, T(s));
  E.hiders(s).forEach((h) => E.find(s, seeker, h.id));
  assert.equal(s.phase, 'result');
  assert.equal(E.findPlayer(s, seeker).score, 2 * 2 + 2);
});

test('술래가 나가면 그 판은 점수 없이 끝나고, 다음 술래로', () => {
  const s = game(3);
  const first = E.seekerId(s);
  E.leaveGame(s, first, 10);
  assert.equal(s.phase, 'result');
  assert.ok(s.players.every((p) => p.score === 0));
  E.advance(s, T(s));
  assert.notEqual(E.seekerId(s), first);
  assert.equal(s.phase, 'hide');
});

test('숨은 친구가 나가서 숨은 사람이 없으면 판이 끝나요', () => {
  const s = game(3);
  const seeker = E.seekerId(s);
  const [h1, h2] = E.hiders(s);
  E.advance(s, T(s));
  E.find(s, seeker, h1.id);
  E.leaveGame(s, h2.id, 20);
  assert.equal(s.phase, 'result'); // 2명이 남았으니 다음 판으로 가요
});

test('혼자 남으면 게임 끝, 나간 사람 차례는 건너뛰어요', () => {
  const s = game(4);
  const order = s.order.slice();
  E.leaveGame(s, order[1], 1);
  E.advance(s, T(s)); E.advance(s, T(s)); E.advance(s, T(s));
  assert.equal(E.seekerId(s), order[2]);
  const t = game(2);
  E.kick(t, 'a', 'b');
  assert.equal(t.phase, 'over');
  assert.equal(t.winner, 'a');
});

test('방장이 나가면 다른 사람이 방장, 다시 하기는 대기실로', () => {
  const s = game(3);
  E.leaveGame(s, 'a', 1);
  assert.equal(s.hostId, 'b');
  const x = E.backToLobby(s, 'b');
  assert.equal(x.phase, 'lobby');
  assert.equal(x.players.length, 2);
  assert.throws(() => E.addPlayer(game(), 'z', '새친구'), /이미/);
});

test('무작위로 300판: 항상 끝나고 점수는 0 이상', () => {
  for (let seed = 1; seed <= 300; seed++) {
    let k = seed;
    const rnd = () => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; };
    const n = 2 + (seed % 5);
    const s = E.createRoom('p0', 'p0');
    for (let i = 1; i < n; i++) E.addPlayer(s, 'p' + i, 'p' + i);
    s.settings.laps = 1 + (seed % 2);
    E.startGame(s, 'p0', rnd, 0);
    let t = 0;
    for (let step = 0; step < 500 && s.phase !== 'over'; step++) {
      t += 1000 * (1 + Math.floor(rnd() * 80));
      const r = rnd();
      if (r < 0.02) E.leaveGame(s, s.players[Math.floor(rnd() * n)].id, t);
      else if (r < 0.4 && s.phase === 'seek') { const h = E.stillHidden(s); if (h.length) E.find(s, E.seekerId(s), h[0].id, t); }
      else E.advance(s, t);
      JSON.parse(JSON.stringify(s));
      for (const p of s.players) assert(p.score >= 0);
      if (s.phase !== 'over' && s.phase !== 'lobby') assert(E.inGame(E.findPlayer(s, E.seekerId(s))) || s.phase === 'result');
    }
    assert.equal(s.phase, 'over', `seed ${seed}`);
  }
});
