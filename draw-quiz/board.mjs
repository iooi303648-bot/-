// 그림판. 그림은 '한 일' 목록으로 기억해요. 모든 기기가 같은 목록을 차례로 따라 그려서 똑같이 보여요.
//  [0, 색, 굵기, x, y, dx, dy, …]  선        [1, 색, x, y]  채우기
//  [2]  모두 지우기                            [3]  되돌리기
//  [4, 색, 굵기, x, y, dx, dy, …]  앞 선에 이어지는 선 (긴 선을 나눠 보낼 때)
export const W = 760, H = 440;
const SCALE = 2;       // 기기마다 같은 크기의 그림을 써야 채우기 결과도 같아요
export const COLORS = ["#1d1d1f", "#ffffff", "#8c929b", "#e5383b", "#f48c06", "#ffd60a", "#55a630", "#1b7f79", "#4cc9f0", "#2f5fd0", "#7b4bc4", "#f78fb3", "#8a5a34", "#ffd9b8"];
export const SIZES = [4, 9, 18, 34];

// 되돌리기를 계산해서 실제로 그릴 것만 남겨요
export function effective(ops) {
  const out = [];
  for (const op of ops) {
    if (op[0] === 3) {
      while (out.length && out[out.length - 1][0] === 4) out.pop();
      out.pop();
    } else out.push(op);
  }
  let from = 0;
  out.forEach((op, i) => { if (op[0] === 2) from = i + 1; });
  return out.slice(from);
}

export function createBoard(canvas) {
  canvas.width = W * SCALE; canvas.height = H * SCALE;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.lineCap = g.lineJoin = "round";
  let ops = [];
  const wipe = () => { g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height); };
  wipe();

  // op의 from번째 점부터 그려요 (점 번호). 부드럽게 중간점을 이어요.
  function stroke(op, from = 0) {
    const pts = [];
    let x = op[3], y = op[4];
    pts.push([x, y]);
    for (let i = 5; i + 1 < op.length; i += 2) { x += op[i]; y += op[i + 1]; pts.push([x, y]); }
    g.strokeStyle = g.fillStyle = COLORS[op[1]] || "#000";
    g.lineWidth = op[2] * SCALE;
    if (from === 0) { g.beginPath(); g.arc(pts[0][0] * SCALE, pts[0][1] * SCALE, (op[2] * SCALE) / 2, 0, Math.PI * 2); g.fill(); }
    for (let i = Math.max(1, from); i < pts.length; i++) {
      const [ax, ay] = pts[Math.max(0, i - 2)], [bx, by] = pts[i - 1], [cx, cy] = pts[i];
      g.beginPath();
      g.moveTo(((i > 1 ? (ax + bx) / 2 : bx)) * SCALE, ((i > 1 ? (ay + by) / 2 : by)) * SCALE);
      g.quadraticCurveTo(bx * SCALE, by * SCALE, ((bx + cx) / 2) * SCALE, ((by + cy) / 2) * SCALE);
      g.lineTo(cx * SCALE, cy * SCALE);
      g.stroke();
    }
    return pts.length;
  }
  function fill(op) {
    const cw = canvas.width, ch = canvas.height;
    const sx = Math.max(0, Math.min(cw - 1, Math.round(op[2] * SCALE))), sy = Math.max(0, Math.min(ch - 1, Math.round(op[3] * SCALE)));
    const img = g.getImageData(0, 0, cw, ch), px = new Uint32Array(img.data.buffer), d = img.data;
    const c = parseInt(COLORS[op[1]].slice(1), 16);
    const R = c >> 16, G = (c >> 8) & 255, B = c & 255;
    const next = ((255 << 24) | (B << 16) | (G << 8) | R) >>> 0;
    const k0 = (sy * cw + sx) * 4, r0 = d[k0], g0 = d[k0 + 1], b0 = d[k0 + 2];
    if (px[sy * cw + sx] === next) return;
    const seen = new Uint8Array(cw * ch);
    const same = (i) => { if (seen[i]) return false; const k = i * 4; return Math.abs(d[k] - r0) + Math.abs(d[k + 1] - g0) + Math.abs(d[k + 2] - b0) < 200; };
    const stack = [sy * cw + sx];
    while (stack.length) {
      let i = stack.pop();
      if (!same(i)) continue;
      const y = Math.floor(i / cw), rowStart = y * cw, rowEnd = rowStart + cw - 1;
      while (i > rowStart && same(i - 1)) i--;
      let up = false, down = false;
      for (; i <= rowEnd && same(i); i++) {
        seen[i] = 1; px[i] = next;
        if (y > 0) { const s = same(i - cw); if (s && !up) stack.push(i - cw); up = s; }
        if (y < ch - 1) { const s = same(i + cw); if (s && !down) stack.push(i + cw); down = s; }
      }
    }
    g.putImageData(img, 0, 0);
  }
  const drawOp = (op) => { if (op[0] === 0 || op[0] === 4) stroke(op); else if (op[0] === 1) fill(op); };
  const redraw = () => { wipe(); effective(ops).forEach(drawOp); };

  return {
    canvas,
    get ops() { return ops; },
    clear() { ops = []; wipe(); },
    push(op) { ops.push(op); if (op[0] === 3) redraw(); else if (op[0] === 2) wipe(); else drawOp(op); },
    // 마지막 선에 점을 더 이어요
    extend(op, fromPoint) { stroke(op, fromPoint); },
    // 받은 목록에 맞추기: 앞부분이 같으면 달라진 곳만 그려요
    sync(next) {
      const last = ops.length - 1;
      if (next.length >= ops.length && (last < 0 || (next[last][0] === ops[last][0] && next[last].length >= ops[last].length))) {
        if (last >= 0 && next[last].length > ops[last].length) stroke(next[last], Math.floor((ops[last].length - 3) / 2));
        const fresh = next.slice(ops.length);
        ops = next.map((o) => o.slice());
        if (fresh.some((o) => o[0] === 3)) redraw();
        else fresh.forEach((o) => (o[0] === 2 ? wipe() : drawOp(o)));
      } else { ops = next.map((o) => o.slice()); redraw(); }
    },
    isBlank: () => effective(ops).length === 0,
    thumb(w = 300) {
      const t = document.createElement("canvas"); t.width = w; t.height = Math.round((w * H) / W);
      const q = t.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(canvas, 0, 0, t.width, t.height);
      return t.toDataURL("image/png");
    },
  };
}

// 그리기 입력: 마우스, 손가락, 크롬북 펜
export function attachPen(canvas, { enabled, tool, onStart, onPoint, onEnd, onFill }) {
  let active = null, last = null, penSeenAt = 0;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * W), Math.round(((e.clientY - r.top) / r.height) * H)]; };
  const stop = (cancel) => { if (active === null) return; active = null; last = null; onEnd(cancel); };
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    if (!enabled() || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.pointerType === "pen") {
      penSeenAt = performance.now();
      if (active?.type === "touch") stop(true);      // 펜보다 손바닥이 먼저 닿았으면 그 선은 지워요
    } else if (e.pointerType === "touch" && penSeenAt && performance.now() - penSeenAt < 15000) return; // 펜을 쓰는 동안 손바닥은 무시
    if (active) return;
    e.preventDefault();
    const [x, y] = at(e), t = tool();
    if (t.fill && !(e.buttons & 32)) return onFill(x, y);
    active = { id: e.pointerId, type: e.pointerType };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* 없어도 그려져요 */ }
    last = [x, y];
    onStart(x, y, !!(e.buttons & 32));                // 펜 뒤쪽 지우개
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "pen") penSeenAt = performance.now();
    if (!active || e.pointerId !== active.id) return;
    if (!enabled()) return stop(false);
    const list = e.getCoalescedEvents?.() || [];
    for (const p of list.length ? list : [e]) {
      const [x, y] = at(p);
      if (Math.hypot(x - last[0], y - last[1]) < 2) continue;
      last = [x, y];
      onPoint(x, y);
    }
  });
  const up = (e) => { if (active && e.pointerId === active.id) stop(e.type === "pointercancel" && active.type === "touch"); };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  return { stop: () => stop(false) };
}

// ---------- 그림 보내기와 받기 ----------
const CHUNK = 1600;     // 조각 하나의 크기 (글자 수)
export const CHUNK_MAX = 60;
export function createSender(put) {
  let key = null, chunks = [[]], dirty = new Set(), timer = null, size = 2;
  const flush = () => {
    timer = null;
    for (const i of dirty) put(i, { k: key, ops: chunks[i] });
    dirty.clear();
  };
  const mark = () => { dirty.add(chunks.length - 1); if (!timer) timer = setTimeout(flush, 180); };
  return {
    begin(k) { clearTimeout(timer); timer = null; dirty.clear(); key = k; chunks = [[]]; size = 2; dirty.add(0); flush(); },
    // 다시 들어왔을 때 받은 조각부터 이어서
    resume(k, got) { key = k; chunks = got.length ? got : [[]]; size = JSON.stringify(chunks[chunks.length - 1]).length; },
    // op는 그리는 동안 늘어나는 배열이에요. 조각이 꽉 차면 다음 조각으로 넘겨요.
    add(op) { if (size > CHUNK && chunks.length < CHUNK_MAX) { chunks.push([]); size = 2; } chunks[chunks.length - 1].push(op); size += JSON.stringify(op).length + 1; mark(); },
    grew(chars) { size += chars; mark(); },
    get full() { return size > CHUNK && chunks.length < CHUNK_MAX; },
    get stuffed() { return chunks.length >= CHUNK_MAX && size > CHUNK * 2; },
    flush() { if (timer) { clearTimeout(timer); flush(); } },
  };
}
export function createReceiver(watch, onOps) {
  let key = null, parts = [], unsubs = [];
  const open = (i) => {
    if (i >= CHUNK_MAX || unsubs[i]) return;
    const mine = key;
    unsubs[i] = watch(i, (data) => {
      if (mine !== key || !data || data.k !== key) return;   // 지난 그림은 무시
      parts[i] = data.ops || [];
      if (parts[i].length) open(i + 1);
      const all = [];
      for (const p of parts) { if (!p) break; all.push(...p); }
      onOps(all);
    });
  };
  return {
    begin(k) { this.stop(); key = k; open(0); },
    stop() { unsubs.forEach((u) => u && u()); unsubs = []; parts = []; key = null; },
    get key() { return key; },
    get parts() { return parts.filter((p) => p && p.length); },
  };
}
