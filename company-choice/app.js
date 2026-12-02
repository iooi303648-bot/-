/* 우리 회사, 오늘의 선택 — 화면 */
(function () {
  var D = window.CCData, E = window.CCEngine;
  var STORE = 'cc-game-v2', SETTINGS = 'cc-settings-v2';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  var root = $('#root'), modal = $('#modal');

  var state = null, screen = 'home', busy = false, reportTab = 'links';
  var reveal = Infinity; // 돌발 사건 소식을 몇 장째까지 펼쳤는지 (화면에서만 쓰는 값)
  var sound = true, volume = 0.18, motion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    var st = JSON.parse(localStorage.getItem(SETTINGS) || '{}');
    if (st.sound === false) sound = false;
    if (typeof st.volume === 'number') volume = Math.max(0, Math.min(0.6, st.volume));
    if (st.motion === true) motion = true;
  } catch (e) {}
  try { state = E.restore(localStorage.getItem(STORE)); } catch (e) { state = null; }

  function save() { try { if (state) localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function saveSettings() { try { localStorage.setItem(SETTINGS, JSON.stringify({ sound: sound, volume: volume, motion: motion })); } catch (e) {} }

  /* ---------- 소리 ---------- */
  var bgm = new Audio('./assets/background-music.mp3');
  bgm.loop = true; bgm.preload = 'none'; bgm.volume = 0;
  var audioOn = false, ctx = null, fadeId = 0;
  function fade(target, ms) {
    var id = ++fadeId, start = bgm.volume, t0 = performance.now();
    (function step(t) {
      if (id !== fadeId) return;
      var p = Math.min(1, (t - t0) / ms);
      bgm.volume = Math.max(0, Math.min(1, start + (target - start) * p));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  function startMusic() {
    if (!sound || !audioOn || document.hidden) return;
    var p = bgm.play();
    if (p && p.then) p.then(function () { fade(volume, 700); }).catch(function () {});
  }
  function unlockAudio() { audioOn = true; startMusic(); }
  function stopMusic() { fadeId++; bgm.pause(); }
  function sfx(type) {
    if (!sound) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      var seq = {
        pick: [[660, 0], [880, 0.07]],
        stamp: [[180, 0]],
        coin: [[988, 0], [1319, 0.06]],
        good: [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.24]],
        bad: [[330, 0], [262, 0.12], [196, 0.24]],
        event: [[392, 0], [523, 0.09], [659, 0.18]],
        tick: [[1200, 0]]
      }[type] || [[660, 0]];
      seq.forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + n[1];
        o.type = type === 'stamp' || type === 'bad' ? 'triangle' : 'sine';
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(type === 'tick' ? 0.03 : 0.07, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + (type === 'stamp' ? 0.12 : 0.26));
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.3);
      });
      if (!bgm.paused) { fade(volume * 0.4, 80); setTimeout(function () { if (sound) fade(volume, 600); }, 380); }
    } catch (e) {}
  }

  /* ---------- 공통 조각 ---------- */
  var ICON = {
    soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m16 9 5 6m0-6-5 6"/></svg>',
    help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 4"/><path d="M12 17.2v.1"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
  };
  function img(id, cls) { return '<img class="' + (cls || '') + '" src="./assets/' + id + '.webp" alt="' + esc(D.ASSET_ALT[id] || '') + '" draggable="false">'; }
  function dd(n) { return (n < 10 ? '0' : '') + n; }
  function sign(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }

  function hud(scores) {
    var s = scores || state.scores;
    return '<header class="hud">' +
      '<button class="brand" id="home-btn" aria-label="처음 화면으로 가기"><span class="brand-mark" aria-hidden="true">🍗</span><span class="brand-text"><b>' + esc(state.name) + '</b><small>' + (state.day <= 19 ? 'DAY ' + dd(state.day) + ' / 21' : state.day === 20 ? '이사회 날' : '경영 보고') + '</small></span></button>' +
      '<div class="meters">' + D.STATS.map(function (m, i) {
        return '<div class="meter ' + (s[i] <= 2 ? 'low' : '') + '" data-stat="' + i + '" style="--c:' + m.color + '" role="meter" aria-label="' + m.name + '" aria-valuemin="0" aria-valuemax="10" aria-valuenow="' + s[i] + '">' +
          '<span class="stat-icon ' + m.key + '" aria-hidden="true"></span>' +
          '<span class="m-body"><span class="m-top"><span class="m-name">' + m.name + '</span><b class="m-val">' + s[i] + '</b></span>' +
          '<span class="bar"><i style="width:' + s[i] * 10 + '%"></i></span></span></div>';
      }).join('') + '</div>' +
      '<div class="tools">' +
      '<button class="tool" id="sound-btn" aria-pressed="' + sound + '" aria-label="' + (sound ? '소리 끄기' : '소리 켜기') + '">' + (sound ? ICON.soundOn : ICON.soundOff) + '</button>' +
      '<button class="tool" id="help-btn" aria-label="도움말과 설정">' + ICON.help + '</button>' +
      '</div></header>' + track();
  }
  function track() {
    var html = '';
    for (var d = 1; d <= 21; d++) {
      var day = D.DAYS.find(function (x) { return x.id === d; });
      var cls = d < state.day ? 'done' : d === state.day ? 'now' : '';
      var kind = d === 20 ? ' gold' : d === 21 ? ' goal' : day && day.kind === 'event' ? ' ev' : '';
      html += '<span class="pip ' + cls + kind + '" aria-hidden="true"></span>';
    }
    return '<div class="track" aria-label="21일 중 ' + Math.min(state.day, 21) + '일째">' + html + '</div>';
  }
  function bindHud() {
    $('#home-btn').onclick = function () { save(); renderHome(); };
    $('#sound-btn').onclick = toggleSound;
    $('#help-btn').onclick = showHelp;
  }
  function toggleSound() {
    sound = !sound; audioOn = true; saveSettings();
    var b = $('#sound-btn');
    if (b) { b.innerHTML = sound ? ICON.soundOn : ICON.soundOff; b.setAttribute('aria-pressed', String(sound)); b.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); }
    if (sound) { startMusic(); sfx('pick'); } else stopMusic();
    toast(sound ? '소리를 켰어요' : '소리를 껐어요');
  }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function announce(msg) { $('#announcer').textContent = msg; }

  /* ---------- 처음 화면 ---------- */
  function renderHome() {
    screen = 'home'; busy = false;
    var has = !!state;
    root.innerHTML =
      '<main class="home">' +
      '<section class="home-art frame">' + img('01-intro') + '</section>' +
      '<section class="home-card ticket">' +
      '<p class="home-kicker">치킨 가게 경영 게임</p>' +
      '<h1 class="home-title">우리 회사,<br><span>오늘의 선택</span></h1>' +
      '<form id="start-form" autocomplete="off">' +
      '<label class="name-label" for="company">우리 가게 이름</label>' +
      '<input id="company" maxlength="16" placeholder="예: 바삭바삭 치킨" value="' + (has ? esc(state.name) : '') + '">' +
      (has && !state.finished
        ? '<button type="button" class="big-btn" id="continue">DAY ' + Math.min(state.day, 21) + ' 이어하기 ▶</button><button type="submit" class="link-btn">새 가게 열기</button>'
        : has
          ? '<button type="button" class="big-btn" id="continue">경영 보고서 보기 ▶</button><button type="submit" class="link-btn">새 가게 열기</button>'
          : '<button type="submit" class="big-btn">가게 문 열기 ▶</button>') +
      '</form></section></main>' +
      '<button class="tool home-sound" id="sound-btn" aria-pressed="' + sound + '" aria-label="' + (sound ? '소리 끄기' : '소리 켜기') + '">' + (sound ? ICON.soundOn : ICON.soundOff) + '</button>';
    $('#sound-btn').onclick = toggleSound;
    $('#start-form').onsubmit = function (e) {
      e.preventDefault();
      var name = $('#company').value;
      if (state) confirmNew(name); else startNew(name);
    };
    var c = $('#continue');
    if (c) c.onclick = function () { unlockAudio(); screen = 'game'; reveal = Infinity; render(); sfx('pick'); };
  }
  function startNew(name) {
    unlockAudio();
    state = E.fresh(name);
    save(); screen = 'game'; render(); sfx('good');
  }
  function confirmNew(name) {
    openModal('새 가게를 열까요?', '<p class="modal-text">지금까지의 기록은 지워져요. 보고서가 필요하면 먼저 저장해 주세요.</p>' +
      '<div class="modal-actions"><button class="soft-btn" id="no">취소</button><button class="big-btn small" id="yes">새로 시작</button></div>');
    $('#no').onclick = function () { modal.close(); };
    $('#yes').onclick = function () { modal.close(); startNew(name); };
  }

  /* ---------- 게임 화면 ---------- */
  function render() {
    if (!state || screen === 'home') return renderHome();
    if (state.day === 21) return renderReport();
    if (state.day === 20) return renderBudget();
    renderDay();
  }

  // 지금 화면에 보여 줄 단계: 돌발 사건은 소식을 한 장씩 넘겨요
  function stepInfo(p) {
    if (!p) return { step: 0, n: 0, final: true, target: state.scores };
    var n = p.parts.length, step = Math.max(1, Math.min(reveal, n)), final = step >= n;
    return { step: step, n: n, final: final, target: final ? state.scores : p.steps[step - 1] };
  }

  function renderDay(animFrom) {
    busy = false;
    var day = E.getDay(state), p = state.pending, si = stepInfo(p);
    var isEvent = day.kind === 'event';
    var scene;
    if (!p) scene = isEvent ? '<div class="event-stamp">⚡ 돌발 사건</div>' : '';
    else if (!si.final) scene = '<div class="event-stamp">⚡ 소식 ' + si.step + ' / ' + si.n + '</div>';
    else if (p.crisis && !p.rescue) scene = crisisOverlay();
    else scene = salesCard(p);
    root.innerHTML = hud(animFrom || si.target) +
      '<main class="stage">' +
      '<section class="scene frame">' + img(day.image) + scene + '</section>' +
      '<section class="panel ticket ' + (p && si.step > 1 ? '' : 'enter') + '" aria-live="polite">' + (p ? resultView(day, p, si) : isEvent ? eventView(day) : decisionView(day)) + '</section>' +
      '</main>';
    bindHud();
    if (p) bindResult(); else bindDecision(day);
    var h = $('h1', root) || $('.part.now b', root); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    preload(day.id + 1);
    if (animFrom) animateMeters(animFrom, si.target);
  }

  function crisisOverlay() {
    return '<div class="crisis-overlay"><div class="crisis-card">' +
      '<b>💸 자금이 바닥났어요!</b><p>긴급 회의를 열어요. 가게를 지킬 방법을 하나 골라 주세요.</p>' +
      '<div class="rescue">' + E.RESCUE.map(function (r, i) {
        return '<button class="choice slim" data-rescue="' + r.id + '"><span class="key" aria-hidden="true">' + (i ? 'B' : 'A') + '</span><span class="c-copy"><strong>' + esc(r.label) + '</strong><small>' + esc(r.desc) + '</small></span></button>';
      }).join('') + '</div></div></div>';
  }

  function decisionView(day) {
    return '<div class="kicker"><span class="day-badge">DAY ' + dd(day.id) + '</span>' + esc(day.topic) + '</div>' +
      '<h1 class="q-title">' + esc(day.title) + '</h1>' +
      '<div class="say"><b>' + esc(day.speaker) + '</b><p>' + esc(day.body) + '</p></div>' +
      '<div class="choices">' + day.choices.map(function (c, i) {
        return '<button class="choice" data-choice="' + i + '"><span class="key" aria-hidden="true">' + (i ? 'B' : 'A') + '</span>' +
          '<span class="c-copy"><strong>' + esc(c.label) + '</strong><small>' + esc(c.desc) + '</small></span>' +
          '<span class="stamp" aria-hidden="true">결정!</span></button>';
      }).join('') + '</div>';
  }

  function eventView(day) {
    var memo = { 6: 2, 12: 7, 16: 9, 18: 10 }[day.id];
    var cause = state.history.find(function (h) { return h.day === memo; });
    return '<div class="kicker event"><span class="day-badge hot">DAY ' + dd(day.id) + '</span>돌발 사건</div>' +
      '<h1 class="q-title">' + esc(day.title) + '</h1>' +
      '<div class="say"><b>' + esc(day.speaker) + '</b><p>' + esc(day.body) + '</p></div>' +
      (cause ? '<div class="memo">📌 기억나요? <b>DAY ' + cause.day + '</b>에 <b>“' + esc(cause.label) + '”</b>을(를) 골랐어요.</div>' : '') +
      '<button class="flip-card" id="event-open"><span class="flip-mark" aria-hidden="true">⚡</span><b>결과 카드 뒤집기</b><small>무슨 일이 생겼을까요?</small></button>';
  }

  function deltaChips(delta) {
    var out = delta.map(function (v, i) {
      if (!v) return '';
      return '<span class="chip ' + (v > 0 ? 'up' : 'down') + '" style="--c:' + D.STATS[i].color + '"><i class="stat-icon ' + D.STATS[i].key + '"></i>' + D.STATS[i].short + ' ' + sign(v) + '</span>';
    }).join('');
    return out || '<span class="chip none">변화 없음</span>';
  }

  function resultView(day, p, si) {
    var isEvent = p.kind === 'event';
    var html = '<div class="kicker ' + (isEvent ? 'event' : '') + '"><span class="day-badge ' + (isEvent ? 'hot' : '') + '">DAY ' + dd(day.id) + '</span>' + (isEvent ? '돌발 사건의 결과' : '오늘의 결과') + '</div>';
    if (isEvent) {
      // 앞에서 본 소식은 한 줄로 접고, 지금 소식만 크게 보여 줘요
      html += '<div class="parts">' + p.parts.slice(0, si.step).map(function (part, i) {
        var c = state.history.find(function (h) { return h.day === part.link; });
        if (i < si.step - 1) {
          return '<div class="part mini ' + (part.bad ? 'bad' : '') + '"><b>' + (part.bad ? '⚠️ ' : '✓ ') + esc(part.headline) + '</b><span class="chips">' + deltaChips(part.delta) + '</span></div>';
        }
        return '<div class="part now ' + (part.bad ? 'bad' : '') + '">' +
          (c ? '<small>📌 DAY ' + c.day + ' “' + esc(c.label) + '”의 결과</small>' : '') +
          '<b>' + esc(part.headline) + '</b><p>' + esc(part.text) + '</p><div class="chips big">' + deltaChips(part.delta) + '</div></div>';
      }).join('') + '</div>';
      if (!si.final) {
        return html + '<button class="big-btn hot" id="more">다음 소식 보기 ▶ <small class="count">' + si.step + ' / ' + si.n + '</small></button>';
      }
    } else {
      html += '<p class="picked">선택: ' + esc(p.label) + '</p><h1 class="r-title">' + esc(p.headline) + '</h1><p class="body-text">' + esc(p.text) + '</p>' +
        '<div class="chips big">' + deltaChips(p.parts[0].delta) + '</div>';
      var ch = day.choices && day.choices[p.choice];
      if (ch && ch.flag) html += '<div class="memo later">⏳ 이 선택의 결과는 며칠 뒤에 다시 찾아와요.</div>';
    }
    if (!p.crisis && !p.passives.length && (!isEvent || si.n === 1)) html += ledger(p);
    if (p.passives.length) {
      html += '<div class="passives"><b>⚠️ 가게 상태</b>' + p.passives.map(function (x) { return '<span class="ps">' + esc(x.text) + ' ' + deltaChips(x.delta) + '</span>'; }).join('') + '</div>';
    }
    if (p.crisis) {
      var r = p.rescue && E.RESCUE.find(function (x) { return x.id === p.rescue; });
      html += r ? '<div class="crisis-line done">🏦 긴급 회의 결정: ' + esc(r.label) + '<span class="chips">' + deltaChips(r.delta) + '</span></div>'
        : '<div class="crisis-line">💸 자금이 바닥났어요! 왼쪽 긴급 회의에서 방법을 골라 주세요.</div>';
    }
    var ready = E.canAdvance(state);
    html += '<button class="big-btn" id="next" ' + (ready ? '' : 'disabled') + '>' + (state.day === 19 ? '이사회 열기 💰' : '다음 날로 ▶') + '</button>';
    return html;
  }

  // 하루 정산: 네 가지 점수가 오늘 어떻게 바뀌었는지 한눈에
  function ledger(p) {
    return '<div class="ledger"><b>📒 하루 정산</b><div class="ledger-grid">' + D.STATS.map(function (st, i) {
      var a = p.before[i], z = p.after[i], d = z - a;
      return '<div class="lg-row"><i class="stat-icon ' + st.key + '" aria-hidden="true"></i><span class="lg-name">' + st.short + '</span>' +
        '<span class="lg-bar" style="--c:' + st.color + '"><i style="width:' + z * 10 + '%"></i></span>' +
        '<span class="lg-num ' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + a + ' → ' + z + '</span></div>';
    }).join('') + '</div></div>';
  }

  function salesCard(p) {
    var f = (p.dayAfter || p.after)[0] - p.before[0];
    var faces = Math.min(14, Math.max(2, Math.round(p.customers / 5)));
    var people = '';
    for (var i = 0; i < faces; i++) people += '<span class="guest" style="--i:' + i + '">' + ['🧑', '👩', '👦', '👧', '👨', '👵', '🧓'][i % 7] + '</span>';
    return '<div class="sales ' + (f > 0 ? 'up' : f < 0 ? 'down' : '') + '">' +
      '<div class="sales-top"><span>🧾 오늘 온 손님</span><b><span id="count">' + p.customers + '</span>명</b></div>' +
      '<div class="guests" aria-hidden="true">' + people + '</div>' +
      '<div class="sales-money">' + (f > 0 ? '💰 경영 자금이 ' + f + ' 늘었어요' : f < 0 ? '💸 경영 자금이 ' + (-f) + ' 줄었어요' : '🪙 경영 자금은 그대로예요') + '</div></div>';
  }

  function bindDecision(day) {
    if (day.kind === 'event') { $('#event-open').onclick = function () { choose(0); }; return; }
    $$('[data-choice]').forEach(function (b) { b.onclick = function () { choose(Number(b.dataset.choice)); }; });
  }
  function choose(i) {
    if (busy || !state || state.pending || state.day > 19) return;
    busy = true;
    var day = E.getDay(state), btn = $('[data-choice="' + i + '"]');
    var go = function () {
      var before = state.scores.slice();
      state = E.resolve(state, i);
      save();
      reveal = 1;
      var p = state.pending, si = stepInfo(p);
      var bad = p.parts[0].bad || (si.final && p.crisis);
      sfx(bad ? 'bad' : day.kind === 'event' ? 'event' : 'coin');
      renderDay(before);
      if (bad) shake();
      if (si.final && !motion) countUp();
      announce(p.parts[0].headline);
    };
    var flip = $('#event-open');
    if (flip) { flip.classList.add('flipping'); sfx('pick'); }
    if (btn) { btn.classList.add('picked'); $$('.choice').forEach(function (b) { if (b !== btn) b.classList.add('dim'); }); sfx('stamp'); }
    if (motion) go(); else setTimeout(go, day.kind === 'event' ? 150 : 520);
  }
  function countUp() {
    var el = $('#count'); if (!el) return;
    var target = Number(el.textContent), t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / 900);
      el.textContent = Math.round(target * p);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  function animateMeters(from, to) {
    to.forEach(function (v, i) {
      var diff = v - from[i];
      if (!diff) return;
      var m = $('.meter[data-stat="' + i + '"]'); if (!m) return;
      var bar = $('.bar i', m), val = $('.m-val', m);
      var apply = function () {
        bar.style.width = v * 10 + '%'; val.textContent = v;
        m.classList.toggle('low', v <= 2);
        m.setAttribute('aria-valuenow', v);
        m.classList.add(diff > 0 ? 'pulse-up' : 'pulse-down');
        var pop = document.createElement('span');
        pop.className = 'pop ' + (diff > 0 ? 'up' : 'down'); pop.textContent = sign(diff);
        m.appendChild(pop); setTimeout(function () { pop.remove(); }, 1500);
      };
      if (motion) { bar.style.width = v * 10 + '%'; val.textContent = v; m.classList.toggle('low', v <= 2); }
      else setTimeout(apply, 250 + i * 120);
    });
  }
  function shake() {
    if (motion) return;
    var sc = $('.scene'); if (!sc) return;
    sc.classList.remove('shake'); void sc.offsetWidth; sc.classList.add('shake');
  }
  function bindResult() {
    $$('[data-rescue]').forEach(function (b) {
      b.onclick = function () { rescueWith(b.dataset.rescue); };
    });
    var more = $('#more');
    if (more) more.onclick = nextNews;
    var n = $('#next');
    if (n) n.onclick = next;
  }
  function rescueWith(id) {
    if (!state || !state.pending || !state.pending.crisis || state.pending.rescue) return;
    var before = state.scores.slice();
    state = E.rescue(state, id); save(); sfx('coin');
    renderDay(before);
    if (!motion) countUp();
  }
  function nextNews() {
    var p = state && state.pending; if (!p) return;
    var shown = stepInfo(p).target.slice();
    reveal += 1;
    var si = stepInfo(p), part = p.parts[si.step - 1];
    var bad = part.bad || (si.final && p.crisis);
    sfx(bad ? 'bad' : 'event');
    renderDay(shown);
    if (bad) shake();
    if (si.final && !motion) countUp();
    announce(part.headline);
  }
  function next() {
    if (!state || !E.canAdvance(state)) return;
    state = E.advance(state); save(); sfx('pick'); render();
  }
  function preload(id) {
    var d = D.DAYS.find(function (x) { return x.id === id; });
    var src = d ? d.image : id === 20 ? '11-board' : null;
    if (src) { var im = new Image(); im.src = './assets/' + src + '.webp'; }
  }

  /* ---------- 20일째: 이사회 ---------- */
  function renderBudget() {
    busy = false;
    var avail = E.budget(state), left = E.reserve(state), used = avail - left;
    root.innerHTML = hud() +
      '<main class="stage budget">' +
      '<section class="panel ticket enter">' +
      '<div class="kicker"><span class="day-badge gold">DAY 20</span>이윤을 쓰는 날</div>' +
      '<h1 class="q-title">이윤 1억 원, 어디에 쓸까요?</h1>' +
      (state.loans ? '<p class="loan-note">🏦 빌린 돈 ' + E.money(state.loans * E.LOAN) + '을 먼저 갚아요. 쓸 수 있는 돈은 <b>' + E.money(avail) + '</b>이에요.</p>' : '<p class="loan-note">이윤은 번 돈에서 쓴 돈을 빼고 남은 돈이에요. 다 쓰지 않아도 돼요.</p>') +
      '<div class="plans">' + D.PLANS.map(function (p) {
        var on = state.plans.indexOf(p.id) >= 0;
        return '<button class="plan ' + (on ? 'on' : '') + '" data-plan="' + p.id + '" aria-pressed="' + on + '"><span class="p-icon" aria-hidden="true">' + p.icon + '</span><strong>' + esc(p.label) + '</strong><span class="p-cost">' + E.money(p.cost) + '</span><span class="p-tag">' + p.tag + '</span><span class="p-check" aria-hidden="true">✓</span></button>';
      }).join('') +
      '<div class="plan owner"><span class="p-icon" aria-hidden="true">👥</span><strong>소유자에게 나누기</strong>' +
      '<div class="stepper"><button id="o-minus" aria-label="1,000만 원 줄이기" ' + (state.owner ? '' : 'disabled') + '>−</button><output>' + E.money(state.owner) + '</output><button id="o-plus" aria-label="1,000만 원 늘리기" ' + (left >= 1000 ? '' : 'disabled') + '>+</button></div></div>' +
      '</div></section>' +
      '<aside class="budget-side">' +
      '<div class="frame mini">' + img('11-board') + '</div>' +
      '<div class="ticket summary">' +
      '<div class="sum-row"><span>쓸 돈</span><b>' + E.money(used) + '</b></div>' +
      '<div class="sum-row keep"><span>남겨 두기</span><b>' + E.money(left) + '</b></div>' +
      '<div class="money-bar" aria-hidden="true"><i style="width:' + (avail ? used / avail * 100 : 0) + '%"></i></div>' +
      '<button class="big-btn" id="finish">이사회 결정 완료 🔨</button>' +
      '<p class="tiny">결정의 효과는 경영 보고서에서 공개돼요.</p>' +
      '</div></aside></main>';
    bindHud();
    $$('[data-plan]').forEach(function (b) {
      b.onclick = function () {
        var nx = E.togglePlan(state, b.dataset.plan);
        if (nx === state) { toast('돈이 모자라요! 다른 계획을 빼 보세요.'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); sfx('bad'); return; }
        state = nx; save(); sfx(state.plans.indexOf(b.dataset.plan) >= 0 ? 'coin' : 'tick'); renderBudget();
        var again = $('[data-plan="' + b.dataset.plan + '"]'); if (again) again.focus();
      };
    });
    $('#o-minus').onclick = function () { state = E.setOwner(state, state.owner - 1000); save(); sfx('tick'); renderBudget(); $('#o-minus') && $('#o-minus').focus(); };
    $('#o-plus').onclick = function () { state = E.setOwner(state, state.owner + 1000); save(); sfx('tick'); renderBudget(); $('#o-plus') && $('#o-plus').focus(); };
    $('#finish').onclick = function () {
      state = E.finishBudget(state); save(); sfx('good'); reportTab = 'links'; renderReport(true);
    };
  }

  /* ---------- 21일째: 경영 보고 ---------- */
  var QUESTIONS = ['우리가 자유롭게 정한 것은 무엇인가요?', '우리 선택은 사람과 환경에 어떤 영향을 줬나요?', '돈도 벌고 책임도 지려면 어떻게 해야 할까요?'];
  function renderReport(fresh) {
    busy = false;
    var a = E.award(state), be = state.budgetEffect;
    var stars = ''; for (var i = 1; i <= 3; i++) stars += '<span class="star ' + (i <= a.stars ? 'on' : '') + '" style="--i:' + i + '">★</span>';
    root.innerHTML = hud(fresh && be ? be.before : null) +
      '<main class="stage report">' +
      '<section class="award ticket enter">' +
      '<div class="stars" aria-label="별 ' + a.stars + '개">' + stars + '</div>' +
      '<p class="award-small">' + esc(state.name) + '의 21일</p>' +
      '<h1 class="award-title">' + esc(a.title) + '</h1>' +
      '<p class="award-why">' + esc(a.why) + ' · 총점 ' + a.total + ' / 40</p>' +
      '<div class="board-style">🔨 ' + esc(a.board) + '</div>' +
      (be ? '<div class="be"><b>이사회 결정의 효과</b>' + (be.lines.length ? be.lines.map(function (l) { return '<div class="be-row"><span>' + esc(l.label) + '</span><span class="chips">' + deltaChips(l.delta) + '</span></div>'; }).join('') : '<p class="tiny">아무 계획도 고르지 않았어요.</p>') + '</div>' : '') +
      (state.crises ? '<p class="tiny">💸 자금 위기를 ' + state.crises + '번 넘겼어요.</p>' : '') +
      '</section>' +
      '<section class="panel ticket report-panel">' +
      '<div class="tabs" role="tablist">' +
      tabBtn('links', '🔗 돌아온 선택') + tabBtn('think', '✏️ 모둠 돌아보기') + tabBtn('log', '📒 전체 기록') +
      '</div><div class="tab-body" id="tab-body">' + tabBody() + '</div>' +
      '<div class="report-actions"><button class="big-btn small" id="dl">보고서 저장</button><button class="soft-btn" id="print">인쇄</button><button class="link-btn" id="again">다시 도전</button></div>' +
      '</section></main>';
    bindHud();
    bindTabs();
    $('#dl').onclick = download;
    $('#print').onclick = function () { window.print(); };
    $('#again').onclick = function () { confirmNew(state.name); };
    if (fresh && be) animateMeters(be.before, state.scores);
    if (fresh && !motion) confetti();
  }
  function tabBtn(id, label) { return '<button role="tab" class="tab ' + (reportTab === id ? 'on' : '') + '" aria-selected="' + (reportTab === id) + '" data-tab="' + id + '">' + label + '</button>'; }
  function tabBody() {
    if (reportTab === 'links') {
      var L = E.links(state);
      return '<p class="tab-lead">며칠 전의 선택이 이렇게 돌아왔어요.</p><div class="links">' + L.map(function (l) {
        return '<div class="link ' + (l.bad ? 'bad' : '') + '"><div class="cause"><small>DAY ' + l.causeDay + '</small>' + esc(l.cause) + '</div><span class="arrow" aria-hidden="true">➜</span><div class="effect"><small>DAY ' + l.effectDay + '</small>' + esc(l.effect) + '<span class="chips">' + deltaChips(l.delta) + '</span></div></div>';
      }).join('') + '</div>';
    }
    if (reportTab === 'think') {
      return '<div class="thinks">' + QUESTIONS.map(function (q, i) {
        return '<label class="think"><span>' + (i + 1) + '. ' + q + '</span><textarea data-ref="' + i + '" maxlength="600" placeholder="모둠 생각을 적어 보세요">' + esc(state.reflections[i]) + '</textarea></label>';
      }).join('') + '</div>';
    }
    return '<ol class="log">' + state.history.map(function (r) {
      var d = r.after.map(function (v, i) { return v - r.before[i]; });
      return '<li><small>DAY ' + r.day + (r.kind === 'event' ? ' ⚡' : '') + '</small><b>' + esc(r.kind === 'event' ? r.headline : r.label) + '</b><span class="chips">' + deltaChips(d) + '</span></li>';
    }).join('') + '</ol>';
  }
  function bindTabs() {
    $$('[data-tab]').forEach(function (b) {
      b.onclick = function () {
        reportTab = b.dataset.tab; sfx('tick');
        $$('[data-tab]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
        $('#tab-body').innerHTML = tabBody(); bindRefs();
      };
    });
    bindRefs();
  }
  function bindRefs() {
    $$('[data-ref]').forEach(function (t) {
      t.oninput = function () { state.reflections[Number(t.dataset.ref)] = t.value; save(); };
    });
  }
  function reportText() {
    var a = E.award(state), lines = [];
    lines.push(state.name + ' · 21일 경영 보고서', '');
    lines.push('칭호: ' + a.title + ' (' + '★'.repeat(a.stars) + ', 총점 ' + a.total + '/40)', '이사회: ' + a.board, '');
    lines.push('[최종 지표]');
    D.STATS.forEach(function (s, i) { lines.push(s.name + ': ' + state.scores[i] + ' / 10'); });
    lines.push('', '[이윤 사용]');
    D.PLANS.forEach(function (p) { if (state.plans.indexOf(p.id) >= 0) lines.push(p.label + ': ' + E.money(p.cost)); });
    lines.push('소유자에게 나누기: ' + E.money(state.owner), '남겨 두기: ' + E.money(E.reserve(state)));
    if (state.loans) lines.push('빌린 돈 갚기: ' + E.money(state.loans * E.LOAN));
    lines.push('', '[돌아온 선택]');
    E.links(state).forEach(function (l) { lines.push('DAY ' + l.causeDay + ' ' + l.cause + ' → DAY ' + l.effectDay + ' ' + l.effect); });
    lines.push('', '[모둠 돌아보기]');
    QUESTIONS.forEach(function (q, i) { lines.push((i + 1) + '. ' + q, state.reflections[i] || '(아직 안 씀)', ''); });
    lines.push('[전체 기록]');
    state.history.forEach(function (r) {
      lines.push('DAY ' + r.day + ' · ' + r.title + ' → ' + (r.kind === 'event' ? r.parts.map(function (p) { return p.headline; }).join(' / ') : r.label) +
        ' (' + D.STATS.map(function (s, i) { return s.short + ' ' + r.before[i] + '→' + r.after[i]; }).join(', ') + ')');
    });
    return lines.join('\n');
  }
  function download() {
    var blob = new Blob(['﻿' + reportText()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = state.name.replace(/[\\/:*?"<>|]/g, '') + '-경영보고서.txt'; a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('보고서를 저장했어요'); sfx('coin');
  }

  function confetti() {
    var cv = document.createElement('canvas'); cv.className = 'confetti'; document.body.appendChild(cv);
    var w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), g = cv.getContext('2d');
    cv.width = w * dpr; cv.height = h * dpr; g.scale(dpr, dpr);
    var colors = ['#e2b33c', '#5b9bd5', '#e0707e', '#6dbb5a', '#ffffff'];
    var ps = []; for (var i = 0; i < 90; i++) ps.push({ x: w * (0.2 + Math.random() * 0.6), y: h * 0.3, vx: (Math.random() - 0.5) * 10, vy: -3 - Math.random() * 8, s: 4 + Math.random() * 6, r: Math.random() * 6, c: colors[i % 5] });
    var t0 = performance.now();
    (function step(t) {
      var e = t - t0; g.clearRect(0, 0, w, h);
      ps.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.r += 0.08; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - e / 2400); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); });
      if (e < 2400) requestAnimationFrame(step); else cv.remove();
    })(t0);
  }

  /* ---------- 도움말 ---------- */
  function openModal(title, body) {
    $('#modal-content').innerHTML = '<div class="modal-head"><h2 id="modal-title">' + title + '</h2><button class="tool" id="close-modal" aria-label="닫기">' + ICON.close + '</button></div>' + body;
    $('#close-modal').onclick = function () { modal.close(); };
    if (!modal.open) modal.showModal();
  }
  function showHelp() {
    openModal('도움말', '<ul class="help">' +
      '<li><b>매일 카드 한 장을 골라요.</b> 모든 선택에는 얻는 것과 잃는 것이 있어요.</li>' +
      '<li><b>⚡ 돌발 사건</b>에서 며칠 전 선택의 결과가 돌아와요.</li>' +
      '<li><b>자금이 0 아래로</b> 내려가면 긴급 회의를 열어요.</li>' +
      '<li><b>💰 20일째</b>에는 이윤 1억 원을 어디에 쓸지 정해요.</li>' +
      '</ul><div class="help-stats">' + D.STATS.map(function (s) { return '<div><i class="stat-icon ' + s.key + '"></i><b>' + s.name + '</b><span>' + s.text + '</span></div>'; }).join('') + '</div>' +
      '<div class="settings"><label>배경음악 크기 <input type="range" id="vol" min="0" max="60" value="' + Math.round(volume * 100) + '"></label>' +
      '<label class="check"><input type="checkbox" id="motion" ' + (motion ? 'checked' : '') + '> 움직임 줄이기</label></div>' +
      '<p class="tiny">기록은 이 브라우저에 자동 저장돼요. 다른 기기와는 이어지지 않아요.</p>');
    $('#vol').oninput = function (e) { volume = Number(e.target.value) / 100; saveSettings(); if (sound && audioOn) fade(volume, 120); };
    $('#motion').onchange = function (e) { motion = e.target.checked; document.documentElement.classList.toggle('reduce-motion', motion); saveSettings(); };
  }

  /* ---------- 키보드·기타 ---------- */
  document.addEventListener('keydown', function (e) {
    if (modal.open || screen !== 'game' || !state || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var p = state.pending;
    if (state.day <= 19 && !p && (e.key === '1' || e.key === '2')) {
      var d = E.getDay(state);
      if (d.kind !== 'event') { e.preventDefault(); choose(Number(e.key) - 1); }
      return;
    }
    if (p && p.crisis && !p.rescue && stepInfo(p).final && (e.key === '1' || e.key === '2')) {
      e.preventDefault(); rescueWith(E.RESCUE[Number(e.key) - 1].id); return;
    }
    // Enter: 다음 소식 / 다음 날 (버튼에 초점이 있을 때는 버튼이 알아서 처리해요)
    if (e.key === 'Enter' && tag !== 'BUTTON') {
      var more = $('#more'), nx = $('#next');
      if (more) { e.preventDefault(); nextNews(); }
      else if (nx && !nx.disabled) { e.preventDefault(); next(); }
    }
  });
  modal.addEventListener('click', function (e) {
    if (e.target !== modal) return;
    var r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { save(); stopMusic(); } else startMusic(); });
  window.addEventListener('pagehide', save);
  // 게임 화면(1366×650)을 창 크기에 맞춰 통째로 키우거나 줄여요. 큰 모니터에서도 크롬북과 같은 모양으로 보여요.
  function fitStage() {
    var sc = Math.min(window.innerWidth / 1366, window.innerHeight / 650);
    document.documentElement.style.setProperty('--s', String(Math.max(0.3, sc)));
  }
  window.addEventListener('resize', fitStage);
  fitStage();
  document.documentElement.classList.toggle('reduce-motion', motion);
  renderHome();
})();
