// 규칙 검사: node --test world-tour/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.mjs';

function game(n = 3) {
  let s = E.createRoom('a', '가람', 0);
  ['b', 'c', 'd'].slice(0, n - 1).forEach((id, k) => E.addPlayer(s, id, ['나래', '다온', '라온'][k]));
  let k = 0;
  E.startGame(s, 'a', () => 0.999 - (k++ * 0), 0); // 순서 섞기가 그대로 두도록
  s.players.sort((x, y) => x.id.localeCompare(y.id));
  s.current = 0;
  return s;
}
const id = (s) => s.players[s.current].id;

test('월급, 사기, 짓기, 통행료가 원본과 같아요', () => {
  const s = game();
  s.players[0].pos = 30;
  E.roll(s, 'a', [1, 2]);
  assert.equal(s.players[0].cash, 340);
  assert.equal(s.players[0].pos, 1);
  assert.equal(s.phase, 'buy');
  E.buy(s, 'a');
  assert.equal(s.players[0].cash, 328);
  assert.equal(E.assets(s, 0), 340);
  E.build(s, 'a', 1);
  assert.equal(s.properties[1].level, 1);
  const fee = E.rent(s, 1);
  E.endTurn(s, 'a', 1);
  assert.equal(id(s), 'b');
  s.players[1].pos = 31;
  const before = s.players[0].cash;
  E.roll(s, 'b', [1, 1]);
  assert.equal(s.players[0].cash, before + fee);
  assert.equal(s.players[1].cash, 340 - fee);
  assert.equal(s.ev.kind, 'move');
  assert.equal(s.ev.from, 31);
  assert.equal(s.ev.steps, 2);
});

test('내 차례가 아니면 아무것도 못 해요', () => {
  const s = game();
  assert.throws(() => E.roll(s, 'b', [1, 1]), /내 차례/);
  assert.throws(() => E.endTurn(s, 'a'), /주사위/);
});

test('같은 색을 다 모으면 통행료 2배, 호텔까지만', () => {
  const s = game();
  for (let i = 0; i < 32; i++) if (E.TILES[i].type === 'city' && E.TILES[i].group === 0) s.properties[i] = { owner: 0, level: 0 };
  assert.equal(E.rent(s, 1), 6);
  E.build(s, 'a', 1); E.build(s, 'a', 1); E.build(s, 'a', 1);
  assert.throws(() => E.build(s, 'a', 1));
  assert.equal(E.rent(s, 1), 60);
});

test('돈이 모자라면 자동 판매, 그래도 모자라면 파산', () => {
  const s = game();
  s.players[0].cash = 1;
  s.properties[31] = { owner: 0, level: 3 };
  assert.equal(E.charge(s, 0, 20, 1), 20);
  assert.equal(E.owned(s, 0).length, 0);
  s.players[1].bankrupt = true;
  s.players[2].cash = 2;
  assert.equal(E.charge(s, 2, 15, 0), 2);
  assert.equal(s.players[2].bankrupt, true);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 0);
});

test('4명이 돌아가며 하고, 마지막 라운드가 끝나면 총자산으로 승부', () => {
  const s = game(4);
  s.maxRounds = 2;
  const seen = [];
  for (let n = 0; n < 8; n++) {
    seen.push(id(s));
    E.roll(s, id(s), [3, 4]);
    if (s.phase === 'travel') E.travel(s, id(s), 31);
    E.endTurn(s, id(s), n);
  }
  assert.deepEqual(seen, ['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd']);
  assert.equal(s.phase, 'over');
  assert.notEqual(s.winner, null);
});

test('게임 중에 나가면 도시가 비고, 차례가 넘어가요', () => {
  const s = game(3);
  s.properties[1] = { owner: 0, level: 2 };
  E.leaveGame(s, 'a', 5);
  assert.equal(s.properties[1], undefined);
  assert.equal(id(s), 'b');
  assert.equal(s.turnStart, 5);
  assert.equal(s.hostId, 'b');
  E.kick(s, 'b', 'c');
  assert.equal(s.phase, 'over');
  assert.equal(s.players[s.winner].id, 'b');
});

test('시간이 다 되면 대신 굴리고 넘겨요', () => {
  const s = game();
  s.settings.turnSec = 30;
  assert.equal(E.timeOut(s, s.turnNo, 1000, [1, 2]), undefined);
  const turnNo = s.turnNo;
  E.timeOut(s, turnNo, 31000, [1, 2]);
  assert.equal(s.players[0].pos, 3);
  assert.equal(s.properties[3], undefined);
  assert.equal(id(s), 'b');
  assert.equal(E.timeOut(s, turnNo, 99000, [1, 2]), undefined);
});

test('무인도는 한 번 쉬고, 세계여행은 고른 도시에 도착', () => {
  const s = game();
  s.players[0].pos = 6;
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.players[0].skip, 1);
  s.phase = 'ready';
  E.roll(s, 'a', [3, 4]);
  assert.equal(s.players[0].pos, 8);
  assert.equal(s.ev.kind, 'rest');
  s.phase = 'ready';
  s.players[0].pos = 22;
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.phase, 'travel');
  E.travel(s, 'a', 31);
  assert.equal(s.players[0].pos, 31);
  assert.equal(s.phase, 'buy');
});

test('대기실로 돌아가면 같은 사람들이 남아요', () => {
  const s = game(3);
  E.leaveGame(s, 'c');
  const back = E.backToLobby(s, 'a');
  assert.equal(back.phase, 'lobby');
  assert.deepEqual(back.players.map((p) => p.id), ['a', 'b']);
  assert.equal(back.properties, undefined);
});

test('로봇끼리 300판: 돈·위치·소유가 항상 바르게', () => {
  for (let seed = 1; seed <= 300; seed++) {
    let k = seed;
    const random = () => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; };
    const n = 2 + (seed % 3);
    let s = E.createRoom('p0', 'p0');
    for (let i = 1; i < n; i++) E.addPlayer(s, 'p' + i, 'p' + i);
    E.startGame(s, 'p0', random, 0);
    for (let step = 0; step < 2000 && s.phase !== 'over'; step++) {
      const who = id(s);
      if (random() < 0.01) { E.leaveGame(s, s.players[Math.floor(random() * n)].id, step); continue; }
      E.roll(s, who, [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)], Math.floor(random() * 7));
      if (s.phase === 'travel') E.travel(s, who, E.botTravelChoice(s));
      if (s.phase === 'buy' && E.botWantsBuy(s)) E.buy(s, who);
      if (s.phase === 'build' && E.botWantsBuild(s)) E.build(s, who, s.players[s.current].pos);
      for (const p of s.players) { assert(p.cash >= 0); assert(p.pos >= 0 && p.pos < 32); }
      for (const [i, p] of Object.entries(s.properties)) { assert.equal(E.TILES[i].type, 'city'); assert(E.inGame(s.players[p.owner])); }
      if (s.phase !== 'over') E.endTurn(s, who, step);
      if (s.phase !== 'over') assert(E.inGame(s.players[s.current]));
      JSON.parse(JSON.stringify(s));
    }
    assert.equal(s.phase, 'over');
  }
});
