// 규칙 검사: node --test world-tour/test/engine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.mjs';

function game(n = 3) {
  const s = E.createRoom('a', '가람', 0);
  ['b', 'c', 'd'].slice(0, n - 1).forEach((id, k) => E.addPlayer(s, id, ['나래', '다온', '라온'][k]));
  E.startGame(s, 'a', Math.random, 0);
  s.players.sort((x, y) => x.id.localeCompare(y.id));
  s.current = 0;
  return s;
}
const id = (s) => s.players[s.current].id;
const card = (title) => E.CARDS.findIndex((c) => c.title === title);

test('출발을 지나면 월급과 한 바퀴', () => {
  const s = game();
  s.players[0].pos = 30;
  E.roll(s, 'a', [1, 2]);
  assert.equal(s.players[0].cash, 340);
  assert.equal(s.players[0].laps, 1);
  assert.equal(s.players[0].pos, 1);
  assert.equal(s.phase, 'buy');
  assert.equal(s.ev.kind, 'move');
});

test('한 바퀴 돌기 전에는 땅만 살 수 있고 건물은 못 지어요', () => {
  const s = game();
  s.players[0].pos = 0;
  E.roll(s, 'a', [1, 2]); // 홍콩(3)
  assert.throws(() => E.buy(s, 'a', [true, false, false]), /한 바퀴/);
  E.buy(s, 'a');
  assert.deepEqual(s.properties[3].b, [0, 0, 0]);
  E.endTurn(s, 'a');
  // 다음에 내 도시에 와도 한 바퀴 전이면 짓기 단계가 없어요
  s.current = 0; s.phase = 'ready'; s.players[0].pos = 1;
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.players[0].pos, 3);
  assert.equal(s.phase, 'end');
});

test('한 바퀴 돈 뒤에는 땅과 건물을 골라서 한꺼번에', () => {
  const s = game();
  s.players[0].laps = 1;
  s.players[0].pos = 0;
  E.roll(s, 'a', [1, 2]);
  const t = E.TILES[3];
  E.buy(s, 'a', [true, false, true]); // 별장 + 호텔
  assert.deepEqual(s.properties[3].b, [1, 0, 1]);
  assert.equal(s.players[0].cash, 300 - t.price - E.buildCost(t, 0) - E.buildCost(t, 2));
  assert.equal(E.rent(s, 3), E.baseRent(t) * (1 + 2 + 4));
  E.endTurn(s, 'a');
  s.current = 0; s.phase = 'ready'; s.players[0].pos = 1;
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.phase, 'build');
  assert.throws(() => E.build(s, 'a', [true, false, false]), /골라/); // 이미 있는 별장만 고르면 안 돼요
  E.build(s, 'a', [false, true, false]);
  assert.deepEqual(s.properties[3].b, [1, 1, 1]);
  assert.equal(E.rent(s, 3), E.baseRent(t) * 10);
});

test('세계여행: 출발을 넘어가면 월급, 내 도시면 건물 고르기', () => {
  const s = game();
  s.properties[1] = { owner: 0, b: [0, 0, 0] };
  s.players[0].pos = 22;
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.phase, 'travel');
  E.travel(s, 'a', 1);
  assert.equal(s.players[0].pos, 1);
  assert.equal(s.players[0].cash, 340);
  assert.equal(s.players[0].laps, 1);
  assert.equal(s.phase, 'build');
  // 출발을 넘지 않으면 월급 없음
  const x = game();
  x.players[0].pos = 22;
  E.roll(x, 'a', [1, 1]);
  E.travel(x, 'a', 31);
  assert.equal(x.players[0].cash, 300);
  assert.equal(x.phase, 'buy');
  assert.throws(() => { const y = game(); y.players[0].pos = 22; E.roll(y, 'a', [1, 1]); E.travel(y, 'a', E.TRAVEL); });
});

test('다른 사람 도시 사기: 통행료 낸 뒤 1.5배, 다 지은 도시는 안 돼요', () => {
  const s = game();
  s.properties[3] = { owner: 1, b: [1, 0, 0] };
  s.players[0].pos = 1;
  const fee = E.rent(s, 3), price = E.takeoverPrice(s, 3);
  assert.equal(price, Math.ceil((E.TILES[3].price + E.buildCost(E.TILES[3], 0)) * 1.5));
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.phase, 'takeover');
  E.takeover(s, 'a');
  assert.equal(s.properties[3].owner, 0);
  assert.deepEqual(s.properties[3].b, [1, 0, 0]);
  assert.equal(s.players[1].cash, 300 + fee + price);
  assert.equal(s.players[0].cash, 300 - fee - price);
  const x = game();
  x.properties[3] = { owner: 1, b: [1, 1, 1] };
  x.players[0].pos = 1;
  E.roll(x, 'a', [1, 1]);
  assert.equal(x.phase, 'end');
  const y = game();
  y.settings.takeover = false;
  y.properties[3] = { owner: 1, b: [0, 0, 0] };
  y.players[0].pos = 1;
  E.roll(y, 'a', [1, 1]);
  assert.equal(y.phase, 'end');
});

test('더블: 한 번 더, 세 번이면 무인도, 무인도에서 더블이면 탈출', () => {
  const s = game();
  E.roll(s, 'a', [2, 2], card('뜻밖의 보너스')); // 4: 방콕? → 출발0+4=4 마닐라
  assert.equal(s.again, true);
  E.endTurn(s, 'a', 1);
  assert.equal(id(s), 'a');
  assert.equal(s.phase, 'ready');
  E.roll(s, 'a', [1, 1]);
  E.endTurn(s, 'a', 2);
  assert.equal(id(s), 'a');
  E.roll(s, 'a', [3, 3]);
  assert.equal(s.players[0].pos, E.ISLAND);
  assert.equal(s.players[0].skip, 1);
  E.endTurn(s, 'a', 3);
  assert.equal(id(s), 'b');
  E.roll(s, 'b', [1, 2]); E.endTurn(s, 'b', 4);
  E.roll(s, 'c', [1, 2]); E.endTurn(s, 'c', 5);
  E.roll(s, 'a', [2, 2]); // 무인도에서 더블 → 탈출, 한 번 더는 없음
  assert.equal(s.players[0].pos, E.ISLAND + 4);
  assert.equal(s.players[0].skip, 0);
  assert.equal(s.again, false);
});

test('같은 색을 다 모으면 통행료 2배', () => {
  const s = game();
  for (let i = 0; i < 32; i++) if (E.TILES[i].type === 'city' && E.TILES[i].group === 0) s.properties[i] = { owner: 0, b: [0, 0, 0] };
  assert.equal(E.rent(s, 1), 6);
});

test('돈이 모자라면 팔 도시를 직접 골라요', () => {
  const s = game();
  s.properties[31] = { owner: 1, b: [1, 1, 1] }; // 나래의 서울
  s.properties[1] = { owner: 0, b: [0, 0, 0] };
  s.properties[13] = { owner: 0, b: [0, 0, 0] };
  s.properties[30] = { owner: 0, b: [1, 0, 0] };
  s.players[0].cash = 100;
  s.players[0].pos = 29;
  const fee = E.rent(s, 31);
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.phase, 'sell');
  assert.equal(s.debt.amount, fee);
  assert.throws(() => E.endTurn(s, 'a'), /팔 도시/);
  assert.throws(() => E.sellCity(s, 'a', 31), /내 도시/);
  E.sellCity(s, 'a', 13); // 내가 고른 로마
  assert.equal(s.properties[13], undefined);
  assert.equal(s.properties[1].owner, 0); // 다른 도시는 그대로
  if (s.phase === 'sell') E.sellCity(s, 'a', 30);
  assert.equal(s.phase, 'end');
  assert.equal(s.debt, null);
  assert.equal(s.players[1].cash, 300 + fee);
  assert.equal(s.players[0].cash >= 0, true);
});

test('다 팔아도 모자라면 바로 파산', () => {
  const s = game();
  s.players[0].cash = 1;
  s.properties[31] = { owner: 0, b: [1, 1, 1] };
  assert.equal(E.charge(s, 0, 20, 1), 0); // 팔면 낼 수 있으면 고르기
  assert.equal(s.phase, 'sell');
  s.phase = 'ready'; s.debt = null;
  s.players[1].bankrupt = true;
  s.current = 2; s.players[2].cash = 2;
  assert.equal(E.charge(s, 2, 15, 0), 2);
  assert.equal(s.players[2].bankrupt, true);
  assert.equal(s.phase, 'over');
});

test('행운 카드: 생일, 한턱, 이동, 할인권, 탈출권', () => {
  let s = game();
  s.players[0].pos = 0;
  E.roll(s, 'a', [1, 1], card('생일 축하'));
  assert.equal(s.players[0].cash, 320);
  assert.equal(s.players[1].cash, 290);
  s = game(); s.players[0].pos = 0;
  E.roll(s, 'a', [1, 1], card('한턱 쏘기'));
  assert.equal(s.players[0].cash, 280);
  assert.equal(s.players[2].cash, 310);
  s = game(); s.players[0].pos = 25;
  E.roll(s, 'a', [1, 1], card('모두의 기금으로')); // 27 → 16, 출발을 넘어요
  assert.equal(s.players[0].pos, E.FUND);
  assert.equal(s.players[0].cash, 300 + 40 + 20);
  s = game(); s.players[0].pos = 0;
  E.roll(s, 'a', [1, 1], card('무인도 표류'));
  assert.equal(s.players[0].pos, E.ISLAND);
  assert.equal(s.players[0].skip, 1);
  assert.equal(s.players[0].cash, 300);
  s = game(); s.players[0].pos = 0;
  E.roll(s, 'a', [1, 1], card('비행기 표'));
  assert.equal(s.phase, 'travel');
  s = game(); s.players[0].pos = 0;
  E.roll(s, 'a', [1, 1], card('무인도 탈출권'));
  assert.equal(s.players[0].escape, true);
  s.phase = 'end'; s.players[0].pos = 6; s.phase = 'ready';
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.players[0].skip, 0);
  assert.equal(s.players[0].escape, false);
  s = game(); s.players[0].coupon = true;
  s.properties[3] = { owner: 1, b: [1, 0, 0] };
  s.players[0].pos = 1;
  const fee = E.rent(s, 3);
  E.roll(s, 'a', [1, 1]);
  assert.equal(s.players[1].cash, 300 + Math.ceil(fee / 2));
  assert.equal(s.players[0].coupon, false);
});

test('4명이 돌아가며 하고, 마지막 라운드가 끝나면 총자산으로 승부', () => {
  const s = game(4);
  s.maxRounds = 2;
  const seen = [];
  for (let n = 0; n < 8; n++) {
    seen.push(id(s));
    E.roll(s, id(s), [3, 4], card('뜻밖의 보너스'));
    if (s.phase === 'travel') E.travel(s, id(s), 31);
    E.endTurn(s, id(s), n);
  }
  assert.deepEqual(seen, ['a', 'b', 'c', 'd', 'a', 'b', 'c', 'd']);
  assert.equal(s.phase, 'over');
});

test('게임 중에 나가면 도시가 비고, 차례가 넘어가요', () => {
  const s = game(3);
  s.properties[1] = { owner: 0, b: [1, 1, 0] };
  E.leaveGame(s, 'a', 5);
  assert.equal(s.properties[1], undefined);
  assert.equal(id(s), 'b');
  assert.equal(s.hostId, 'b');
  E.kick(s, 'b', 'c');
  assert.equal(s.phase, 'over');
});

test('시간이 다 되면 대신 굴리고 넘겨요 (팔기 중이면 싼 도시부터)', () => {
  const s = game();
  s.settings.turnSec = 30;
  const turnNo = s.turnNo;
  E.timeOut(s, turnNo, 31000, [1, 2]);
  assert.equal(s.players[0].pos, 3);
  assert.equal(s.properties[3], undefined);
  assert.equal(id(s), 'b');
  const x = game();
  x.settings.turnSec = 30;
  x.properties[31] = { owner: 1, b: [1, 1, 1] };
  x.properties[1] = { owner: 0, b: [0, 0, 0] };
  x.properties[29] = { owner: 0, b: [1, 1, 1] };
  x.players[0].cash = 50; x.players[0].pos = 29;
  E.roll(x, 'a', [1, 1]);
  assert.equal(x.phase, 'sell');
  E.timeOut(x, x.turnNo, 99999, [1, 1]);
  assert.equal(x.properties[1], undefined); // 싼 도시부터
  assert.equal(id(x), 'b');
});

test('로봇끼리 400판: 돈·위치·소유가 항상 바르게', () => {
  for (let seed = 1; seed <= 400; seed++) {
    let k = seed;
    const random = () => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; };
    const n = 2 + (seed % 3);
    const s = E.createRoom('p0', 'p0');
    for (let i = 1; i < n; i++) E.addPlayer(s, 'p' + i, 'p' + i);
    E.startGame(s, 'p0', random, 0);
    for (let step = 0; step < 3000 && s.phase !== 'over'; step++) {
      const who = id(s);
      if (random() < 0.005) { E.leaveGame(s, s.players[Math.floor(random() * n)].id, step); continue; }
      E.roll(s, who, [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)], Math.floor(random() * E.CARDS.length));
      if (s.phase === 'travel') E.travel(s, who, E.botTravelChoice(s), Math.floor(random() * E.CARDS.length));
      while (s.phase === 'sell') { const mine = E.owned(s, s.current); E.sellCity(s, who, mine[Math.floor(random() * mine.length)]); }
      if (s.phase === 'takeover' && E.botWantsTakeover(s)) E.takeover(s, who);
      if (s.phase === 'buy' && E.botWantsBuy(s)) E.buy(s, who, E.botPicks(s, s.players[s.current].cash - E.TILES[s.players[s.current].pos].price));
      if (s.phase === 'build') { const picks = E.botPicks(s, s.players[s.current].cash); if (picks.some(Boolean)) E.build(s, who, picks); }
      for (const p of s.players) { assert(p.cash >= 0, 'cash'); assert(p.pos >= 0 && p.pos < 32); }
      for (const [i, p] of Object.entries(s.properties)) { assert.equal(E.TILES[i].type, 'city'); assert(E.inGame(s.players[p.owner])); }
      if (s.phase !== 'over') E.endTurn(s, who, step);
      if (s.phase !== 'over') assert(E.inGame(s.players[s.current]));
      JSON.parse(JSON.stringify(s));
    }
    assert.equal(s.phase, 'over');
  }
});
