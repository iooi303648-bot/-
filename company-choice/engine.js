/* 우리 회사, 오늘의 선택 — 게임 규칙 (화면과 상관없는 계산만 들어 있어요) */
(function (root) {
  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.CCData;
  var VERSION = 2, BUDGET = 10000, LOAN = 3000, LAST_CHOICE_DAY = 19;

  function clamp(n) { return Math.max(0, Math.min(10, n)); }
  function money(n) {
    if (n === 0) return '0원';
    if (n >= 10000) return (n / 10000) + '억 원';
    return n.toLocaleString('ko-KR') + '만 원';
  }
  function add(a, b) { return a.map(function (x, i) { return x + b[i]; }); }

  function fresh(name, demand, rand) {
    rand = rand || Math.random;
    return {
      version: VERSION, name: String(name || '').trim().slice(0, 16) || '우리 치킨',
      day: 1, scores: [5, 5, 5, 5], raw: [0, 0, 0, 0], flags: {}, history: [], pending: null,
      demand: demand || (rand() < 0.5 ? 'high' : 'low'),
      plans: [], owner: 0, loans: 0, reflections: ['', '', ''], finished: false, crises: 0, budgetEffect: null
    };
  }

  function getDay(state) { return D.DAYS.find(function (d) { return d.id === state.day; }); }

  // 가게 상태가 다음 날에 주는 영향 (점수끼리 연결돼 있다는 걸 보여 줘요)
  function passives(scores) {
    var out = [];
    if (scores[2] <= 2) out.push({ text: '믿음을 잃어 손님 감소', delta: [-1, 0, 0, 0] });
    if (scores[1] <= 2) out.push({ text: '지친 직원, 느린 서비스', delta: [0, 0, -1, 0] });
    if (scores[3] <= 2) out.push({ text: '쓰레기 때문에 주민 민원', delta: [0, 0, -1, 0] });
    return out;
  }

  function resolve(state, index, rand) {
    rand = rand || Math.random;
    if (state.pending || state.finished || state.day > LAST_CHOICE_DAY) return state;
    var day = getDay(state), parts, label, headline, text, flags = Object.assign({}, state.flags);
    if (day.kind === 'event') {
      parts = D.eventParts(state, day);
      label = day.title; headline = parts[0].headline; text = parts[0].text;
    } else {
      var ch = day.choices[index];
      if (!ch) return state;
      if (ch.flag) flags[ch.flag[0]] = ch.flag[1];
      parts = [{ headline: ch.headline, text: ch.text, delta: ch.delta }];
      label = ch.label; headline = ch.headline; text = ch.text;
    }
    // 소식(part)을 하나씩 차례로 반영해요. 화면에서도 한 장씩 넘기며 같은 순서로 보여 줘요.
    var before = state.scores.slice(), main = [0, 0, 0, 0], cur = before.slice(), crisis = false, steps = [];
    parts.forEach(function (p) {
      main = add(main, p.delta);
      var nx = add(cur, p.delta);
      if (nx[0] < 0) crisis = true;
      cur = nx.map(clamp);
      steps.push(cur.slice());
    });
    var afterMain = cur;
    var pas = passives(afterMain), pasDelta = [0, 0, 0, 0];
    pas.forEach(function (p) { pasDelta = add(pasDelta, p.delta); });
    var fin = afterMain.map(function (x, i) { return x + pasDelta[i]; });
    if (fin[0] < 0) crisis = true;
    fin = fin.map(clamp);
    var customers = Math.max(3, 10 + fin[2] * 5 + Math.floor(rand() * 7) - (state.demand === 'low' && state.day === 6 ? 15 : 0));
    var record = {
      day: day.id, kind: day.kind || 'choice', topic: day.topic, title: day.title, choice: day.kind === 'event' ? null : index,
      label: label, headline: headline, text: text, parts: parts, passives: pas,
      before: before, steps: steps, after: fin, dayAfter: fin.slice(), customers: customers, crisis: crisis, rescue: null
    };
    return Object.assign({}, state, {
      scores: fin, raw: add(add(state.raw, main), pasDelta), flags: flags,
      history: state.history.concat([record]), pending: record, crises: state.crises + (crisis ? 1 : 0)
    });
  }

  // 자금이 바닥나면 긴급 회의: 두 가지 방법 중 하나를 골라야 다음 날로 갈 수 있어요
  var RESCUE = [
    { id: 'loan', label: '은행에서 돈 빌리기', desc: '자금 +3. 대신 20일째 이윤에서 3,000만 원을 갚아야 해요.', delta: [3, 0, 0, 0] },
    { id: 'cut', label: '보너스를 미루고 허리띠 졸라매기', desc: '자금 +2. 대신 직원들이 실망해요 (근로자 −2).', delta: [2, -2, 0, 0] }
  ];
  function rescue(state, id) {
    var p = state.pending;
    if (!p || !p.crisis || p.rescue) return state;
    var r = RESCUE.find(function (x) { return x.id === id; });
    if (!r) return state;
    var scores = state.scores.map(function (x, i) { return clamp(x + r.delta[i]); });
    var rec = Object.assign({}, p, { rescue: id, after: scores });
    var hist = state.history.slice(0, -1).concat([rec]);
    return Object.assign({}, state, { scores: scores, raw: add(state.raw, r.delta), pending: rec, history: hist, loans: state.loans + (id === 'loan' ? 1 : 0) });
  }

  function canAdvance(state) { return !!state.pending && (!state.pending.crisis || !!state.pending.rescue); }
  function advance(state) {
    if (!canAdvance(state)) return state;
    return Object.assign({}, state, { day: state.day + 1, pending: null });
  }

  // 20일째: 이윤 사용
  function budget(state) { return BUDGET - state.loans * LOAN; }
  function spent(state) {
    return D.PLANS.filter(function (p) { return state.plans.indexOf(p.id) >= 0; })
      .reduce(function (s, p) { return s + p.cost; }, 0) + state.owner;
  }
  function reserve(state) { return budget(state) - spent(state); }
  function togglePlan(state, id) {
    if (!D.PLANS.some(function (p) { return p.id === id; })) return state;
    var has = state.plans.indexOf(id) >= 0;
    var next = Object.assign({}, state, { plans: has ? state.plans.filter(function (x) { return x !== id; }) : state.plans.concat([id]) });
    return reserve(next) >= 0 ? next : state;
  }
  function setOwner(state, amount) {
    var v = Math.round(Number(amount) / 1000) * 1000;
    if (!isFinite(v) || v < 0) return state;
    var next = Object.assign({}, state, { owner: v });
    return reserve(next) >= 0 ? next : state;
  }
  function budgetEffect(state) {
    var e = [0, 0, 0, 0], lines = [];
    D.PLANS.forEach(function (p) {
      if (state.plans.indexOf(p.id) >= 0) { e = add(e, p.effect); lines.push({ label: p.icon + ' ' + p.label, delta: p.effect }); }
    });
    var keep = Math.min(2, Math.floor(reserve(state) / 3000));
    if (keep) { e[0] += keep; lines.push({ label: '💰 남겨 둔 돈 (위기 대비)', delta: [keep, 0, 0, 0] }); }
    if (state.owner >= 2000) {
      var o = Math.min(2, Math.floor(state.owner / 2000));
      e[0] += o; lines.push({ label: '👥 소유자 배분 (다시 투자할 힘)', delta: [o, 0, 0, 0] });
    }
    return { total: e, lines: lines };
  }
  function finishBudget(state) {
    if (state.day !== 20 || reserve(state) < 0) return state;
    var be = budgetEffect(state);
    var before = state.scores.slice();
    var scores = state.scores.map(function (x, i) { return clamp(x + be.total[i]); });
    return Object.assign({}, state, { day: 21, finished: true, scores: scores, raw: add(state.raw, be.total), budgetEffect: { lines: be.lines, before: before, after: scores } });
  }

  function budgetStyle(state) {
    var b = budget(state), inv = spent(state) - state.owner;
    var keep = reserve(state);
    if (state.plans.length >= 3) return '골고루 나누는 이사회';
    if (state.owner >= b * 0.4) return '소유자에게 보답한 이사회';
    if (keep >= b * 0.5) return '미래를 대비한 이사회';
    if (state.plans.indexOf('research') >= 0) return '다시 투자하는 이사회';
    if (inv > 0) return '책임에 투자한 이사회';
    return '신중한 이사회';
  }

  var TITLES = [
    { title: '알뜰한 살림꾼 사장님', why: '자금을 가장 잘 지켰어요' },
    { title: '사람을 아끼는 사장님', why: '직원들이 가장 행복했어요' },
    { title: '믿음을 쌓은 사장님', why: '손님들이 가장 믿는 가게예요' },
    { title: '지구를 생각하는 사장님', why: '환경을 가장 잘 지켰어요' }
  ];
  function award(state) {
    var s = state.scores, total = s[0] + s[1] + s[2] + s[3];
    var stars = total >= 30 ? 3 : total >= 22 ? 2 : 1;
    var min = Math.min.apply(null, s);
    var main;
    if (min >= 6) main = { title: '균형 잡힌 명사장님', why: '네 가지를 모두 6점 이상 지켰어요' };
    else if (min <= 1) main = { title: '위기를 견딘 사장님', why: '아슬아슬했지만 끝까지 가게를 지켰어요' };
    else {
      var best = 0;
      for (var i = 1; i < 4; i++) {
        if (s[i] > s[best] || (s[i] === s[best] && state.raw[i] > state.raw[best])) best = i;
      }
      main = TITLES[best];
    }
    return { title: main.title, why: main.why, stars: stars, total: total, board: budgetStyle(state) };
  }

  // 마지막 날 보여 줄 "돌아온 선택" 연결 목록
  function links(state) {
    var out = [];
    state.history.forEach(function (r) {
      if (r.kind !== 'event') return;
      r.parts.forEach(function (p) {
        if (!p.link) return;
        var cause = state.history.find(function (h) { return h.day === p.link; });
        if (cause) out.push({ causeDay: cause.day, cause: cause.label, effectDay: r.day, effect: p.headline, delta: p.delta, bad: !!p.bad });
      });
    });
    return out;
  }

  function restore(raw) {
    try {
      var s = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!s || s.version !== VERSION || typeof s.name !== 'string') return null;
      if (!Number.isInteger(s.day) || s.day < 1 || s.day > 21) return null;
      if (!Array.isArray(s.scores) || s.scores.length !== 4 || !s.scores.every(function (n) { return Number.isFinite(n) && n >= 0 && n <= 10; })) return null;
      if (!Array.isArray(s.history) || !Array.isArray(s.plans) || !Array.isArray(s.reflections) || s.reflections.length !== 3) return null;
      if (!s.plans.every(function (id) { return D.PLANS.some(function (p) { return p.id === id; }); })) return null;
      if (!Number.isInteger(s.owner) || s.owner < 0 || !Number.isInteger(s.loans) || s.loans < 0) return null;
      if (s.history.length !== Math.min(s.day - 1 + (s.pending ? 1 : 0), 19)) return null;
      if (reserve(s) < 0 && s.day === 20) return null;
      return s;
    } catch (e) { return null; }
  }

  var api = {
    VERSION: VERSION, BUDGET: BUDGET, LOAN: LOAN, RESCUE: RESCUE, clamp: clamp, money: money, fresh: fresh, getDay: getDay,
    resolve: resolve, rescue: rescue, canAdvance: canAdvance, advance: advance, budget: budget, spent: spent, reserve: reserve,
    togglePlan: togglePlan, setOwner: setOwner, budgetEffect: budgetEffect, finishBudget: finishBudget, award: award, links: links, restore: restore
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CCEngine = api;
})(this);
