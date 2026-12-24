// 주사위 세계여행 — 게임 규칙 (화면과 상관없이 돌아가는 부분)
// 2~4명 온라인 방. 출발을 한 바퀴 돌아야 건물을 지을 수 있고, 도착한 내 도시에 건물을 골라 지어요.
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const START_CASH = 300;
export const SALARY = 40;
export const SELL_RATE = 1; // 은행에 팔면 산 값(땅+건물) 그대로 돌려받아요
export const TAKEOVER_RATE = 1.5; // 다른 사람 도시 살 때: 도시 값(땅+건물)의 1.5배를 주인에게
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
export const ISLAND = 8, FUND = 16, TRAVEL = 24, SEOUL = 31;

// 행운 카드 22가지
export const CARDS = [
  { title: '뜻밖의 보너스', text: '여행 사진 공모전에 뽑혔어요! 상금 30만원을 받아요.', money: 30 },
  { title: '행운의 배당금', text: '투자한 회사에서 배당금 20만원을 받아요.', money: 20 },
  { title: '여행 장학금', text: '여행 장학생으로 뽑혔어요! 40만원을 받아요.', money: 40 },
  { title: '복권 당첨', text: '길에서 산 복권이 당첨됐어요! 60만원을 받아요.', money: 60 },
  { title: '여행 보험금', text: '여행 보험이 끝나서 50만원을 돌려받아요.', money: 50 },
  { title: '가방 수리비', text: '여행 가방 바퀴가 부서졌어요. 수리비 20만원을 내요.', money: -20 },
  { title: '과속 벌금', text: '렌터카를 너무 빨리 몰았어요. 벌금 15만원을 내요.', money: -15 },
  { title: '병원비', text: '여행 중에 감기에 걸렸어요. 병원비 30만원을 내요.', money: -30 },
  { title: '건물 수리', text: '내 건물을 고쳐요. 건물 하나에 10만원씩 내요.', repair: 10 },
  { title: '생일 축하', text: '오늘은 내 생일! 모두에게 10만원씩 선물을 받아요.', birthday: 10 },
  { title: '한턱 쏘기', text: '맛있는 저녁을 샀어요. 모두에게 10만원씩 줘요.', treat: 10 },
  { title: '착한 기부', text: '20만원을 모두의 기금에 기부해요.', donate: 20 },
  { title: '집으로 가는 길', text: '출발로 가서 월급 40만원을 받아요.', goto: 0 },
  { title: '무인도 표류', text: '배가 고장 났어요. 무인도로 바로 가요. (월급 없음)', goto: ISLAND, noSalary: true },
  { title: '비행기 표', text: '세계여행 칸으로 가요. 가고 싶은 곳으로 날아가요!', goto: TRAVEL },
  { title: '모두의 기금으로', text: '모두의 기금 칸으로 가서 모인 돈을 받아요.', goto: FUND },
  { title: '서울 구경', text: '서울로 가요. 주인이 있으면 통행료를 내요.', goto: SEOUL },
  { title: '고속 열차', text: '앞으로 3칸 가요.', step: 3 },
  { title: '길을 잃었어요', text: '뒤로 2칸 가요.', step: -2 },
  { title: '무인도 탈출권', text: '갖고 있다가 무인도에 가면 쉬지 않고 바로 나와요.', keep: 'escape' },
  { title: '통행료 할인권', text: '갖고 있다가 다음 통행료를 반만 내요.', keep: 'coupon' },
  { title: '잠깐, 쉬어 가기', text: '다음 내 차례를 한 번 쉬어요.', skip: true },
];

// 건물: 별장·빌딩·호텔을 골라서 지어요 (한 도시에 하나씩)
export const BUILDINGS = [
  { name: '별장', rate: 0.5, add: 2 },
  { name: '빌딩', rate: 0.75, add: 3 },
  { name: '호텔', rate: 1, add: 4 },
];
export const buildCost = (t, k) => Math.ceil(t.price * BUILDINGS[k].rate);
export const baseRent = (t) => Math.ceil(t.price * 0.22);
const builtOf = (p) => p?.b || [0, 0, 0];
export const builtCount = (p) => builtOf(p).filter(Boolean).length;
export const value = (s, i) => TILES[i].price + builtOf(s.properties[i]).reduce((a, x, k) => a + (x ? buildCost(TILES[i], k) : 0), 0);
export const sellPrice = (s, i) => Math.floor(value(s, i) * SELL_RATE);
export const assets = (s, p) => s.players[p].cash + TILES.reduce((a, t, i) => a + (s.properties[i]?.owner === p ? value(s, i) : 0), 0);
export const owned = (s, p) => TILES.map((t, i) => i).filter((i) => s.properties[i]?.owner === p);
const monopoly = (s, i, owner) => TILES.every((x, n) => x.type !== 'city' || x.group !== TILES[i].group || s.properties[n]?.owner === owner);
// b: 지어진 건물 [별장, 빌딩, 호텔]
export const rentWith = (s, i, b, owner) => baseRent(TILES[i]) * (1 + b.reduce((a, x, k) => a + (x ? BUILDINGS[k].add : 0), 0)) * (monopoly(s, i, owner) ? 2 : 1);
export const rent = (s, i) => { const p = s.properties[i]; return p ? rentWith(s, i, builtOf(p), p.owner) : 0; };
export const inGame = (p) => p && !p.bankrupt && !p.left;
export const indexOf = (s, id) => s.players.findIndex((p) => p.id === id);
export const findPlayer = (s, id) => s.players.find((p) => p.id === id);
export const takeoverPrice = (s, i) => Math.ceil(value(s, i) * TAKEOVER_RATE);
export const canBuildYet = (s, p) => (s.players[p]?.laps || 0) >= 1;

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
  s.debt = null;
  const ranked = s.players.map((p, i) => ({ i, a: inGame(p) ? assets(s, i) : -1 })).sort((a, b) => b.a - a.a);
  s.winner = ranked[0].a >= 0 ? ranked[0].i : null;
}
function check(s) {
  const alive = s.players.map((p, i) => (inGame(p) ? i : -1)).filter((i) => i >= 0);
  if (alive.length <= 1) { s.phase = 'over'; s.debt = null; s.winner = alive[0] ?? null; }
}

// 돈 받는 곳: null 은행, 'fund' 모두의 기금, 숫자 한 사람, 배열 여러 사람(똑같이 나눠요)
function payTo(s, from, to, amount, reason) {
  if (amount <= 0) return;
  if (to === 'fund') { s.fund += amount; money(s, from, null, amount, reason); }
  else if (Array.isArray(to)) {
    const each = Math.floor(amount / to.length);
    to.forEach((t) => { s.players[t].cash += each; money(s, from, t, each, reason); });
  } else {
    if (to !== null && s.players[to]) s.players[to].cash += amount;
    money(s, from, to, amount, reason);
  }
}

function sellCityRaw(s, p, i, auto) {
  const refund = sellPrice(s, i);
  s.players[p].cash += refund;
  money(s, null, p, refund, `${TILES[i].name} 팔기`);
  delete s.properties[i];
  log(s, `${s.players[p].name}, ${eul(TILES[i].name)} ${auto ? '저절로 ' : ''}팔았어요 · +${refund}만원`, 'sale');
}

// 돈 내기. 모자라면: 지금 차례인 사람(로봇 아님)은 팔 도시를 직접 골라요. 그 밖에는 싼 도시부터 저절로 팔아요.
export function charge(s, p, amount, to = null, reason = '지출') {
  const player = s.players[p];
  if (player.cash >= amount) { player.cash -= amount; payTo(s, p, to, amount, reason); return amount; }
  const canCover = player.cash + owned(s, p).reduce((a, i) => a + sellPrice(s, i), 0) >= amount;
  if (canCover && p === s.current && !player.bot && s.phase !== 'over') {
    s.debt = { amount, to, reason };
    s.phase = 'sell';
    log(s, `${player.name}, 돈이 모자라요! ${reason} ${amount}만원을 내려면 팔 도시를 골라요.`, 'danger');
    return 0;
  }
  while (player.cash < amount && owned(s, p).length) {
    sellCityRaw(s, p, owned(s, p).sort((a, b) => value(s, a) - value(s, b))[0], true);
  }
  const paid = Math.min(amount, player.cash);
  player.cash -= paid;
  payTo(s, p, to, paid, reason);
  if (paid < amount) {
    player.bankrupt = true;
    log(s, `${player.name}의 여행이 끝났어요. 파산!`, 'danger');
    check(s);
  }
  return paid;
}

function settleDebt(s) {
  const p = s.current, d = s.debt;
  s.players[p].cash -= d.amount;
  payTo(s, p, d.to, d.amount, d.reason);
  log(s, `${s.players[p].name}, ${d.reason} ${d.amount}만원을 냈어요.`, 'rent');
  s.debt = null;
  s.phase = 'end';
}

// 출발을 지나가거나 도착하면 월급 + 한 바퀴
function passStart(s, p) {
  const me = s.players[p];
  me.cash += SALARY;
  me.laps = (me.laps || 0) + 1;
  money(s, null, p, SALARY, '출발 월급');
  log(s, `${me.name}, 출발을 지나서 월급 ${SALARY}만원을 받았어요.${me.laps === 1 ? ' 이제 건물을 지을 수 있어요!' : ''}`, 'bonus');
}
// 앞으로 가서 target에 도착 (출발을 넘으면 월급)
function moveForwardTo(s, p, target, salary = true) {
  const me = s.players[p];
  if (salary && (target < me.pos || target === 0) && me.pos !== target) passStart(s, p);
  me.pos = target;
}

// 지금 칸에서 무엇을 할 수 있는지
function afterArrive(s, p, i) {
  const me = s.players[p], t = TILES[i], prop = s.properties[i];
  if (!prop) return me.cash >= t.price ? 'buy' : 'end';
  if (prop.owner === p && canBuildYet(s, p) && builtOf(prop).some((x, k) => !x && me.cash >= buildCost(t, k))) return 'build';
  return 'end';
}

function drawCard(s, p, cardIndex, depth) {
  const me = s.players[p], card = CARDS[((cardIndex % CARDS.length) + CARDS.length) % CARDS.length];
  s.card = card;
  log(s, `행운 카드 · ${card.title}`, 'chance');
  const others = s.players.map((x, k) => k).filter((k) => k !== p && inGame(s.players[k]));
  if (card.money > 0) { me.cash += card.money; money(s, null, p, card.money, card.title); }
  else if (card.money < 0) charge(s, p, -card.money, null, card.title);
  else if (card.repair) { const n = owned(s, p).reduce((a, i) => a + builtCount(s.properties[i]), 0); if (n) charge(s, p, n * card.repair, null, `${card.title} (건물 ${n}개)`); else log(s, `${me.name}, 건물이 없어서 낼 돈이 없어요.`); }
  else if (card.birthday) others.forEach((k) => charge(s, k, card.birthday, p, card.title));
  else if (card.treat) { if (others.length) charge(s, p, card.treat * others.length, others, card.title); }
  else if (card.donate) charge(s, p, card.donate, 'fund', card.title);
  else if (card.keep) { me[card.keep] = true; }
  else if (card.skip) me.skip = 1;
  else if (card.goto !== undefined) { moveForwardTo(s, p, card.goto, !card.noSalary); return land(s, cardIndex + 1, depth + 1); }
  else if (card.step) {
    if (card.step > 0) moveForwardTo(s, p, (me.pos + card.step) % 32);
    else me.pos = (me.pos + card.step + 32) % 32;
    return land(s, cardIndex + 1, depth + 1);
  }
  if (s.phase !== 'sell' && s.phase !== 'over') s.phase = 'end';
  return s;
}

function land(s, cardIndex, depth = 0) {
  const p = s.current, me = s.players[p], i = me.pos, t = TILES[i];
  s.phase = 'end';
  if (t.type === 'city') {
    const property = s.properties[i];
    if (!property || property.owner === p) {
      log(s, property ? `${me.name}, 내 도시 ${t.name}에 도착했어요.` : `${me.name}, ${t.name}에 도착했어요.`);
      s.phase = afterArrive(s, p, i);
    } else {
      let fee = rent(s, i);
      const owner = s.players[property.owner];
      if (me.coupon) { fee = Math.ceil(fee / 2); me.coupon = false; log(s, `${me.name}, 통행료 할인권을 써서 반만 내요.`, 'chance'); }
      const paid = charge(s, p, fee, property.owner, `${t.name} 통행료`);
      if (s.phase !== 'sell') log(s, `${me.name} → ${owner.name} · ${t.name} 통행료 ${paid}만원`, 'rent');
      if (s.phase === 'end' && canTakeover(s, i)) s.phase = 'takeover';
    }
  } else if (t.type === 'chance') {
    if (depth < 2) return drawCard(s, p, cardIndex, depth);
  } else if (t.type === 'tax') { const paid = charge(s, p, 20, 'fund', '여행자 세금'); if (s.phase !== 'sell') log(s, `${me.name}, 여행자 세금 ${paid}만원을 냈어요.`); }
  else if (t.type === 'fund') { const got = s.fund; me.cash += got; money(s, null, p, got, '모두의 기금'); log(s, `${me.name}, 모두의 기금 ${got}만원을 받았어요.`, 'bonus'); s.fund = 0; }
  else if (t.type === 'island') {
    if (me.escape) { me.escape = false; log(s, `${me.name}, 무인도 탈출권을 써서 쉬지 않아요!`, 'chance'); }
    else { me.skip = 1; log(s, `${me.name}, 무인도에서 한 차례 쉬어 가요.`); }
  }
  else if (t.type === 'travel') { s.phase = 'travel'; log(s, `${me.name}, 가고 싶은 곳을 골라요.`); }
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
  const double = dice[0] === dice[1];
  s.again = false;
  if (p.skip && double && p.pos === ISLAND) {
    p.skip = 0;
    log(s, `${p.name}, 더블! 무인도에서 바로 나왔어요.`, 'bonus');
  } else if (p.skip) {
    p.skip--;
    s.phase = 'end';
    log(s, `${p.name}, 이번 차례는 쉬어 가요.`);
    event(s, { kind: 'rest', by: id, dice });
    return s;
  }
  const escaped = from === ISLAND && double && s.logs[0]?.text.includes('무인도에서 바로');
  s.doubles = double && !escaped ? (s.doubles || 0) + 1 : 0;
  if (s.doubles >= 3) {
    // 더블 세 번: 무인도로
    s.doubles = 0;
    p.pos = ISLAND;
    p.skip = 1;
    s.phase = 'end';
    log(s, `${p.name}, 더블이 세 번! 무인도로 가요.`, 'danger');
    event(s, { kind: 'fly', by: id, dice, from, tile: ISLAND, triple: true });
    return s;
  }
  const next = p.pos + dice[0] + dice[1];
  if (next >= 32) passStart(s, s.current);
  p.pos = next % 32;
  land(s, cardIndex);
  // 더블이면 한 번 더 (무인도·쉬어 가기에 걸리면 끝)
  s.again = s.doubles > 0 && s.phase !== 'over' && inGame(p) && !p.skip;
  if (s.again) log(s, `${p.name}, 더블! 할 일을 마치면 한 번 더 굴려요.`, 'bonus');
  event(s, { kind: 'move', by: id, dice, from, steps: dice[0] + dice[1], double: s.again });
  return s;
}

// 고를 수 있는 건물 (지금 도착한 곳 기준)
export function buildChoices(s) {
  const p = s.current, i = s.players[p].pos, t = TILES[i], prop = s.properties[i];
  if (t.type !== 'city' || (prop && prop.owner !== p)) return [];
  return BUILDINGS.map((b, k) => ({ k, name: b.name, cost: buildCost(t, k), built: !!builtOf(prop)[k], allowed: canBuildYet(s, p) }));
}
function cleanPicks(picks) { return [0, 1, 2].map((k) => !!(picks && picks[k])); }

// 땅 사기 (한 바퀴를 돌았으면 건물도 함께 골라 지을 수 있어요)
export function buy(s, id, picks = []) {
  requireTurn(s, id);
  const p = s.current, i = s.players[p].pos, t = TILES[i], me = s.players[p];
  const want = cleanPicks(picks);
  if (s.phase !== 'buy' || s.properties[i]) throw new Error('지금은 살 수 없어요.');
  if (want.some(Boolean) && !canBuildYet(s, p)) throw new Error('출발을 한 바퀴 돌아야 건물을 지을 수 있어요.');
  const total = t.price + want.reduce((a, x, k) => a + (x ? buildCost(t, k) : 0), 0);
  if (me.cash < total) throw new Error('돈이 모자라요.');
  me.cash -= t.price;
  money(s, p, null, t.price, `${t.name} 땅 사기`);
  s.properties[i] = { owner: p, b: [0, 0, 0] };
  want.forEach((x, k) => { if (x) { me.cash -= buildCost(t, k); s.properties[i].b[k] = 1; money(s, p, null, buildCost(t, k), `${t.name} ${BUILDINGS[k].name} 짓기`); } });
  const names = want.map((x, k) => (x ? BUILDINGS[k].name : null)).filter(Boolean);
  s.phase = 'end';
  log(s, `${me.name}, ${eul(t.name)} 샀어요${names.length ? ` + ${names.join('·')}` : ''} · ${total}만원`, 'buy');
  event(s, { kind: 'buy', by: id, tile: i, built: names });
  return s;
}

// 도착한 내 도시에 건물 골라 짓기
export function build(s, id, picks = []) {
  requireTurn(s, id);
  const p = s.current, i = s.players[p].pos, t = TILES[i], me = s.players[p], prop = s.properties[i];
  if (s.phase !== 'build' || !prop || prop.owner !== p) throw new Error('지금은 지을 수 없어요.');
  if (!canBuildYet(s, p)) throw new Error('출발을 한 바퀴 돌아야 건물을 지을 수 있어요.');
  const want = cleanPicks(picks).map((x, k) => x && !prop.b[k]);
  if (!want.some(Boolean)) throw new Error('지을 건물을 골라 주세요.');
  const total = want.reduce((a, x, k) => a + (x ? buildCost(t, k) : 0), 0);
  if (me.cash < total) throw new Error('돈이 모자라요.');
  want.forEach((x, k) => { if (x) { me.cash -= buildCost(t, k); prop.b[k] = 1; money(s, p, null, buildCost(t, k), `${t.name} ${BUILDINGS[k].name} 짓기`); } });
  const names = want.map((x, k) => (x ? BUILDINGS[k].name : null)).filter(Boolean);
  s.phase = 'end';
  log(s, `${me.name}, ${t.name}에 ${eul(names.join('·'))} 지었어요 · ${total}만원`, 'build');
  event(s, { kind: 'build', by: id, tile: i, built: names });
  return s;
}

// 다른 사람 도시 사기 (통행료를 낸 뒤, 방장이 켰을 때). 건물 세 개가 다 있는 도시는 살 수 없어요.
export function canTakeover(s, i) {
  const p = s.current, prop = s.properties[i];
  if (s.settings?.takeover === false || !prop || prop.owner === p || !inGame(s.players[p])) return false;
  if (builtCount(prop) === 3) return false;
  return s.players[p].cash >= takeoverPrice(s, i);
}
export function takeover(s, id) {
  requireTurn(s, id);
  const p = s.current, i = s.players[p].pos, t = TILES[i], prop = s.properties[i];
  if (s.phase !== 'takeover' || !canTakeover(s, i)) throw new Error('지금은 이 도시를 살 수 없어요.');
  const price = takeoverPrice(s, i), from = prop.owner;
  s.players[p].cash -= price;
  payTo(s, p, from, price, `${t.name} 사들이기`);
  prop.owner = p;
  log(s, `${s.players[p].name}, ${s.players[from].name}의 ${eul(t.name)} 사들였어요 · ${price}만원`, 'buy');
  event(s, { kind: 'takeover', by: id, tile: i, from: s.players[from].id });
  s.phase = afterArrive(s, p, i);
  return s;
}

// 돈이 모자랄 때 팔 도시 고르기
export function sellCity(s, id, i) {
  requireTurn(s, id);
  if (s.phase !== 'sell' || !s.debt) throw new Error('지금은 팔 수 없어요.');
  if (s.properties[i]?.owner !== s.current) throw new Error('내 도시만 팔 수 있어요.');
  sellCityRaw(s, s.current, i, false);
  if (s.players[s.current].cash >= s.debt.amount) settleDebt(s);
  return s;
}
function autoSettle(s) {
  const p = s.current;
  while (s.players[p].cash < s.debt.amount && owned(s, p).length) sellCityRaw(s, p, owned(s, p).sort((a, b) => value(s, a) - value(s, b))[0], true);
  if (s.players[p].cash >= s.debt.amount) settleDebt(s);
  else { const d = s.debt; s.debt = null; s.phase = 'end'; charge(s, p, d.amount, d.to, d.reason); }
}

// 세계여행: 세계여행 칸을 뺀 아무 칸으로 날아가요. 출발을 넘어가면 월급!
export function travel(s, id, i, cardIndex = 0) {
  requireTurn(s, id);
  if (s.phase !== 'travel' || !TILES[i] || i === TRAVEL) throw new Error('갈 곳을 골라 주세요.');
  const from = s.players[s.current].pos;
  moveForwardTo(s, s.current, i);
  land(s, cardIndex);
  event(s, { kind: 'fly', by: id, from, tile: i });
  return s;
}

function nextTurn(s, now) {
  s.debt = null;
  s.again = false;
  s.doubles = 0;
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
  if (s.phase === 'sell') throw new Error('먼저 팔 도시를 골라 돈을 내요.');
  if (!['buy', 'build', 'takeover', 'end'].includes(s.phase)) throw new Error('먼저 주사위를 굴려요.');
  const me = s.players[s.current];
  if (s.again && inGame(me) && !me.skip) {
    // 더블: 같은 사람이 한 번 더
    s.again = false;
    s.debt = null;
    s.phase = 'ready';
    s.card = null;
    s.turnNo = (s.turnNo || 0) + 1;
    s.turnStart = now;
    log(s, `${me.name}, 더블이라 한 번 더 굴려요!`, 'bonus');
    return s;
  }
  return nextTurn(s, now);
}

// 시간이 다 되면: 아직 안 굴렸으면 대신 굴리고(사지 않고), 모자란 돈은 싼 도시부터 팔고, 차례를 넘겨요.
export function timeOut(s, turnNo, now, dice, cardIndex = 0) {
  if (!s || s.phase === 'lobby' || s.phase === 'over' || s.turnNo !== turnNo || !s.settings.turnSec) return undefined;
  if (now < s.turnStart + s.settings.turnSec * 1000) return undefined;
  const id = s.players[s.current].id;
  const name = s.players[s.current].name;
  if (s.phase === 'ready') roll(s, id, dice, cardIndex);
  if (s.phase === 'travel') s.phase = 'end';
  if (s.phase === 'sell') autoSettle(s);
  if (s.phase !== 'over') {
    if (['buy', 'build', 'takeover'].includes(s.phase)) s.phase = 'end';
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
    settings: { rounds: 15, turnSec: 60, takeover: true },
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
  if (typeof next.takeover === 'boolean') s.settings.takeover = next.takeover;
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
  s.players = shuffle(people, rng).map((p) => ({ id: p.id, name: p.name, ...(p.bot ? { bot: true } : {}), cash: START_CASH, pos: 0, skip: 0, laps: 0, escape: false, coupon: false, bankrupt: false, left: false }));
  Object.assign(s, {
    phase: 'ready', properties: {}, current: 0, round: 1, maxRounds: s.settings.rounds,
    dice: [1, 1], fund: 20, card: null, winner: null, moneyEvents: [], moneySequence: 0,
    logs: [], event: '', debt: null, turnNo: 1, turnStart: now, game: (s.game || 0) + 1, ev: null, evN: 0,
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

// ---------- 연습 모드 로봇 ----------
export function botTravelChoice(s) {
  const p = s.current, me = s.players[p];
  const score = (i) => {
    const t = TILES[i], prop = s.properties[i];
    if (t.type !== 'city') return i === 0 ? 10 : -50;
    if (!prop) return me.cash > t.price + 35 ? t.price : -20;
    if (prop.owner === p) return canBuildYet(s, p) ? 30 : 5;
    return -100;
  };
  return TILES.map((t, i) => i).filter((i) => i !== TRAVEL).sort((a, b) => score(b) - score(a))[0];
}
// 로봇이 고를 건물: 별장부터, 넉넉할 때만
export function botPicks(s, budget) {
  const choices = buildChoices(s);
  const picks = [false, false, false];
  let cash = budget;
  for (const c of choices) if (c.allowed && !c.built && cash > c.cost + 65) { picks[c.k] = true; cash -= c.cost; }
  return picks;
}
// 로봇: 돈이 넉넉하면 사들여요
export const botWantsTakeover = (s) => s.players[s.current].cash >= takeoverPrice(s, s.players[s.current].pos) + 80;
export const botWantsBuy = (s) => s.players[s.current].cash >= TILES[s.players[s.current].pos].price + 30;
