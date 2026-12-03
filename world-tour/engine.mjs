// 주사위 세계여행 — 게임 규칙 (화면과 상관없이 돌아가는 부분)
// 원본(혼자 하기, 3명 고정)의 규칙을 그대로 두고, 2~4명 온라인 방에 맞게 넓혔어요.
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const START_CASH = 300;
export const SALARY = 40;
export const ROUND_OPTIONS = [10, 15, 20];
export const TURN_OPTIONS = [30, 60, 0];

export const GROUPS = ['#e4ac3b', '#e77956', '#82a850', '#49a798', '#589bd1', '#c680b2'];
export const FLAGS = { '대만': 'tw', '홍콩': 'hk', '필리핀': 'ph', '싱가포르': 'sg', '태국': 'th', '이집트': 'eg', '튀르키예': 'tr', '그리스': 'gr', '이탈리아': 'it', '독일': 'de', '스페인': 'es', '포르투갈': 'pt', '프랑스': 'fr', '영국': 'gb', '미국': 'us', '호주': 'au', '브라질': 'br', '아랍에미리트': 'ae', '러시아': 'ru', '중국': 'cn', '일본': 'jp', '대한민국': 'kr' };
const city = (name, en, country, price, group, icon) => ({ type: 'city', name, en, country, price, group, icon, flag: FLAGS[country] });
const chance = () => ({ type: 'chance', name: '행운 카드', en: 'LUCKY CARD', icon: 'key' });
export const TILES = [
  { type: 'start', name: '출발', en: 'BON VOYAGE', icon: 'flag' },
  city('타이베이', 'TAIPEI', '대만', 12, 0, 'tower'), chance(),
  city('홍콩', 'HONG KONG', '홍콩', 16, 0, 'city'), city('마닐라', 'MANILA', '필리핀', 18, 0, 'palm'), city('싱가포르', 'SINGAPORE', '싱가포르', 22, 0, 'city'),
  { type: 'tax', name: '여행자 세금', en: 'TRAVEL TAX', icon: 'coin' }, city('방콕', 'BANGKOK', '태국', 20, 0, 'temple'),
  { type: 'island', name: '무인도', en: 'TAKE A BREAK', icon: 'palm' }, city('카이로', 'CAIRO', '이집트', 24, 1, 'pyramid'), city('이스탄불', 'ISTANBUL', '튀르키예', 26, 1, 'temple'),
  chance(), city('아테네', 'ATHENS', '그리스', 28, 1, 'temple'), city('로마', 'ROME', '이탈리아', 30, 1, 'temple'), city('베를린', 'BERLIN', '독일', 32, 2, 'city'), city('마드리드', 'MADRID', '스페인', 34, 2, 'tower'),
  { type: 'fund', name: '모두의 기금', en: 'GOOD FORTUNE', icon: 'heart' }, city('리스본', 'LISBON', '포르투갈', 34, 2, 'city'), city('파리', 'PARIS', '프랑스', 38, 2, 'tower'),
  chance(), city('런던', 'LONDON', '영국', 40, 3, 'tower'), city('뉴욕', 'NEW YORK', '미국', 44, 3, 'city'), city('시드니', 'SYDNEY', '호주', 42, 3, 'sail'), city('리우', 'RIO', '브라질', 38, 3, 'palm'),
  { type: 'travel', name: '세계여행', en: 'FLY ANYWHERE', icon: 'plane' }, city('두바이', 'DUBAI', '아랍에미리트', 46, 4, 'tower'), city('모스크바', 'MOSCOW', '러시아', 48, 4, 'temple'),
  chance(), city('베이징', 'BEIJING', '중국', 50, 4, 'temple'), city('도쿄', 'TOKYO', '일본', 54, 5, 'tower'), city('부산', 'BUSAN', '대한민국', 56, 5, 'sail'), city('서울', 'SEOUL', '대한민국', 60, 5, 'tower'),
];
export const CARDS = [
  { title: '뜻밖의 보너스', text: '여행 사진 공모전 당선! 상금 30만원을 받습니다.', money: 30 },
  { title: '행운의 배당금', text: '투자한 회사에서 배당금 20만원을 받습니다.', money: 20 },
  { title: '가벼워진 지갑', text: '여행 가방 수리비 20만원을 냅니다.', money: -20 },
  { title: '집으로 가는 길', text: '출발로 이동하고 월급 40만원을 받습니다.', start: true },
  { title: '여행 보험금', text: '여행 보험 만기! 50만원을 받습니다.', money: 50 },
  { title: '잠깐, 쉬어 가기', text: '다음 내 차례를 한 번 쉽니다.', skip: true },
  { title: '도시 정비', text: '도시 정비 기금으로 25만원을 냅니다.', money: -25 },
];
export const LEVEL_NAMES = ['땅', '별장', '빌딩', '호텔'];

export const cost = (t) => Math.ceil(t.price * 0.6);
export const baseRent = (t) => Math.ceil(t.price * 0.22);
export const value = (s, i) => TILES[i].price + s.properties[i].level * cost(TILES[i]);
export const assets = (s, p) => s.players[p].cash + TILES.reduce((a, t, i) => a + (s.properties[i]?.owner === p ? value(s, i) : 0), 0);
export const owned = (s, p) => TILES.map((t, i) => i).filter((i) => s.properties[i]?.owner === p);
const monopoly = (s, i, owner) => TILES.every((x, n) => x.type !== 'city' || x.group !== TILES[i].group || s.properties[n]?.owner === owner);
export const rent = (s, i) => { const p = s.properties[i]; if (!p) return 0; return baseRent(TILES[i]) * [1, 3, 6, 10][p.level] * (monopoly(s, i, p.owner) ? 2 : 1); };
// 한 단계 더 지었을 때의 통행료
export const rentAfterBuild = (s, i) => { const p = s.properties[i]; return baseRent(TILES[i]) * [1, 3, 6, 10][Math.min(3, p.level + 1)] * (monopoly(s, i, p.owner) ? 2 : 1); };
export const inGame = (p) => p && !p.bankrupt && !p.left;
export const indexOf = (s, id) => s.players.findIndex((p) => p.id === id);
export const findPlayer = (s, id) => s.players.find((p) => p.id === id);

// 받침에 맞게 '을/를', '이/가'
function josa(name, withB, withoutB) {
  const code = String(name).slice(-1).charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return `${name}${withB}(${withoutB})`;
  return name + ((code - 0xac00) % 28 ? withB : withoutB);
}
export const eul = (n) => josa(n, '을', '를');
export const iga = (n) => josa(n, '이', '가');

export function log(s, text, kind = 'info') { s.logs.unshift({ text, kind }); s.logs = s.logs.slice(0, 40); s.event = text; }
function money(s, from, to, amount, reason) { if (amount <= 0) return; s.moneySequence = (s.moneySequence || 0) + 1; s.moneyEvents = [{ id: s.moneySequence, from, to, amount, reason }, ...(s.moneyEvents || [])].slice(0, 40); }
function event(s, ev) { s.evN = (s.evN || 0) + 1; s.ev = { n: s.evN, ...ev }; }

function finishByAssets(s) {
  s.phase = 'over';
  const ranked = s.players.map((p, i) => ({ i, a: inGame(p) ? assets(s, i) : -1 })).sort((a, b) => b.a - a.a);
  s.winner = ranked[0].a >= 0 ? ranked[0].i : null;
}
function check(s) {
  const alive = s.players.map((p, i) => (inGame(p) ? i : -1)).filter((i) => i >= 0);
  if (alive.length <= 1) { s.phase = 'over'; s.winner = alive[0] ?? null; }
}

export function charge(s, p, amount, to = null, reason = '지출') {
  const player = s.players[p];
  while (player.cash < amount && owned(s, p).length) {
    const i = owned(s, p).sort((a, b) => value(s, a) - value(s, b))[0];
    const refund = Math.floor(value(s, i) * 0.6);
    player.cash += refund;
    money(s, null, p, refund, `${TILES[i].name} 자동 판매`);
    delete s.properties[i];
    log(s, `${player.name}, ${eul(TILES[i].name)} 자동으로 팔았어요 · +${refund}만원`, 'sale');
  }
  const paid = Math.min(amount, player.cash);
  player.cash -= paid;
  if (to !== null) s.players[to].cash += paid;
  money(s, p, to, paid, reason);
  if (paid < amount) {
    player.bankrupt = true;
    log(s, `${player.name}의 여행이 끝났어요. 파산!`, 'danger');
    check(s);
  }
  return paid;
}

function land(s, cardIndex) {
  const p = s.current, me = s.players[p], i = me.pos, t = TILES[i];
  s.phase = 'end';
  if (t.type === 'city') {
    const property = s.properties[i];
    if (!property) { s.phase = me.cash >= t.price ? 'buy' : 'end'; log(s, `${me.name}, ${t.name}에 도착했어요.`); }
    else if (property.owner === p) { s.phase = property.level < 3 && me.cash >= cost(t) ? 'build' : 'end'; log(s, `${me.name}, 내 도시 ${t.name}에 도착했어요.`); }
    else {
      const paid = charge(s, p, rent(s, i), property.owner, `${t.name} 통행료`);
      if (s.phase !== 'over') s.phase = 'end';
      log(s, `${me.name} → ${s.players[property.owner].name} · ${t.name} 통행료 ${paid}만원`, 'rent');
    }
  } else if (t.type === 'chance') {
    s.card = CARDS[cardIndex % CARDS.length];
    log(s, `행운 카드 · ${s.card.title}`, 'chance');
    if (s.card.money > 0) { me.cash += s.card.money; money(s, null, p, s.card.money, s.card.title); }
    if (s.card.money < 0) charge(s, p, -s.card.money, null, s.card.title);
    if (s.card.start) { me.pos = 0; me.cash += SALARY; money(s, null, p, SALARY, '출발 월급'); }
    if (s.card.skip) me.skip = 1;
  } else if (t.type === 'tax') { s.fund += charge(s, p, 20, null, '여행자 세금'); log(s, `${me.name}, 여행자 세금 20만원을 냈어요.`); }
  else if (t.type === 'fund') { me.cash += s.fund; money(s, null, p, s.fund, '모두의 기금'); log(s, `${me.name}, 모두의 기금 ${s.fund}만원을 받았어요.`, 'bonus'); s.fund = 0; }
  else if (t.type === 'island') { me.skip = 1; log(s, `${me.name}, 무인도에서 한 차례 쉬어 가요.`); }
  else if (t.type === 'travel') { s.phase = 'travel'; log(s, `${me.name}, 가고 싶은 도시를 골라요.`); }
  else log(s, `${me.name}, 출발에 도착했어요.`);
  check(s);
  return s;
}

function requireTurn(s, id) {
  if (s.phase === 'lobby') throw new Error('아직 게임이 시작되지 않았어요.');
  if (s.phase === 'over') throw new Error('게임이 끝났어요.');
  if (s.players[s.current]?.id !== id) throw new Error('내 차례가 아니에요.');
}

// ---------- 차례 행동 (id: 누르는 사람) ----------
export function roll(s, id, dice, cardIndex = 0) {
  requireTurn(s, id);
  if (s.phase !== 'ready') return s;
  s.card = null;
  s.dice = dice;
  const p = s.players[s.current], from = p.pos;
  if (p.skip) {
    p.skip--;
    s.phase = 'end';
    log(s, `${p.name}, 이번 차례는 쉬어 가요.`);
    event(s, { kind: 'rest', by: id, dice });
    return s;
  }
  const next = p.pos + dice[0] + dice[1];
  if (next >= 32) { p.cash += SALARY; money(s, null, s.current, SALARY, '출발 월급'); log(s, `${p.name}, 출발 통과! 월급 ${SALARY}만원을 받았어요.`, 'bonus'); }
  p.pos = next % 32;
  land(s, cardIndex);
  event(s, { kind: 'move', by: id, dice, from, steps: dice[0] + dice[1] });
  return s;
}

export function buy(s, id) {
  requireTurn(s, id);
  const i = s.players[s.current].pos, t = TILES[i], me = s.players[s.current];
  if (s.phase !== 'buy' || s.properties[i] || me.cash < t.price) throw new Error('지금은 살 수 없어요.');
  me.cash -= t.price;
  money(s, s.current, null, t.price, `${t.name} 사기`);
  s.properties[i] = { owner: s.current, level: 0 };
  s.phase = 'end';
  log(s, `${me.name}, ${eul(t.name)} 샀어요 · ${t.price}만원`, 'buy');
  event(s, { kind: 'buy', by: id, tile: i });
  return s;
}

export function canBuild(s, i) {
  const p = s.properties[i];
  return ['ready', 'build', 'buy', 'end'].includes(s.phase) && !!p && p.owner === s.current && p.level < 3 && s.players[s.current].cash >= cost(TILES[i]);
}
export function build(s, id, i) {
  requireTurn(s, id);
  if (!canBuild(s, i)) throw new Error('지금은 지을 수 없어요.');
  const p = s.properties[i], me = s.players[s.current];
  me.cash -= cost(TILES[i]);
  p.level++;
  money(s, s.current, null, cost(TILES[i]), `${TILES[i].name} ${LEVEL_NAMES[p.level]} 짓기`);
  if (s.phase === 'build') s.phase = 'end';
  log(s, `${me.name}, ${TILES[i].name}에 ${eul(LEVEL_NAMES[p.level])} 지었어요`, 'build');
  event(s, { kind: 'build', by: id, tile: i, level: p.level });
  return s;
}

export function travel(s, id, i, cardIndex = 0) {
  requireTurn(s, id);
  if (s.phase !== 'travel' || TILES[i]?.type !== 'city') throw new Error('도시를 골라 주세요.');
  const from = s.players[s.current].pos;
  s.players[s.current].pos = i;
  land(s, cardIndex);
  event(s, { kind: 'fly', by: id, from, tile: i });
  return s;
}

function nextTurn(s, now) {
  let n = s.current;
  for (let guard = 0; guard <= s.players.length; guard++) {
    n = (n + 1) % s.players.length;
    if (n === 0) s.round++;
    if (inGame(s.players[n])) break;
  }
  if (s.round > s.maxRounds) {
    finishByAssets(s);
    log(s, `${s.maxRounds}라운드 끝! ${s.players[s.winner]?.name ?? '모두'}의 승리예요.`);
    return s;
  }
  s.current = n;
  s.phase = 'ready';
  s.card = null;
  s.turnNo = (s.turnNo || 0) + 1;
  s.turnStart = now;
  return s;
}

export function endTurn(s, id, now = Date.now()) {
  requireTurn(s, id);
  if (!['buy', 'build', 'end'].includes(s.phase)) throw new Error('먼저 주사위를 굴려요.');
  return nextTurn(s, now);
}

// 시간이 다 되면: 아직 안 굴렸으면 대신 굴리고(사지 않고), 차례를 넘겨요.
export function timeOut(s, turnNo, now, dice, cardIndex = 0) {
  if (!s || s.phase === 'lobby' || s.phase === 'over' || s.turnNo !== turnNo || !s.settings.turnSec) return undefined;
  if (now < s.turnStart + s.settings.turnSec * 1000) return undefined;
  const id = s.players[s.current].id;
  const name = s.players[s.current].name;
  if (s.phase === 'ready') roll(s, id, dice, cardIndex);
  if (s.phase === 'travel') s.phase = 'end';
  if (s.phase !== 'over') {
    if (['buy', 'build'].includes(s.phase)) s.phase = 'end';
    log(s, `${name}의 시간이 다 돼서 차례를 넘겼어요.`);
    nextTurn(s, now);
  }
  return s;
}

// ---------- 방 ----------
export function createRoom(hostId, hostName, now = Date.now()) {
  return {
    v: 1, phase: 'lobby', hostId,
    players: [{ id: hostId, name: hostName }],
    settings: { rounds: 15, turnSec: 60 },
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
  if (ROUND_OPTIONS.includes(next.rounds)) s.settings.rounds = next.rounds;
  if (TURN_OPTIONS.includes(next.turnSec)) s.settings.turnSec = next.turnSec;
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
  s.players = shuffle(people, rng).map((p) => ({ id: p.id, name: p.name, ...(p.bot ? { bot: true } : {}), cash: START_CASH, pos: 0, skip: 0, bankrupt: false, left: false }));
  Object.assign(s, {
    phase: 'ready', properties: {}, current: 0, round: 1, maxRounds: s.settings.rounds,
    dice: [1, 1], fund: 20, card: null, winner: null, moneyEvents: [], moneySequence: 0,
    logs: [], event: '', turnNo: 1, turnStart: now, game: (s.game || 0) + 1, ev: null, evN: 0,
  });
  log(s, `모두 ${START_CASH}만원을 들고 세계여행을 시작해요.`);
  return s;
}

// 게임에서 빠지기 (나가기·내보내기 공통). 그 사람 도시는 다시 빈 도시가 돼요.
function removeFromGame(s, id, now, text) {
  const i = indexOf(s, id);
  if (i < 0) return s;
  const p = s.players[i];
  if (s.phase === 'lobby') { s.players.splice(i, 1); }
  else {
    if (p.left) return s;
    p.left = true;
    if (s.phase !== 'over') {
      for (const n of owned(s, i)) delete s.properties[n];
      log(s, text, 'danger');
      const wasTurn = s.current === i;
      check(s);
      if (s.phase !== 'over' && wasTurn) nextTurn(s, now);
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
  return removeFromGame(s, id, now, `${iga(p ? p.name : '친구')} 나갔어요. 도시는 다시 빈 도시가 돼요.`);
}

export function kick(s, byId, targetId, now = Date.now()) {
  if (byId !== s.hostId) throw new Error('방장만 내보낼 수 있어요.');
  if (byId === targetId) throw new Error('나를 내보낼 수는 없어요.');
  const p = findPlayer(s, targetId);
  if (!p) return s;
  s.kicked = [...(s.kicked || []), targetId];
  return removeFromGame(s, targetId, now, `방장이 ${eul(p.name)} 내보냈어요. 도시는 다시 빈 도시가 돼요.`);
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

// ---------- 연습 모드 로봇 (원본 컴퓨터 여행자와 같은 판단) ----------
export function botTravelChoice(s) {
  const p = s.current;
  const score = (x) => (!s.properties[x.i] && s.players[p].cash > x.t.price + 35 ? x.t.price : s.properties[x.i]?.owner === p ? 15 : -100);
  return TILES.map((t, i) => ({ t, i })).filter(({ t }) => t.type === 'city').sort((a, b) => score(b) - score(a))[0].i;
}
export const botWantsBuy = (s) => s.players[s.current].cash >= TILES[s.players[s.current].pos].price + 30;
export const botWantsBuild = (s) => s.players[s.current].cash > cost(TILES[s.players[s.current].pos]) + 65;
