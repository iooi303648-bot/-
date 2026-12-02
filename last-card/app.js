// 마지막 한 장 — 화면과 버튼을 연결하는 코드
(function () {
  "use strict";
  const VERSION = "20261202-0459";
  const R = self.Rules;
  const Bot = self.Bot;
  const { cleanText } = self.ChatFilter;
  const $ = (id) => document.getElementById(id);
  const sound = self.createSound();

  // ---------- 저장소 (탭을 닫았다 열어도 같은 자리로) ----------
  function load(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch { /* 저장 못 해도 게임은 진행 */ }
  }
  let myId = load("lc-id");
  if (!myId) {
    myId = "u" + Math.random().toString(36).slice(2, 10);
    save("lc-id", myId);
  }

  let online = null;   // Firebase 연결 (없으면 null)
  let net = null;      // 지금 쓰는 연결 (online 또는 연습)
  let roomCode = null;
  let unsubscribe = null;
  let state = null;
  let practice = false;
  let prevSummary = null;
  let armedLast = false;              // 내 차례에 미리 누른 "한 장!"
  let fresh = { ids: new Set(), until: 0 }; // 방금 받은 내 카드 (내 화면에만)
  let lastHand = null;
  let landing = { n: -1, from: "", at: 0 };  // 방금 낸 카드가 날아오는 방향
  let busy = false;

  // ---------- 작은 도우미 ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  let toastTimer = null;
  function toast(message, ms = 2800) {
    const t = $("toast");
    t.textContent = message;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), ms);
  }
  function myName() { return $("name").value.trim(); }
  const now = () => (net ? net.now() : Date.now());
  const nameOf = (id) => { const p = state && R.findPlayer(state, id); return p ? p.name : "친구"; };
  // 받침 있는 이름 뒤에는 '이', 없으면 '가' (영어·숫자는 '이(가)')
  function josa(name, withB, withoutB) {
    const ch = String(name).slice(-1);
    const code = ch.charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return `${name}${withB}(${withoutB})`;
    return name + ((code - 0xac00) % 28 ? withB : withoutB);
  }
  const iga = (n) => josa(n, "이", "가");
  const eul = (n) => josa(n, "을", "를");

  let activeScreen = "home";
  function show(id) {
    for (const s of ["home", "lobby", "game"]) $(s).classList.toggle("hidden", s !== id);
    $("home-btn").classList.toggle("hidden", id === "home");
    $("chat-toggle").classList.toggle("hidden", id === "home" || practice);
    if (id === "home") { setChatOpen(false); $("order").classList.add("hidden"); }
    if (id !== "game") $("picker").classList.add("hidden");
    document.body.dataset.screen = id;
    activeScreen = id;
  }

  async function act(change) {
    try {
      await net.update(roomCode, (s) => {
        if (!s) throw new Error("방이 사라졌어요.");
        return change(s);
      });
      return true;
    } catch (e) {
      toast(e.message || "문제가 생겼어요. 다시 해 주세요.");
      sound.play("bad");
      return false;
    }
  }

  // ---------- 게임 화면 크기: 1366×650 판을 창에 맞춰 통째로 확대·축소 ----------
  function fitStage() {
    const s = Math.min(window.innerWidth / 1366, window.innerHeight / 650);
    document.documentElement.style.setProperty("--s", String(Math.max(0.3, s)));
  }

  // ---------- 카드 그리기 ----------
  const SHAPES = { r: "●", b: "▲", g: "■", p: "◆" };
  const ICONS = {
    skip: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="5"/><path d="M11 29L29 11" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
    rev: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9 16h17l-5-5M31 24H14l5 5" fill="none" stroke="currentColor" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flower: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="10.5" r="8" fill="var(--c-r)"/><circle cx="29.5" cy="20" r="8" fill="var(--c-b)"/><circle cx="20" cy="29.5" r="8" fill="var(--c-g)"/><circle cx="10.5" cy="20" r="8" fill="var(--c-p)"/><circle cx="20" cy="20" r="5.2" fill="#fff"/></svg>',
  };

  function cardNode(id, extra = "") {
    const c = R.card(id);
    const node = el("div", `card ${c.color || "w"} k-${c.kind} ${extra}`.trim());
    node.dataset.id = id;
    node.setAttribute("aria-label", R.cardLabel(id));
    let big, corner;
    if (c.kind === "num") { big = String(c.num); corner = big; }
    else if (c.kind === "plus2") { big = "+2"; corner = "+2"; }
    else if (c.kind === "wild4") { big = "+4"; corner = "+4"; }
    else { big = ""; corner = ""; }
    const face = el("span", "face");
    const top = el("span", "corner tl", corner);
    const bottom = el("span", "corner br", corner);
    const mid = el("span", "mid");
    if (c.kind === "skip" || c.kind === "rev") { mid.innerHTML = ICONS[c.kind]; top.innerHTML = bottom.innerHTML = ICONS[c.kind]; }
    else if (c.kind === "wild" || c.kind === "wild4") {
      mid.innerHTML = ICONS.flower;
      if (c.kind === "wild4") mid.append(el("b", "plus", "+4"));
      if (c.kind === "wild") { top.innerHTML = bottom.innerHTML = ICONS.flower; }
    } else {
      mid.append(el("b", "num", big));
      if (c.num === 6 || c.num === 9) mid.firstChild.classList.add("under");
    }
    const shape = el("span", "shape", c.color ? SHAPES[c.color] : "");
    face.append(top, mid, shape, bottom);
    node.append(face);
    return node;
  }

  function backNode(extra = "") { return el("span", `card back ${extra}`.trim()); }

  const SEAT_COLORS = ["#3f6fa8", "#a8584a", "#4f8558", "#7b5f9e", "#8a7040", "#3f8a8a"];
  function seatColor(id) {
    const i = state ? state.players.findIndex((p) => p.id === id) : 0;
    return SEAT_COLORS[(i < 0 ? 0 : i) % SEAT_COLORS.length];
  }
  function avatar(p) {
    const a = el("span", "avatar", p.bot ? "🤖" : [...p.name][0] || "?");
    a.style.background = seatColor(p.id);
    return a;
  }

  // ---------- 방 들어가기 / 나가기 ----------
  function watch(code) {
    if (unsubscribe) unsubscribe();
    roomCode = code;
    prevSummary = null;
    lastHand = null;
    armedLast = false;
    resetChat();
    return new Promise((resolve) => {
      let first = true;
      unsubscribe = net.subscribe(code, (s) => {
        state = s;
        if (first) { first = false; resolve(s); }
        render();
      });
    });
  }

  function leaveRoom() {
    unpublishLobby();
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    roomCode = null;
    state = null;
    if (!practice) save("lc-room", null);
    practice = false;
    net = online;
    show("home");
    renderOpenRooms();
  }

  function leaveChange(s) {
    R.leaveGame(s, myId, now());
    const humans = s.players.filter((p) => !p.left && !p.bot);
    return humans.length ? s : null; // 아무도 없으면 방을 지워요
  }

  async function goHome() {
    if (!roomCode) return show("home");
    const me = state && R.findPlayer(state, myId);
    if (state && state.phase === "play" && me && !me.left && !practice) {
      if (!window.confirm("게임을 그만두고 처음 화면으로 갈까요?\n남은 친구들은 계속 게임을 해요.")) return;
    }
    unpublishLobby();
    if (state && me) await act(leaveChange);
    leaveRoom();
  }

  function needName() {
    const name = myName();
    if (!name) {
      $("name").focus();
      toast("이름을 먼저 써 주세요.");
      return null;
    }
    save("lc-name", name);
    return name;
  }

  async function createRoom() {
    const name = needName();
    if (!name || !online) return;
    const button = $("create");
    button.disabled = true;
    button.textContent = "방 만드는 중…";
    try {
      net = online;
      practice = false;
      for (let tries = 0; tries < 8; tries++) {
        const code = String(1000 + Math.floor(Math.random() * 9000));
        const made = await net.update(code, (s) => (s ? undefined : R.createRoom(myId, name, now())));
        if (made) {
          save("lc-room", code);
          await watch(code);
          return;
        }
      }
      toast("방을 만들지 못했어요. 다시 눌러 주세요.");
    } catch (e) {
      console.error(e);
      toast("방을 만들지 못했어요. 인터넷 연결을 확인해 주세요.");
    } finally {
      button.disabled = !online;
      button.textContent = "새 방 만들기";
    }
  }

  async function joinRoom(code, { silent = false } = {}) {
    const name = myName() || load("lc-name");
    if (!name) { $("name").focus(); return toast("이름을 먼저 써 주세요."); }
    if (!/^\d{4}$/.test(code)) return toast("방 번호 4자리를 써 주세요.");
    if (!online) return toast("지금은 온라인에 연결되지 않았어요.");
    save("lc-name", name);
    net = online;
    practice = false;
    const current = await watch(code);
    const fail = (msg) => { leaveRoom(); if (!silent) toast(msg); };
    if (!current) return fail("그런 방이 없어요. 번호를 다시 확인해 주세요.");
    const meNow = R.findPlayer(current, myId);
    if (meNow && meNow.left) return fail("이미 나온 방이에요.");
    if (!meNow) {
      if ((current.kicked || []).includes(myId)) return fail("이 방에는 다시 들어갈 수 없어요.");
      try {
        await net.update(code, (s) => {
          if (!s) throw new Error("그런 방이 없어요.");
          return R.addPlayer(s, myId, name);
        });
      } catch (e) {
        return fail(e.message);
      }
    }
    save("lc-room", code);
  }

  async function startPractice() {
    const name = myName() || "나";
    save("lc-name", myName() || load("lc-name") || "");
    unpublishLobby();
    if (unsubscribe) unsubscribe();
    practice = true;
    net = self.Net.memoryBackend();
    await net.update("연습", () => {
      const s = R.createRoom(myId, name, now());
      R.addBot(s, myId, "bot1", "로봇 하나");
      R.addBot(s, myId, "bot2", "로봇 둘");
      return s;
    });
    await watch("연습");
  }

  // ---------- 효과음과 알림: 바뀐 점 찾기 ----------
  function summary(s) {
    return {
      phase: s.phase,
      count: s.players.length,
      round: s.round || 0,
      evN: s.ev ? s.ev.n : 0,
      turnId: s.phase === "play" ? R.currentPlayer(s).id : null,
      left: s.players.filter((p) => p.left).map((p) => p.id).join(","),
    };
  }

  function react(s) {
    const prev = prevSummary;
    const cur = summary(s);
    prevSummary = cur;
    if (!prev) return;
    if (cur.phase === "lobby") {
      if (prev.phase === "lobby" && cur.count > prev.count) sound.play("join");
      return;
    }
    if (cur.phase === "play" && (prev.phase !== "play" || cur.round !== prev.round)) {
      showOrder(s);
      sound.play("start");
      return;
    }
    if (cur.left !== prev.left) {
      const gone = s.players.filter((p) => p.left && !prev.left.split(",").includes(p.id));
      gone.forEach((p) => p.id !== myId && toast(`${iga(p.name)} 나갔어요. 남은 친구들끼리 계속해요.`));
    }
    if (cur.evN !== prev.evN && s.ev) announce(s, s.ev);
    if (cur.phase === "over" && prev.phase !== "over") {
      setTimeout(() => sound.play(s.winnerId === myId ? "win" : "lose"), 300);
      return;
    }
    if (cur.turnId === myId && prev.turnId !== myId) setTimeout(() => sound.play("myturn"), 380);
  }

  // 일어난 일을 판 가운데에 짧게 알려요 (숨겨야 하는 카드 정보는 넣지 않아요)
  function announce(s, ev) {
    const who = ev.by === myId ? "내가" : iga(nameOf(ev.by));
    const target = ev.target ? (ev.target === myId ? "나" : nameOf(ev.target)) : "";
    if (ev.kind === "play") {
      landing = { n: ev.n, from: ev.by === myId ? "me" : "them", at: Date.now() };
      const c = R.card(ev.card);
      if (c.kind === "skip") { sound.play("skip"); note(`쉬어! ${target} 차례를 건너뛰어요`); }
      else if (c.kind === "rev") { sound.play("reverse"); note(ev.target ? `거꾸로! ${target} 차례를 건너뛰어요` : "거꾸로! 순서 방향이 바뀌었어요"); }
      else if (c.kind === "plus2" || c.kind === "wild4") {
        sound.play("plus");
        const colorText = c.kind === "wild4" ? ` 색은 ${R.COLOR_NAMES[ev.color]}!` : "";
        if (ev.took !== undefined) note(`${target === "나" ? "내가" : iga(target)} ${ev.took}장 받고 쉬어요.${colorText}`);
        else note(`+${s.pending}장이 쌓였어요.${colorText}`);
      } else if (c.kind === "wild") { sound.play("color"); note(`${who} 색을 ${R.COLOR_NAMES[ev.color]}(으)로 바꿨어요`); }
      else sound.play("card");
      if (ev.called) setTimeout(() => { sound.play("last"); shout(ev.by); }, 250);
    } else if (ev.kind === "draw") {
      sound.play("draw");
      if (ev.by === myId) {
        if (!ev.timeout) {
          const ok = R.playableIds(s, myId).length > 0;
          note(ok ? "뽑은 카드를 낼 수 있어요! 내거나 넘기기를 눌러요" : "뽑은 카드는 낼 수 없어요. 넘기기를 눌러요");
        } else note("시간이 다 돼서 한 장 뽑고 넘겼어요");
      } else note(ev.timeout ? `${nameOf(ev.by)}의 시간이 다 돼서 한 장 뽑았어요` : `${who} 한 장 뽑았어요`);
    } else if (ev.kind === "keep") {
      if (ev.by !== myId) note(`${who} 넘겼어요`);
    } else if (ev.kind === "take") {
      sound.play("plus");
      note(`${who} ${ev.count}장 받았어요`);
    } else if (ev.kind === "pass") {
      note(`카드가 다 떨어져서 ${ev.by === myId ? "내" : nameOf(ev.by) + "의"} 차례를 넘겼어요`);
    } else if (ev.kind === "called") {
      sound.play("last");
      shout(ev.by);
    } else if (ev.kind === "caught") {
      sound.play("caught");
      const catcher = ev.by === myId ? "내가" : iga(nameOf(ev.by));
      note(`${catcher} ${ev.target === myId ? "나를" : eul(nameOf(ev.target))} 잡았어요! ${ev.count}장 받아요`, 3400);
    }
  }

  const shouts = new Map(); // 누가 "한 장!"을 외쳤는지 잠깐 보여 줘요
  function shout(id) {
    shouts.set(id, Date.now() + 2600);
    setTimeout(() => render(), 2700);
  }

  let noteTimer = null;
  let noteText = "";
  function note(text, ms = 2600) {
    noteText = text;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { noteText = ""; if (state) render(); }, ms);
  }

  function showOrder(s) {
    const box = $("order");
    const card = el("div", "order-card");
    card.append(el("h2", "", "순서를 무작위로 정했어요"));
    const list = el("ol", "order-list");
    s.players.forEach((p, i) => {
      const li = el("li");
      li.append(el("span", "order-no", String(i + 1)), avatar(p), el("span", "", p.name + (p.id === myId ? " (나)" : "")));
      list.append(li);
    });
    card.append(list);
    const first = s.players[0];
    card.append(el("p", "", first.id === myId ? "내가 먼저 해요!" : `${iga(first.name)} 먼저 해요`));
    box.replaceChildren(card);
    box.classList.remove("hidden");
    clearTimeout(showOrder.t);
    showOrder.t = setTimeout(() => box.classList.add("hidden"), 3800);
    box.onclick = () => box.classList.add("hidden");
  }

  // ---------- 화면 그리기 ----------
  function render() {
    if (!roomCode) return show("home");
    if (!state) {
      leaveRoom();
      return toast("방이 사라졌어요.");
    }
    const me = R.findPlayer(state, myId);
    if (!me || me.left) {
      if (!me && state.phase === "lobby" && !(state.kicked || []).includes(myId)) return; // 들어가는 중
      const kicked = (state.kicked || []).includes(myId);
      leaveRoom();
      return toast(kicked ? "방장이 나를 방에서 내보냈어요." : "이미 게임이 시작된 방이에요.");
    }
    react(state);
    syncLobby();
    if (state.phase === "lobby") renderLobby(me);
    else renderGame(me);
    renderChat();
    driveBots();
  }

  // ---------- 대기실 ----------
  function renderLobby(me) {
    show("lobby");
    const isHost = state.hostId === myId;
    $("lobby-title").textContent = practice ? "혼자 연습하기" : "친구를 기다리는 중";
    $("lobby-sub").textContent = practice ? "로봇과 함께 연습해요. 로봇 수를 정하고 시작하세요." : "친구들은 첫 화면의 방 목록에서 이 방을 눌러요";
    const codeBox = $("lobby-code");
    codeBox.classList.toggle("hidden", practice);
    if (!practice) {
      codeBox.replaceChildren(el("span", "code-label", "방 번호"), ...[...roomCode].map((d, i) => {
        const t = el("div", `mini ${R.COLORS[i]}`);
        t.append(el("b", "", d));
        return t;
      }));
      codeBox.setAttribute("aria-label", `방 번호 ${roomCode}`);
    }
    $("lobby-players").replaceChildren(...state.players.map((p) => {
      const li = el("li");
      li.append(avatar(p), el("span", "pname", p.name + (p.id === myId ? " (나)" : "")));
      if (p.id === state.hostId) li.append(el("span", "tag", "방장"));
      if (isHost && p.id !== myId && !p.bot) {
        const kick = el("button", "btn tiny", "내보내기");
        kick.addEventListener("click", () => {
          if (window.confirm(`${eul(p.name)} 방에서 내보낼까요?`)) act((s) => R.kick(s, myId, p.id, now()));
        });
        li.append(kick);
      }
      return li;
    }));
    $("bot-row").classList.toggle("hidden", !practice);
    $("bot-add").disabled = state.players.length >= R.MAX_PLAYERS;
    $("bot-remove").disabled = !state.players.some((p) => p.bot) || state.players.length <= 2;

    const st = state.settings;
    renderSeg($("set-hand"), [[7, "7장"], [5, "5장"]], st.handSize, isHost, (v) => ({ handSize: v }));
    renderSeg($("set-time"), [[20, "20초"], [40, "40초"], [0, "없음"]], st.turnSec, isHost, (v) => ({ turnSec: v }));
    renderSeg($("set-stack"), [[true, "돼요"], [false, "안 돼요"]], st.stack, isHost, (v) => ({ stack: v }));
    renderSeg($("set-call"), [[true, "해요"], [false, "안 해요"]], st.callLast, isHost, (v) => ({ callLast: v }));
    $("settings-who").textContent = isHost ? "" : "(방장이 정해요)";

    const enough = state.players.length >= R.MIN_PLAYERS;
    $("start").classList.toggle("hidden", !isHost);
    $("start").disabled = !enough;
    $("lobby-hint").textContent = isHost
      ? enough ? `${state.players.length}명 모였어요. 준비되면 시작하세요!` : "친구가 들어오길 기다리는 중…"
      : "방장이 시작하길 기다리는 중…";
  }

  function renderSeg(box, options, value, enabled, toSettings) {
    box.replaceChildren(...options.map(([v, label]) => {
      const b = el("button", "seg-btn", label);
      b.setAttribute("aria-pressed", String(v === value));
      b.disabled = !enabled;
      b.addEventListener("click", () => {
        if (v === value) return;
        sound.play("tap");
        act((s) => R.setSettings(s, myId, toSettings(v)));
      });
      return b;
    }));
  }

  // ---------- 게임 ----------
  function myTurn() {
    return state && state.phase === "play" && R.currentPlayer(state).id === myId;
  }

  function renderGame(me) {
    show("game");
    trackFresh(me);
    renderSeats(me);
    renderTable(me);
    renderHand(me);
    renderActions(me);
    renderResult(me);
    tickTimer();
  }

  // 새로 받은 카드를 잠깐 표시 (내 화면에만)
  function trackFresh(me) {
    const key = `${roomCode}-${state.round}`;
    if (!lastHand || lastHand.key !== key) { lastHand = { key, ids: new Set(me.hand) }; return; }
    const added = me.hand.filter((c) => !lastHand.ids.has(c));
    if (added.length) fresh = { ids: new Set(added), until: Date.now() + 3500 };
    lastHand = { key, ids: new Set(me.hand) };
  }

  function renderSeats(me) {
    const box = $("seats");
    const n = state.players.length;
    const idx = state.players.findIndex((p) => p.id === myId);
    const others = [];
    for (let i = 1; i < n; i++) others.push(state.players[(idx + i) % n]);
    const turnId = state.phase === "play" ? R.currentPlayer(state).id : null;
    const nodes = [];
    others.forEach((p, i) => {
      if (i > 0) nodes.push(el("span", "flow", state.dir === 1 ? "›" : "‹"));
      const seat = el("div", "seat");
      if (p.id === turnId) seat.classList.add("on");
      if (p.left) seat.classList.add("gone");
      seat.dataset.id = p.id;
      const head = el("div", "seat-head");
      head.append(avatar(p));
      const text = el("span", "seat-text");
      text.append(el("b", "", p.name));
      text.append(el("small", "", p.left ? "나감" : `${p.hand.length}장`));
      head.append(text);
      if (p.id === turnId) head.append(el("span", "seat-timer timer", ""));
      if (state.hostId === myId && !p.left && !p.bot && state.phase === "play") {
        const kick = el("button", "kick", "×");
        kick.title = "내보내기";
        kick.setAttribute("aria-label", `${p.name} 내보내기`);
        kick.addEventListener("click", () => {
          if (window.confirm(`${eul(p.name)} 게임에서 내보낼까요?\n(화면이 꺼져서 게임이 멈출 때 써요)`)) act((s) => R.kick(s, myId, p.id, now()));
        });
        head.append(kick);
      }
      seat.append(head);
      const fan = el("div", "mini-fan");
      const shown = Math.min(p.hand.length, 12);
      for (let k = 0; k < shown; k++) {
        const b = backNode("tiny");
        b.style.setProperty("--i", k - (shown - 1) / 2);
        fan.append(b);
      }
      if (p.hand.length > 12) fan.append(el("span", "more", `+${p.hand.length - 12}`));
      seat.append(fan);
      if ((shouts.get(p.id) || 0) > Date.now()) seat.append(el("span", "bubble", "한 장!"));
      nodes.push(seat);
    });
    box.replaceChildren(...nodes);
    box.dataset.count = String(others.length);
  }

  function renderTable(me) {
    // 버린 더미: 맨 위 3장을 살짝 비뚤게
    const pile = $("discard");
    const tail = state.discard.slice(-3);
    pile.replaceChildren(...tail.map((id, i) => {
      const n = cardNode(id, "pile");
      const tilt = ((id * 37) % 15) - 7;
      n.style.setProperty("--tilt", `${tilt}deg`);
      if (i === tail.length - 1 && state.ev && landing.n === state.ev.n && Date.now() - landing.at < 600) {
        n.classList.add(landing.from === "me" ? "land-up" : "land-down");
      }
      return n;
    }));
    const col = state.color;
    const pill = $("now-color");
    pill.className = `now-color ${col || ""}`;
    pill.replaceChildren(el("i", "", SHAPES[col] || ""), el("span", "", col ? `지금 색: ${R.COLOR_NAMES[col]}` : ""));
    if (state.pending > 0) pill.append(el("b", "pending", `+${state.pending} 쌓임`));
    $("deck-count").textContent = `남은 카드 ${state.deck.length}장`;
    const canDrawNow = myTurn() && !state.drew;
    $("deck").classList.toggle("ready", canDrawNow);
    $("deck").disabled = !canDrawNow;
    $("dir").className = `dir ${state.dir === 1 ? "cw" : "ccw"}`;
    $("dir").textContent = state.dir === 1 ? "↻" : "↺";

    // 가운데 안내
    const box = $("center-note");
    let text = noteText;
    let cls = "";
    if (!text && state.phase === "play") {
      const cur = R.currentPlayer(state);
      if (cur.id === myId) {
        cls = "go";
        if (state.pending > 0) text = R.playableIds(state, myId).length ? `+${state.pending}! 같은 카드를 겹쳐 내거나 ${state.pending}장 받기` : `+${state.pending}! ${state.pending}장 받기를 눌러요`;
        else if (state.drew) text = R.playableIds(state, myId).length ? "뽑은 카드를 내거나 넘기기를 눌러요" : "넘기기를 눌러요";
        else text = R.playableIds(state, myId).length ? "내 차례예요! 낼 카드를 누르세요" : "낼 카드가 없어요. 한 장 뽑아요";
      } else {
        text = `${nameOf(cur.id)}의 차례예요`;
      }
    }
    box.textContent = text;
    box.className = `center-note ${cls}`;
    box.classList.toggle("hidden", !text);

    // 잡았다!
    const victim = R.catchable(state);
    const catchBtn = $("catch");
    if (victim && victim !== myId && !me.left) {
      catchBtn.textContent = `잡았다! ${nameOf(victim)} "한 장!" 안 했어요`;
      catchBtn.classList.remove("hidden");
    } else catchBtn.classList.add("hidden");
  }

  // 내 카드: 색 → 숫자 순서로 정리
  function handOrder(hand) {
    const rank = (id) => {
      const c = R.card(id);
      const ci = c.color ? R.COLORS.indexOf(c.color) : 9;
      const ki = { num: 0, skip: 10, rev: 11, plus2: 12, wild: 20, wild4: 21 }[c.kind];
      return ci * 100 + ki + (c.kind === "num" ? c.num : 0) / 100;
    };
    return hand.slice().sort((a, b) => rank(a) - rank(b) || a - b);
  }

  function renderHand(me) {
    const box = $("hand");
    const cards = handOrder(me.hand);
    const mine = myTurn();
    const ok = new Set(mine ? R.playableIds(state, myId) : []);
    const W = box.clientWidth || 860;
    const CW = 104;
    const step = cards.length > 1 ? Math.min(CW + 8, (W - CW) / (cards.length - 1)) : 0;
    const total = step * (cards.length - 1) + CW;
    const start = Math.max(0, (W - total) / 2);
    box.replaceChildren(...cards.map((id, i) => {
      const n = cardNode(id, "in-hand");
      n.style.left = `${start + i * step}px`;
      n.style.zIndex = String(i + 1);
      if (mine) n.classList.add(ok.has(id) ? "can" : "cant");
      if (state.drew && id === state.drewId) n.classList.add("drawn");
      if (Date.now() < fresh.until && fresh.ids.has(id)) n.classList.add("fresh");
      n.tabIndex = 0;
      n.setAttribute("role", "button");
      return n;
    }));
    if (!cards.length) box.append(el("p", "hand-empty", ""));
  }

  function renderActions(me) {
    const draw = $("draw");
    const mine = myTurn();
    draw.disabled = !mine || busy;
    if (mine && state.pending > 0) draw.textContent = `${state.pending}장 받기`;
    else if (mine && state.drew) draw.textContent = "넘기기";
    else draw.textContent = "한 장 뽑기";
    draw.classList.toggle("warn", mine && state.pending > 0);

    const say = $("say-last");
    const st = state.settings;
    say.classList.toggle("hidden", !st.callLast || state.phase !== "play");
    const lc = state.lastCard;
    const mustCall = lc && lc.id === myId && !lc.called && me.hand.length === 1;
    const canArm = mine && me.hand.length === 2 && R.playableIds(state, myId).length > 0;
    if (!canArm && !mustCall) armedLast = false;
    say.disabled = !(mustCall || canArm);
    say.classList.toggle("urgent", Boolean(mustCall));
    say.setAttribute("aria-pressed", String(armedLast));
    say.textContent = armedLast ? "한 장! ✓" : "한 장!";
  }

  function renderResult(me) {
    const box = $("result");
    if (state.phase !== "over") { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    $("picker").classList.add("hidden");
    const winner = R.findPlayer(state, state.winnerId);
    const card = el("div", "result-card");
    card.append(el("h2", "", !winner ? "게임 끝" : winner.id === myId ? "내가 이겼어요!" : `${winner.name} 승리!`));
    const emptied = winner && winner.hand.length === 0;
    card.append(el("p", "muted", emptied ? "카드를 다 냈어요." : winner ? "카드가 다 떨어져서, 카드가 가장 적은 사람이 이겼어요." : ""));
    const list = el("ol", "result-list");
    for (const r of state.results || []) {
      const li = el("li");
      const p = R.findPlayer(state, r.id);
      li.append(avatar(p || r), el("span", "pname", r.name + (r.id === myId ? " (나)" : "")));
      li.append(el("span", "muted", r.left ? "나감" : r.count ? `남은 카드 ${r.count}장` : "다 냈어요"));
      list.append(li);
    }
    card.append(list);
    const row = el("div", "row");
    if (state.hostId === myId) {
      const again = el("button", "btn primary", "같은 친구들과 다시 하기");
      again.addEventListener("click", () => act((s) => R.backToLobby(s, myId)));
      row.append(again);
    } else {
      card.append(el("p", "muted", "방장이 다시 시작할 수 있어요."));
    }
    const leave = el("button", "btn", "처음으로");
    leave.addEventListener("click", goHome);
    row.append(leave);
    card.append(row);
    box.replaceChildren(card);
  }

  // ---------- 카드 내기 ----------
  async function tryPlay(id) {
    if (!myTurn()) { sound.play("bad"); return toast("내 차례가 아니에요."); }
    if (!R.playableIds(state, myId).includes(id)) {
      sound.play("bad");
      if (state.pending > 0) return toast(state.settings.stack ? `+${state.pending}! 같은 +카드만 겹쳐 낼 수 있어요.` : `${state.pending}장을 받아요.`);
      if (state.drew) return toast("뽑은 카드만 낼 수 있어요.");
      return toast("색이나 숫자가 같아야 낼 수 있어요.");
    }
    if (R.isWild(id)) return openPicker(id);
    await playNow(id, null);
  }

  async function playNow(id, color) {
    if (busy) return;
    busy = true;
    const me = R.findPlayer(state, myId);
    const say = armedLast && me.hand.length === 2;
    armedLast = false;
    try {
      await act((s) => R.playCard(s, myId, id, color, say, now()));
    } finally {
      busy = false;
      if (state) render();
    }
  }

  function openPicker(id) {
    const box = $("picker");
    const card = el("div", "picker-card");
    card.append(el("h2", "", "어떤 색으로 바꿀까요?"));
    const me = R.findPlayer(state, myId);
    const count = { r: 0, b: 0, g: 0, p: 0 };
    me.hand.forEach((c) => { const k = R.card(c).color; if (k && c !== id) count[k]++; });
    const row = el("div", "picker-row");
    for (const c of R.COLORS) {
      const b = el("button", `pick ${c}`);
      b.append(el("i", "", SHAPES[c]), el("b", "", R.COLOR_NAMES[c]), el("small", "", `내 카드 ${count[c]}장`));
      b.addEventListener("click", () => { box.classList.add("hidden"); playNow(id, c); });
      row.append(b);
    }
    card.append(row);
    const cancel = el("button", "btn small", "안 낼래요");
    cancel.addEventListener("click", () => box.classList.add("hidden"));
    card.append(cancel);
    box.replaceChildren(card);
    box.classList.remove("hidden");
    sound.play("tap");
  }

  async function drawOrPass() {
    if (!myTurn() || busy) return;
    busy = true;
    try {
      if (state.drew && state.pending === 0) await act((s) => R.passTurn(s, myId, now()));
      else await act((s) => R.drawCard(s, myId, now()));
    } finally {
      busy = false;
      if (state) render();
    }
  }

  function sayLast() {
    const me = R.findPlayer(state, myId);
    const lc = state.lastCard;
    if (lc && lc.id === myId && !lc.called && me.hand.length === 1) {
      act((s) => R.callLast(s, myId));
      return;
    }
    if (myTurn() && me.hand.length === 2) {
      armedLast = !armedLast;
      sound.play(armedLast ? "pick" : "tap");
      renderActions(me);
    }
  }

  // ---------- 시간 ----------
  let lastTickSecond = -1;
  let timeoutAsked = "";
  function tickTimer() {
    const timers = document.querySelectorAll(".timer");
    if (!state || state.phase !== "play" || !state.settings.turnSec) {
      timers.forEach((n) => (n.textContent = ""));
      renderMeBox();
      return;
    }
    const left = Math.max(0, state.turnStart + state.settings.turnSec * 1000 - now());
    const sec = Math.ceil(left / 1000);
    timers.forEach((n) => {
      n.textContent = `${sec}초`;
      n.classList.toggle("hurry", sec <= 5);
    });
    renderMeBox(sec);
    if (myTurn() && sec <= 5 && sec > 0 && sec !== lastTickSecond) { lastTickSecond = sec; sound.play("tick"); }
    const turnKey = `${roomCode}-${state.round}-${state.turnNo}`;
    if (left <= 0 && timeoutAsked !== turnKey) {
      // 내 차례면 바로, 친구 차례면 조금 더 기다렸다가 (그 친구 화면이 꺼졌을 때를 위해)
      const grace = myTurn() ? 0 : 6000;
      if (now() >= state.turnStart + state.settings.turnSec * 1000 + grace) {
        timeoutAsked = turnKey;
        const turnNo = state.turnNo;
        if (myTurn()) $("picker").classList.add("hidden");
        net.update(roomCode, (s) => (s ? R.timeOut(s, turnNo, now(), grace) : undefined)).catch(() => {});
      }
    }
  }

  // 내 이름표 (아래 왼쪽)
  function renderMeBox(sec) {
    const box = $("me-box");
    if (!state || state.phase === "lobby") return;
    const me = R.findPlayer(state, myId);
    if (!me) return;
    const on = myTurn();
    const key = `${me.name}|${me.hand.length}|${on}|${sec}|${(shouts.get(myId) || 0) > Date.now()}`;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.classList.toggle("on", on);
    const head = el("div", "seat-head");
    head.append(avatar(me));
    const text = el("span", "seat-text");
    text.append(el("b", "", `${me.name} (나)`), el("small", "", `${me.hand.length}장`));
    head.append(text);
    const kids = [head];
    if (on && sec !== undefined) {
      const t = el("span", "seat-timer", `${sec}초`);
      if (sec <= 5) t.classList.add("hurry");
      kids.push(t);
    }
    if ((shouts.get(myId) || 0) > Date.now()) kids.push(el("span", "bubble", "한 장!"));
    box.replaceChildren(...kids);
  }

  // ---------- 연습 모드 로봇 ----------
  let botKey = "";
  let catchKey = "";
  function driveBots() {
    if (!practice || !state || state.phase !== "play") return;
    // 내가 "한 장!"을 깜빡하면 로봇이 잡아요
    const victim = R.catchable(state);
    if (victim === myId) {
      const key = `${state.round}-${state.evN}`;
      if (catchKey !== key) {
        catchKey = key;
        const catcher = state.players.find((p) => p.bot && !p.left);
        setTimeout(() => {
          net.update(roomCode, (s) => (s && R.catchable(s) === myId && `${s.round}-${s.evN}` === key ? R.catchLast(s, catcher.id) : undefined)).catch(() => {});
        }, 2600 + Math.random() * 1200);
      }
    }
    const cur = R.currentPlayer(state);
    if (!cur.bot) return;
    const key = `${state.round}-${state.turnNo}-${state.drew}`;
    if (botKey === key) return;
    botKey = key;
    // 내가 로봇을 잡을 수 있게, 깜빡한 로봇이 있으면 조금 더 기다려요
    const wait = (victim && victim !== myId ? 3200 : 1000) + Math.random() * 800;
    setTimeout(() => {
      net.update(roomCode, (s) => {
        if (!s || s.phase !== "play" || `${s.round}-${s.turnNo}-${s.drew}` !== key) return undefined;
        const move = Bot.decide(s, cur.id);
        if (move.kind === "play") return R.playCard(s, cur.id, move.card, move.color, move.sayLast, now());
        if (move.kind === "pass") return R.passTurn(s, cur.id, now());
        return R.drawCard(s, cur.id, now());
      }).catch((e) => console.error(e));
    }, wait);
  }

  // ---------- 채팅 ----------
  let chatSeen = -1;
  let chatUnread = 0;
  let chatLastSent = 0;
  let peekTimer = null;
  function resetChat() {
    chatSeen = -1;
    chatUnread = 0;
    $("chat-list").replaceChildren();
    setChatOpen(false);
    updateUnread();
  }
  function setChatOpen(open) {
    $("chat-panel").classList.toggle("hidden", !open);
    $("chat-toggle").setAttribute("aria-expanded", String(open));
    if (open) {
      chatUnread = 0;
      updateUnread();
      $("chat-peek").classList.add("hidden");
      const list = $("chat-list");
      list.scrollTop = list.scrollHeight;
      setTimeout(() => $("chat-input").focus(), 30);
    }
  }
  function updateUnread() {
    const b = $("chat-unread");
    b.textContent = chatUnread > 9 ? "9+" : String(chatUnread);
    b.classList.toggle("hidden", chatUnread === 0);
  }
  function renderChat() {
    const chat = Array.isArray(state && state.chat) ? state.chat : [];
    const list = $("chat-list");
    const open = !$("chat-panel").classList.contains("hidden");
    const news = chatSeen < 0 ? [] : chat.filter((m) => m.t > chatSeen && m.id !== myId);
    list.replaceChildren(...(chat.length ? chat.map((m) => {
      const li = el("li", m.id === myId ? "chat-msg mine" : "chat-msg");
      if (m.id !== myId) li.append(el("span", "chat-name", m.name));
      li.append(el("span", "chat-text", cleanText(m.text)));
      return li;
    }) : [el("li", "chat-empty", "아직 메시지가 없어요. 인사해 볼까요?")]));
    list.scrollTop = list.scrollHeight;
    if (news.length) {
      sound.play("chat");
      if (!open) {
        chatUnread += news.length;
        updateUnread();
        const last = news[news.length - 1];
        const peek = $("chat-peek");
        peek.textContent = `${last.name}: ${cleanText(last.text)}`;
        peek.classList.remove("hidden");
        clearTimeout(peekTimer);
        peekTimer = setTimeout(() => peek.classList.add("hidden"), 3500);
      }
    }
    chatSeen = chat.length ? chat[chat.length - 1].t : 0;
  }
  async function sendChat(e) {
    e.preventDefault();
    const input = $("chat-input");
    const text = cleanText(input.value);
    if (!text || !roomCode) return;
    const t = Date.now();
    if (t - chatLastSent < 1500) return toast("조금 천천히 보내 주세요.");
    const mine = ((state && state.chat) || []).filter((m) => m.id === myId);
    const last = mine[mine.length - 1];
    if (last && last.text === text && t - last.t < 10000) return toast("같은 말을 연속으로 보낼 수 없어요.");
    const recent = mine.filter((m) => t - m.t < 20000).length;
    if (recent >= 5) return toast("잠깐 쉬었다가 보내 주세요.");
    chatLastSent = t;
    input.value = "";
    await act((s) => R.addChat(s, myId, text, now()));
  }

  // ---------- 열려 있는 방 목록 ----------
  let lobbyKey = "";
  let lobbyCode = null;
  let openRooms = {};
  let lobbyError = false;
  function syncLobby() {
    if (practice || !online || !roomCode || !state) return;
    const host = R.findPlayer(state, state.hostId);
    const open = state.hostId === myId && state.phase === "lobby" && state.players.length < R.MAX_PLAYERS && host;
    if (!open) {
      if (lobbyCode === roomCode) unpublishLobby();
      return;
    }
    const key = `${roomCode}|${host.name}|${state.players.length}`;
    if (key === lobbyKey) return;
    lobbyKey = key;
    lobbyCode = roomCode;
    online.setLobby(roomCode, { host: host.name, count: state.players.length, max: R.MAX_PLAYERS, ts: state.createdAt || Date.now() }).catch(() => {});
  }
  function unpublishLobby() {
    if (!lobbyCode || !online) return;
    online.setLobby(lobbyCode, null).catch(() => {});
    lobbyCode = null;
    lobbyKey = "";
  }
  const roomNodes = new Map();
  function roomItem(code) {
    const li = el("li", "room-item");
    const info = el("div", "room-info");
    const title = el("b");
    const meta = el("span");
    info.append(title, meta);
    const join = el("button", "btn small", "들어가기");
    join.addEventListener("click", () => { if (needName()) joinRoom(code); });
    li.append(info, join);
    return { li, title, meta };
  }
  function renderOpenRooms() {
    const list = $("room-list");
    const t = Date.now();
    const rooms = Object.entries(openRooms)
      .filter(([code, r]) => /^\d{4}$/.test(code) && r && r.count < (r.max || R.MAX_PLAYERS) && t - (r.ts || 0) < 3 * 60 * 60 * 1000)
      .sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0) || a[0].localeCompare(b[0]));
    const message = !online ? "온라인에 연결되지 않았어요. '혼자 연습하기'는 할 수 있어요."
      : lobbyError ? "방 목록을 불러오지 못했어요. 방 번호로 들어가 주세요."
      : rooms.length ? "" : "아직 열린 방이 없어요. 새 방을 만들어 보세요!";
    if (message) {
      roomNodes.clear();
      const empty = list.querySelector(".room-empty");
      if (empty && list.children.length === 1) empty.textContent = message;
      else list.replaceChildren(el("li", "room-empty", message));
      return;
    }
    list.querySelector(".room-empty")?.remove();
    const keep = new Set(rooms.map(([c]) => c));
    for (const [c, node] of roomNodes) if (!keep.has(c)) { node.li.remove(); roomNodes.delete(c); }
    for (const [c, r] of rooms) {
      let node = roomNodes.get(c);
      if (!node) { node = roomItem(c); roomNodes.set(c, node); list.append(node.li); }
      const title = `${r.host}의 방`;
      const meta = `${r.count}/${r.max || R.MAX_PLAYERS}명 · 기다리는 중`;
      if (node.title.textContent !== title) node.title.textContent = title;
      if (node.meta.textContent !== meta) node.meta.textContent = meta;
    }
  }

  // ---------- 옛 버전 막기 ----------
  async function checkVersion() {
    if (location.protocol === "file:") return;
    try {
      const res = await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const latest = (await res.text()).trim();
      if (latest && latest !== VERSION) {
        const tried = sessionStorage.getItem("lc-reloaded");
        if (tried !== latest) {
          sessionStorage.setItem("lc-reloaded", latest);
          location.reload();
        } else {
          toast("새 버전이 있어요. 키보드에서 Ctrl+Shift+R (맥은 Cmd+Shift+R)을 눌러 주세요.", 8000);
        }
      }
    } catch { /* 확인 못 해도 게임은 진행 */ }
  }

  // ---------- 첫 화면 그림 ----------
  function drawHomeArt() {
    const fan = $("home-fan");
    const cards = [7, 25 + 19, 50 + 3, 100, 75 + 23]; // 빨강 7, 파랑 쉬어, 초록 3, 색 바꾸기, 보라 +2
    fan.replaceChildren(...cards.map((id, i) => {
      const n = cardNode(id, "art");
      n.style.setProperty("--i", i - 2);
      return n;
    }));
  }

  // ---------- 시작 ----------
  async function main() {
    const look = new URLSearchParams(location.search).get("look");
    if (look) document.body.dataset.look = look;
    fitStage();
    window.addEventListener("resize", () => { fitStage(); if (state && activeScreen === "game") renderGame(R.findPlayer(state, myId)); });
    drawHomeArt();
    sound.bind($("sound-toggle"));
    checkVersion();
    $("home-btn").addEventListener("click", goHome);
    $("chat-toggle").addEventListener("click", () => setChatOpen($("chat-panel").classList.contains("hidden")));
    $("chat-close").addEventListener("click", () => setChatOpen(false));
    $("chat-form").addEventListener("submit", sendChat);
    $("name").value = load("lc-name") || "";
    $("create").addEventListener("click", createRoom);
    $("join").addEventListener("click", () => { if (needName()) joinRoom($("code").value.trim()); });
    $("code").addEventListener("keydown", (e) => { if (e.key === "Enter" && needName()) joinRoom($("code").value.trim()); });
    $("practice").addEventListener("click", startPractice);
    $("start").addEventListener("click", () => act((s) => R.startGame(s, myId, Math.random, now())));
    $("leave").addEventListener("click", goHome);
    $("bot-add").addEventListener("click", () => act((s) => {
      const names = ["로봇 하나", "로봇 둘", "로봇 셋", "로봇 넷", "로봇 다섯"];
      const ids = ["bot1", "bot2", "bot3", "bot4", "bot5"];
      const i = ids.findIndex((b) => !R.findPlayer(s, b));
      return R.addBot(s, myId, ids[i], names[i]);
    }));
    $("bot-remove").addEventListener("click", () => act((s) => {
      const bots = s.players.filter((p) => p.bot);
      if (bots.length && s.players.length > 2) s.players = s.players.filter((p) => p !== bots[bots.length - 1]);
      return s;
    }));
    $("draw").addEventListener("click", drawOrPass);
    $("deck").addEventListener("click", () => { if (myTurn() && !state.drew) drawOrPass(); });
    $("say-last").addEventListener("click", sayLast);
    $("catch").addEventListener("click", () => {
      const victim = R.catchable(state);
      if (!victim) return;
      act((s) => R.catchLast(s, myId));
    });
    $("hand").addEventListener("click", (e) => {
      const c = e.target.closest(".card[data-id]");
      if (c) tryPlay(Number(c.dataset.id));
    });
    $("hand").addEventListener("keydown", (e) => {
      const c = e.target.closest(".card[data-id]");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tryPlay(Number(c.dataset.id)); }
    });
    setInterval(() => { if (activeScreen === "game") tickTimer(); }, 250);
    show("home");

    online = await self.Net.connect(self.FIREBASE_CONFIG);
    net = online;
    const badge = $("mode-badge");
    if (online) {
      badge.textContent = "온라인 · 다른 기기와 함께할 수 있어요";
      badge.classList.add("online");
      $("create").disabled = false;
      online.watchLobby(
        (all) => { openRooms = all; lobbyError = false; renderOpenRooms(); },
        () => { lobbyError = true; renderOpenRooms(); },
      );
      const savedRoom = load("lc-room");
      if (savedRoom) await joinRoom(savedRoom, { silent: true });
    } else {
      badge.textContent = location.protocol === "file:"
        ? "파일로 열었어요 · 혼자 연습하기만 할 수 있어요"
        : "온라인에 연결하지 못했어요 · 혼자 연습하기는 할 수 있어요";
      badge.classList.add("offline");
      renderOpenRooms();
    }
  }

  main().catch((e) => {
    console.error("게임 시작 실패", e);
    $("mode-badge").textContent = "게임을 시작하지 못했어요. 새로고침해 주세요.";
  });

  // 테스트용 (화면 검사 스크립트가 읽어요)
  self.__lc = { get state() { return state; }, myId };
})();
