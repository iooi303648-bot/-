// 연습 모드 로봇 — 간단하게 생각해요.
// 1) 낼 수 있는 카드 중 색 바꾸기는 아껴 두고, 같은 색의 기능 카드 → 숫자 큰 카드 순서로 내요
// 2) 색 바꾸기는 내 손에 가장 많은 색으로
// 3) 한 장 남을 때 "한 장!"은 가끔 깜빡해요 (그래야 잡는 재미가 있어요)
(function (root) {
  "use strict";
  const R = typeof module !== "undefined" && module.exports ? require("./rules.js") : root.Rules;

  function bestColor(hand) {
    const count = { r: 0, b: 0, g: 0, p: 0 };
    for (const id of hand) { const c = R.card(id); if (c.color) count[c.color]++; }
    return R.COLORS.slice().sort((a, b) => count[b] - count[a])[0];
  }

  function score(state, id, hand) {
    const c = R.card(id);
    let s = 0;
    if (c.kind === "wild4") s = -40;
    else if (c.kind === "wild") s = -30;
    else if (c.kind === "num") s = c.num;
    else s = 12;
    // 다음 사람 카드가 적으면 공격 카드를 먼저
    if ((c.kind === "plus2" || c.kind === "skip" || c.kind === "wild4") && hand.length > 2) s += 3;
    if (c.color && c.color === state.color) s += 2;
    return s;
  }

  // 로봇의 다음 행동: { kind: "play", card, color, sayLast } | { kind: "draw" } | { kind: "pass" }
  function decide(state, id, rng = Math.random) {
    const me = R.findPlayer(state, id);
    const options = R.playableIds(state, id);
    if (!options.length) return state.drew ? { kind: "pass" } : { kind: "draw" };
    const pick = options.slice().sort((a, b) => score(state, b, me.hand) - score(state, a, me.hand))[0];
    const rest = me.hand.filter((x) => x !== pick);
    return {
      kind: "play",
      card: pick,
      color: R.isWild(pick) ? bestColor(rest.length ? rest : me.hand) : null,
      sayLast: rest.length === 1 && rng() < 0.75,
    };
  }

  const api = { decide, bestColor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Bot = api;
})(typeof self !== "undefined" ? self : this);
