// 물감 숨바꼭질 — 3D 학교 맵, 말랑이 캐릭터, 움직이기, 색 뽑기
import * as THREE from "./vendor/three.module.min.js";

const rand = (() => { let k = 7; return () => { k = (Math.imul(k, 1664525) + 1013904223) >>> 0; return k / 4294967296; }; })();
const hexOf = (c) => "#" + c.toString(16).padStart(6, "0");

// ---------- 그림 재료 (캔버스로 직접 그려요) ----------
// 만든 순서대로 번호를 붙여요. 모든 기기에서 같은 순서로 만들어서, 무늬를 번호로 주고받을 수 있어요.
const REG = [];
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d");
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = 2;
  const data = g.getImageData(0, 0, w, h).data;
  // uv 자리의 색 (색 뽑기용)
  tex.userData.sample = (u, v) => {
    const uu = ((u * tex.repeat.x) % 1 + 1) % 1, vv = ((v * tex.repeat.y) % 1 + 1) % 1;
    const x = Math.min(w - 1, Math.floor(uu * w)), y = Math.min(h - 1, Math.floor((1 - vv) * h));
    const i = (y * w + x) * 4;
    return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
  };
  // 반복 없이 그대로 (무늬 복사용)
  tex.userData.raw = (u, v) => {
    const uu = (u % 1 + 1) % 1, vv = (v % 1 + 1) % 1;
    const x = Math.min(w - 1, Math.floor(uu * w)), y = Math.min(h - 1, Math.floor((1 - vv) * h));
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  tex.userData.id = REG.length;
  REG.push(tex);
  return tex;
}
// 밝은 회색 무늬: 물건 색과 곱해서 질감만 더해요
const noiseTex = (draw) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); draw(g, w, h); });
const shade = (g, v, a = 1) => { g.fillStyle = `rgba(${v},${v},${v},${a})`; };
let DETAIL = null;
function makeDetail() {
  if (DETAIL) return DETAIL;
  DETAIL = {
    plain: noiseTex((g, w, h) => { for (let i = 0; i < 900; i++) { shade(g, 215 + Math.floor(rand() * 40)); g.fillRect(rand() * w, rand() * h, 2, 2); } }),
    plaster: noiseTex((g, w, h) => {
      for (let i = 0; i < 1600; i++) { shade(g, 232 + Math.floor(rand() * 23)); g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
      for (let i = 0; i < 6; i++) { shade(g, 215, 0.3); g.beginPath(); g.arc(rand() * w, rand() * h, 6 + rand() * 14, 0, Math.PI * 2); g.fill(); }
    }),
    wood: noiseTex((g, w, h) => {
      for (let y = 0; y < h; y++) { const v = 205 + Math.floor(25 * Math.sin(y * 0.45 + Math.sin(y * 0.07) * 3) + rand() * 18); shade(g, Math.min(255, v)); g.fillRect(0, y, w, 1); }
      for (let i = 0; i < 4; i++) { shade(g, 150, 0.5); g.beginPath(); g.ellipse(rand() * w, rand() * h, 6, 2.5, 0, 0, Math.PI * 2); g.fill(); }
      shade(g, 160); for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1);
    }),
    metal: noiseTex((g, w, h) => {
      for (let x = 0; x < w; x++) { shade(g, 225 + Math.floor(rand() * 25)); g.fillRect(x, 0, 1, h); }
      shade(g, 150); for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h);
      shade(g, 170); for (let x = 16; x < w; x += 64) for (let k = 0; k < 4; k++) g.fillRect(x, 14 + k * 5, 30, 2);
      shade(g, 120); for (let x = 50; x < w; x += 64) g.fillRect(x, 60, 4, 10);
    }),
    fabric: noiseTex((g, w, h) => {
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { shade(g, ((x + y) / 2) % 2 ? 228 : 246); g.fillRect(x, y, 2, 2); }
      for (let i = 0; i < 300; i++) { shade(g, 205); g.fillRect(rand() * w, rand() * h, 1, 1); }
    }),
    leaf: noiseTex((g, w, h) => {
      for (let i = 0; i < 220; i++) { shade(g, 150 + Math.floor(rand() * 105)); g.beginPath(); g.ellipse(rand() * w, rand() * h, 3 + rand() * 6, 2 + rand() * 3, rand() * 3, 0, Math.PI * 2); g.fill(); }
    }),
  };
  for (const t of Object.values(DETAIL)) t.magFilter = THREE.LinearFilter;
  return DETAIL;
}
// 무늬 조각 만들기 (몸에 입히는 그림). paint: 숫자(한 가지 색) 또는 { t, u, v, s, c }
const patchCache = new Map();
export function paintKey(p) { return typeof p === "number" ? String(p) : `${p.t}|${p.u}|${p.v}|${p.s}|${p.c}`; }
export function paintCanvas(p) {
  const key = paintKey(p);
  if (patchCache.has(key)) return patchCache.get(key);
  const N = 48, cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  let sum = [0, 0, 0];
  if (typeof p === "number" || !REG[p.t]) {
    const hexv = typeof p === "number" ? p : 0xffffff;
    g.fillStyle = "#" + hexv.toString(16).padStart(6, "0"); g.fillRect(0, 0, N, N);
    sum = [(hexv >> 16) & 255, (hexv >> 8) & 255, hexv & 255].map((x) => x * N * N);
  } else {
    const img = g.createImageData(N, N), tex = REG[p.t];
    const tr = (p.c >> 16) & 255, tg = (p.c >> 8) & 255, tb = p.c & 255;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [r, gg, b] = tex.userData.raw(p.u - p.s / 2 + (p.s * x) / N, p.v + p.s / 2 - (p.s * y) / N);
      const i = (y * N + x) * 4;
      img.data[i] = (r * tr) / 255; img.data[i + 1] = (gg * tg) / 255; img.data[i + 2] = (b * tb) / 255; img.data[i + 3] = 255;
      sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2];
    }
    g.putImageData(img, 0, 0);
  }
  const avg = sum.map((x) => Math.round(x / (N * N)));
  const out = { canvas: cv, avg: (avg[0] << 16) | (avg[1] << 8) | avg[2], url: null };
  patchCache.set(key, out);
  return out;
}
export const paintAverage = (p) => paintCanvas(p).avg;
export function paintURL(p) { const x = paintCanvas(p); if (!x.url) x.url = x.canvas.toDataURL(); return x.url; }
const PAPER = ["#f4d35e", "#ee964b", "#f95738", "#7bc950", "#4ea8de", "#b388eb", "#ff8fab", "#ffffff"];
const TEX = {
  wood: (rep) => canvasTex(64, 64, (g, w, h) => {
    const tones = ["#c99a62", "#bd8b55", "#d4a76f", "#c4935c"];
    for (let i = 0; i < 4; i++) { g.fillStyle = tones[i]; g.fillRect(0, i * 16, w, 16); }
    g.fillStyle = "#9c7040"; for (let i = 0; i < 4; i++) { g.fillRect(0, i * 16 + 15, w, 1); g.fillRect((i * 23) % 64, i * 16, 1, 16); }
  }, rep),
  tiles: (rep) => canvasTex(32, 32, (g) => {
    g.fillStyle = "#e9e4d6"; g.fillRect(0, 0, 32, 32);
    g.fillStyle = "#cfd8c8"; g.fillRect(0, 0, 16, 16); g.fillRect(16, 16, 16, 16);
    g.fillStyle = "#b9b4a6"; g.fillRect(0, 15, 32, 1); g.fillRect(15, 0, 1, 32); g.fillRect(0, 31, 32, 1); g.fillRect(31, 0, 1, 32);
  }, rep),
  grass: (rep) => canvasTex(64, 64, (g) => {
    g.fillStyle = "#6fae4f"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) { g.fillStyle = ["#5f9d42", "#80bd5c", "#679f47", "#8cc866"][i % 4]; g.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 1, 2 + Math.floor(rand() * 3)); }
  }, rep),
  sand: (rep) => canvasTex(64, 64, (g) => {
    g.fillStyle = "#dcbf86"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 200; i++) { g.fillStyle = ["#cdae74", "#e8cf9a", "#c9a56b"][i % 3]; g.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 2, 1); }
  }, rep),
  dirt: (rep) => canvasTex(64, 64, (g) => {
    g.fillStyle = "#c98f5e"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 180; i++) { g.fillStyle = ["#b97f50", "#d69f6e", "#bd8657"][i % 3]; g.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 2, 2); }
  }, rep),
  board: () => canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = "#2f5d4a"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e9efe9"; g.lineWidth = 2; g.font = "bold 18px sans-serif"; g.fillStyle = "#e9efe9";
    g.fillText("오늘의 할 일", 14, 26); g.fillText("3 + 4 = 7", 14, 56);
    g.beginPath(); g.arc(190, 48, 22, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#f4d35e"; g.fillText("★", 120, 80); g.fillStyle = "#ff8fab"; g.fillRect(150, 74, 60, 4);
  }),
  cork: () => canvasTex(128, 64, (g, w, h) => {
    g.fillStyle = "#b98b5a"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = "#a77a4b"; g.fillRect(rand() * w, rand() * h, 1, 1); }
    for (let i = 0; i < 9; i++) { g.fillStyle = PAPER[i % PAPER.length]; g.fillRect(6 + (i % 5) * 24 + rand() * 4, 6 + Math.floor(i / 5) * 30 + rand() * 4, 18, 22); }
  }),
  books: (rep) => canvasTex(64, 32, (g, w, h) => {
    g.fillStyle = "#6b4a2c"; g.fillRect(0, 0, w, h);
    let x = 0;
    while (x < w) { const bw = 3 + Math.floor(rand() * 4); g.fillStyle = PAPER[Math.floor(rand() * PAPER.length)]; g.fillRect(x, 3 + Math.floor(rand() * 5), bw - 1, h - 3); x += bw; }
  }, rep),
  rug: () => canvasTex(128, 128, (g, w, h) => {
    ["#c0392b", "#f4d35e", "#2e86ab", "#f6f1e3", "#7bc950"].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 12, i * 12, w - i * 24, h - i * 24); });
  }),
  splat: (rep) => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#d9d4c7"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = PAPER[i % 7]; g.beginPath(); g.arc(rand() * w, rand() * h, 3 + rand() * 9, 0, Math.PI * 2); g.fill(); }
  }, rep),
  flowers: (rep) => canvasTex(64, 64, (g) => {
    g.fillStyle = "#4f8f3a"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 40; i++) { g.fillStyle = ["#ff5d8f", "#ffd23f", "#ffffff", "#ff8c42", "#b388eb"][i % 5]; g.fillRect(Math.floor(rand() * 62), Math.floor(rand() * 62), 3, 3); }
  }, rep),
  drawings: () => canvasTex(128, 48, (g, w, h) => {
    g.fillStyle = "#f6f1e3"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = "#ffffff"; g.fillRect(4 + i * 31, 4, 27, 40);
      g.fillStyle = PAPER[(i * 2) % 7]; g.beginPath(); g.arc(17 + i * 31, 20, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = PAPER[(i * 2 + 3) % 7]; g.fillRect(8 + i * 31, 32, 19, 6);
    }
  }),
  map: () => canvasTex(128, 80, (g, w, h) => {
    g.fillStyle = "#8ecae6"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#90be6d"; [[20, 20, 30, 22], [62, 14, 26, 30], [96, 40, 22, 20], [30, 50, 18, 18]].forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x, y, a / 2, b / 2, 0.4, 0, Math.PI * 2); g.fill(); });
    g.strokeStyle = "#6b4a2c"; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
  }),
  window: () => canvasTex(64, 64, (g) => {
    g.fillStyle = "#bfe3f2"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#e8f6fc"; g.fillRect(6, 6, 20, 52); g.fillRect(38, 6, 20, 52);
    g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(30, 0, 4, 64); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64);
  }),
  lockers: (rep) => canvasTex(32, 64, (g) => {
    g.fillStyle = "#4b7bbf"; g.fillRect(0, 0, 32, 64);
    g.fillStyle = "#3a659f"; g.fillRect(0, 0, 1, 64); g.fillRect(31, 0, 1, 64);
    for (let i = 0; i < 4; i++) g.fillRect(8, 6 + i * 4, 16, 2);
    g.fillStyle = "#d9dde3"; g.fillRect(24, 30, 3, 8);
  }, rep),
};

// ---------- 맵 ----------
export const BOUNDS = { x0: -30, x1: 30, z0: -17, z1: 31 };
export const SPAWN = { hider: { x: 0, z: 3 }, seeker: { x: 0, z: -4 } };

function buildMap(scene) {
  const colliders = [];
  const detail = makeDetail();
  const parts = {};      // 질감마다 하나로 합칠 상자들
  const textured = [];   // 그림이 있는 상자들
  const color = new THREE.Color();
  // 색으로 질감 고르기 (나무색은 나뭇결, 사물함 색은 철판 …)
  const WOOD = [0x8a5a3b, 0x9c6b3f, 0xd9b382, 0xcfa673, 0x6b4a2c, 0xa98467, 0x8b5a2b, 0xb8693d];
  const METAL = [0x4b7bbf, 0x3fa7a0, 0xf0b33a, 0xe76f51, 0xf4a261, 0x2a9d8f, 0x6a4c93, 0x7a7f86, 0xc5ccd3, 0xbfc7cf, 0x7a8f9e, 0x5b6470, 0x5c8f6d];
  const LEAF = [0x4f9a3f, 0x5ea94a, 0x3f8a34, 0x6bb553, 0x5c9e45];
  const FABRIC = [0xe07a5f, 0x3d85c6, 0x81b29a, 0xf2cc8f, 0xf95738, 0x4ea8de, 0xf4d35e, 0x7bc950];
  const WALL = [0xe7dcc7, 0xf1ece0, 0x9fb7a5];
  const matFor = (hex) => (WALL.includes(hex) ? "plaster" : WOOD.includes(hex) ? "wood" : METAL.includes(hex) ? "metal" : LEAF.includes(hex) ? "leaf" : FABRIC.includes(hex) ? "fabric" : "plain");
  const addGeo = (geo, hex, mat = matFor(hex)) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    color.setHex(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const P = g.attributes.position, Nn = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b;
      // 1m마다 무늬 한 장 (세상 좌표로 붙여서 어디서나 크기가 같아요)
      const ax = Math.abs(Nn.getX(i)), ay = Math.abs(Nn.getY(i)), az = Math.abs(Nn.getZ(i));
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (ax >= ay && ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
      else if (ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
      else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    (parts[mat] = parts[mat] || []).push(g);
  };
  // 상자: 가운데 x,z / 너비 w(x), 깊이 d(z), 높이 h, 바닥 y
  const box = (x, z, w, d, h, hex, { y = 0, solid = true } = {}) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y + h / 2, z);
    addGeo(geo, hex);
    if (solid) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h });
  };
  const texBox = (x, z, w, d, h, tex, { y = 0, solid = true, side = null } = {}) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.mpu = Math.max(w, d, h) / Math.max(tex.repeat.x, tex.repeat.y); // 무늬 한 장이 몇 m
    mesh.position.set(x, y + h / 2, z);
    scene.add(mesh);
    textured.push(mesh);
    if (solid) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h });
    return mesh;
  };
  const cyl = (x, z, r, h, hex, { y = 0, solid = true, seg = 10 } = {}) => {
    const geo = new THREE.CylinderGeometry(r, r, h, seg);
    geo.translate(x, y + h / 2, z);
    addGeo(geo, hex);
    if (solid) colliders.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: y, y1: y + h });
  };
  const ball = (x, y, z, r, hex, { sx = 1, sy = 1, sz = 1, solid = false } = {}) => {
    const geo = new THREE.SphereGeometry(r, 12, 9);
    geo.scale(sx, sy, sz);
    geo.translate(x, y, z);
    addGeo(geo, hex);
    if (solid) colliders.push({ x0: x - r * sx, x1: x + r * sx, z0: z - r * sz, z1: z + r * sz, y0: y - r * sy, y1: y + r * sy });
  };

  const H = 3.2, T = 0.3;
  // 바닥
  texBox(0, 7, 60, 48, 0.02, TEX.grass([30, 24]), { y: -0.02, solid: false });
  texBox(-13, -11, 14, 10, 0.03, TEX.wood([7, 5]), { solid: false });       // 교실
  texBox(0, -11, 12, 10, 0.03, TEX.wood([6, 5]), { solid: false });         // 도서실
  texBox(13, -11, 14, 10, 0.03, TEX.splat([4, 3]), { solid: false });       // 미술실
  texBox(0, -4, 40, 4, 0.03, TEX.tiles([20, 2]), { solid: false });         // 복도
  texBox(0, 15, 26, 18, 0.03, TEX.dirt([8, 6]), { solid: false });          // 운동장
  texBox(21.5, 7, 7, 6, 0.25, TEX.sand([3, 3]), { solid: false });          // 모래밭 (낮아서 올라가요)
  colliders.push({ x0: 18, x1: 25, z0: 4, z1: 10, y0: 0, y1: 0.25 });

  // 벽 (문 자리는 비워요)
  const wallX = (z, x0, x1, gaps, hex) => {
    let x = x0;
    for (const [g0, g1] of [...gaps, [x1, x1]]) { if (g0 > x) box((x + g0) / 2, z, g0 - x, T, H, hex); box((g0 + g1) / 2, z, g1 - g0, T, 0.35, hex, { y: H - 0.35, solid: false }); x = g1; }
  };
  const wallZ = (x, z0, z1, gaps, hex) => {
    let z = z0;
    for (const [g0, g1] of [...gaps, [z1, z1]]) { if (g0 > z) box(x, (z + g0) / 2, T, g0 - z, H, hex); z = g1; }
  };
  const OUT = 0xe7dcc7, IN = 0xf1ece0;
  wallX(-16, -20, 20, [], OUT);
  wallZ(-20, -16, -2, [], OUT);
  wallZ(20, -16, -2, [], OUT);
  wallX(-2, -20, 20, [[-14.2, -11.8], [-1.2, 1.2], [11.8, 14.2]], OUT);   // 운동장 쪽 문 3개
  wallX(-6, -20, 20, [[-14, -12.2], [-0.9, 0.9], [12.2, 14]], IN);        // 교실 문
  wallZ(-6, -16, -6, [], IN);
  wallZ(6, -16, -6, [], IN);
  // 벽 아래 띠 (색 변화가 있어 숨기 좋아요)
  for (const [x, z, w, d] of [[-13, -15.8, 13.6, 0.1], [0, -15.8, 11.6, 0.1], [13, -15.8, 13.6, 0.1]]) box(x, z, w, d, 0.9, 0x9fb7a5, { solid: false });
  // 창문
  for (const x of [-17, -9, 9, 17]) texBox(x, -1.83, 2.4, 0.05, 1.4, TEX.window(), { y: 1.1, solid: false });
  for (const z of [-13, -9]) { texBox(-19.83, z, 0.05, 2.2, 1.4, TEX.window(), { y: 1.1, solid: false }); texBox(19.83, z, 0.05, 2.2, 1.4, TEX.window(), { y: 1.1, solid: false }); }

  // ---- 교실 (왼쪽) ----
  texBox(-13, -15.8, 5, 0.08, 1.6, TEX.board(), { y: 0.9, solid: false });
  box(-13, -14.2, 2.2, 0.8, 0.8, 0x8a5a3b);                         // 선생님 책상
  box(-13, -13.5, 0.5, 0.5, 0.48, 0x3f6e9e);                       // 선생님 의자
  const deskColors = [0xd9b382, 0xcfa673];
  for (const z of [-12, -10, -8]) for (const x of [-18, -16.4, -14, -12.4, -10, -8.4]) {
    // 책상: 상판은 위에만 막혀 있어서 웅크리면 밑으로 들어가요
    box(x, z, 1.2, 0.6, 0.06, deskColors[(x + z) & 1], { y: 0.7 });
    for (const [dx, dz] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]]) box(x + dx, z + dz, 0.05, 0.05, 0.7, 0x7a7f86, { solid: false });
    box(x, z + 0.6, 0.42, 0.4, 0.45, [0xe07a5f, 0x3d85c6, 0x81b29a, 0xf2cc8f][Math.abs(Math.round(x * 3 + z)) % 4]);
    box(x, z + 0.8, 0.42, 0.05, 0.5, 0x5b6470, { y: 0.45, solid: false });
  }
  for (let i = 0; i < 7; i++) box(-19.5, -15 + i * 0.62, 0.6, 0.58, 1.8, [0x4b7bbf, 0x3fa7a0, 0xf0b33a][i % 3]); // 사물함
  texBox(-6.25, -12, 0.08, 2.6, 1.3, TEX.cork(), { y: 1.0, solid: false });
  texBox(-6.25, -8.6, 0.08, 2.2, 1.4, TEX.map(), { y: 1.0, solid: false });
  box(-7, -15.4, 1.6, 0.4, 1.7, 0x9c6b3f);                         // 책장
  texBox(-7, -15.18, 1.5, 0.04, 1.5, TEX.books([1, 3]), { y: 0.1, solid: false });
  cyl(-19.3, -7, 0.28, 0.5, 0xb8693d); ball(-19.3, 0.9, -7, 0.42, 0x4f9a3f);   // 화분
  cyl(-7, -6.7, 0.25, 0.6, 0x5c8f6d);                               // 쓰레기통

  // 교실 소품: 책상 위 공책, 가방, 시계, 상자
  for (const [x, z] of [[-18, -12], [-12.4, -10], [-10, -8], [-16.4, -8]]) box(x + 0.2, z, 0.35, 0.25, 0.03, 0xffffff, { y: 0.76, solid: false });
  for (const [x, z, c] of [[-14, -11.4, 0xf95738], [-8.4, -9.4, 0x4ea8de], [-16.4, -7.4, 0xf4d35e]]) box(x, z, 0.36, 0.22, 0.42, c, { y: 0.45, solid: false });
  cyl(-13, -15.82, 0.3, 0.05, 0xffffff, { y: 2.55, solid: false });
  for (const [x, z, h] of [[-19.3, -6.8 - 0.1, 0.5], [-18.6, -6.8, 0.4]]) box(x, z - 0.1, 0.5, 0.45, h, 0xc9a26b);

  // ---- 도서실 (가운데) ----
  for (const x of [-4.5, -1.5, 1.5, 4.5]) { box(x, -15.5, 2.6, 0.6, 2.2, 0x8a5a3b); texBox(x, -15.18, 2.5, 0.04, 2.0, TEX.books([2, 4]), { y: 0.1, solid: false }); }
  box(-5.5, -11, 0.6, 3, 1.9, 0x8a5a3b); texBox(-5.18, -11, 0.04, 2.9, 1.7, TEX.books([3, 3]), { y: 0.1, solid: false });
  box(5.5, -11, 0.6, 3, 1.9, 0x8a5a3b); texBox(5.18, -11, 0.04, 2.9, 1.7, TEX.books([3, 3]), { y: 0.1, solid: false });
  texBox(0, -10.5, 5, 4, 0.04, TEX.rug(), { y: 0.03, solid: false });
  for (const [x, z, c] of [[-1.6, -11.6, 0xf95738], [1.7, -11.2, 0x4ea8de], [0, -9.2, 0xf4d35e], [-2.2, -8.6, 0x7bc950]]) ball(x, 0.35, z, 0.55, c, { sy: 0.65, solid: true });
  for (const [x, z] of [[-3, -7.6], [3, -7.6]]) { cyl(x, z, 0.75, 0.05, 0xd9b382, { y: 0.7, solid: false }); cyl(x, z, 0.08, 0.7, 0x7a7f86); }
  cyl(3.5, -13.5, 0.06, 0.9, 0x8a5a3b); ball(3.5, 1.15, -13.5, 0.32, 0x2e86ab);   // 지구본

  // ---- 미술실 (오른쪽) ----
  for (const [x, z, c] of [[9, -13, 0xf95738], [12, -13, 0x7bc950], [15, -13, 0x4ea8de], [10.5, -9.5, 0xb388eb], [13.5, -9.5, 0xf4d35e]]) {
    box(x, z, 1.0, 0.12, 1.3, 0x9c6b3f, { y: 0.3 });                // 이젤 그림판
    box(x, z + 0.01, 0.9, 0.12, 0.9, c, { y: 0.55, solid: false });
    box(x, z + 0.3, 0.08, 0.6, 0.3, 0x9c6b3f, { solid: false });
  }
  box(13, -15.5, 5, 0.6, 0.9, 0xc5ccd3); box(13, -15.5, 1.2, 0.5, 0.05, 0x8fb8cf, { y: 0.9, solid: false });  // 개수대
  texBox(13, -15.82, 5, 0.06, 1.0, TEX.drawings(), { y: 1.4, solid: false });
  for (let i = 0; i < 6; i++) cyl(7 + i * 0.6, -7, 0.22, 0.4, PAPER.map((c) => parseInt(c.slice(1), 16))[i]);      // 물감 통
  box(19.2, -11, 0.8, 4, 1.2, 0xe07a5f); box(19.2, -11, 0.8, 4, 0.05, 0xf2cc8f, { y: 1.2, solid: false });       // 서랍장
  box(10, -7.3, 2, 0.8, 0.75, 0x81b29a); box(15.5, -7.3, 2, 0.8, 0.75, 0x3d85c6);

  // ---- 복도 ----
  for (const [x0, x1, c] of [[-19.7, -14.6, 0xe76f51], [-11.4, -1.6, 0xf4a261], [1.6, 11.4, 0x2a9d8f], [14.6, 19.7, 0x6a4c93]]) {
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.62) box(x, -2.45, 0.58, 0.5, 1.9, c);
  }
  texBox(-6, -5.84, 3, 0.06, 1.2, TEX.cork(), { y: 1.0, solid: false });
  texBox(6, -5.84, 3, 0.06, 1.2, TEX.drawings(), { y: 1.1, solid: false });
  box(-19.6, -4, 0.5, 1.2, 0.9, 0xbfc7cf); box(19.6, -4, 0.5, 0.6, 0.6, 0xd62828, { y: 0.6 });   // 정수기, 소화기함
  cyl(-3.5, -5.6, 0.25, 0.45, 0xb8693d); ball(-3.5, 0.85, -5.6, 0.4, 0x4f9a3f);
  cyl(3.5, -5.6, 0.25, 0.45, 0xb8693d); ball(3.5, 0.85, -5.6, 0.4, 0x4f9a3f);
  box(-8, -5.7, 1.8, 0.5, 1.0, 0xa98467);                           // 신발장
  box(8, -5.7, 1.8, 0.5, 1.6, 0x6b4a2c); box(8, -5.68, 1.6, 0.4, 0.1, 0xf4d35e, { y: 1.2, solid: false }); // 상장 선반

  // 복도 게시물
  for (const [x, tex] of [[-17, TEX.drawings()], [-10, TEX.map()], [10, TEX.cork()], [17, TEX.drawings()]]) texBox(x, -5.84, 1.8, 0.05, 1.0, tex, { y: 1.2, solid: false });
  for (const x of [-15.5, 15.5]) { box(x, -5.5, 0.6, 0.5, 0.5, 0xc9a26b); box(x + 0.1, -5.5, 0.5, 0.45, 0.4, 0xc9a26b, { y: 0.5 }); }

  // ---- 운동장 ----
  texBox(-8, -1.3, 10, 1.2, 0.35, TEX.flowers([5, 1]));             // 꽃밭
  texBox(8, -1.3, 10, 1.2, 0.35, TEX.flowers([5, 1]));
  const goal = (z, dir) => {                                         // 축구 골대 (기둥만 막혀요)
    for (const x of [-2, 2]) box(x, z, 0.12, 0.12, 2.0, 0xffffff);
    box(0, z, 4.1, 0.12, 0.12, 0xffffff, { y: 1.95, solid: false });
    box(0, z + dir * 0.9, 4, 0.04, 1.9, 0xdfe6ea, { solid: false });
  };
  goal(6.6, -1); goal(23.4, 1);
  box(0, 15, 0.15, 17.6, 0.02, 0xf6f1e3, { solid: false });
  // 미끄럼틀
  box(21, 16, 1.6, 1.6, 2.0, 0xf95738); box(21, 16, 1.8, 1.8, 0.15, 0xf4d35e, { y: 2.0 });
  const slide = new THREE.BoxGeometry(1.0, 0.12, 3.4); slide.rotateX(-0.6); slide.translate(21, 1.05, 18.4); addGeo(slide, 0x4ea8de);
  for (let i = 0; i < 5; i++) box(21, 14.9 - 0.05, 1.0, 0.2, 0.08, 0xf4d35e, { y: 0.35 + i * 0.4, solid: false });
  // 그네
  for (const x of [-24, -18]) box(x, 7.5, 0.15, 0.15, 2.6, 0x3d85c6);
  box(-21, 7.5, 6.2, 0.15, 0.15, 0x3d85c6, { y: 2.55, solid: false });
  for (const x of [-22.5, -19.5]) { box(x, 7.5, 0.7, 0.35, 0.06, 0xf95738, { y: 0.6 }); box(x - 0.3, 7.5, 0.02, 0.02, 1.95, 0x777777, { y: 0.6, solid: false }); box(x + 0.3, 7.5, 0.02, 0.02, 1.95, 0x777777, { y: 0.6, solid: false }); }
  // 정글짐
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) box(-24 + i * 1.6, 17 + j * 1.6, 0.1, 0.1, 2.4, [0xf4d35e, 0x7bc950, 0xf95738, 0x4ea8de][(i + j) % 4]);
  for (let k = 1; k <= 3; k++) { box(-21.6, 19.4, 4.9, 4.9, 0.08, 0x7bc950, { y: k * 0.8, solid: false }); }
  box(-21.6, 19.4, 4.9, 4.9, 0.1, 0xf4d35e, { y: 2.4 });
  // 나무
  for (const [x, z, s] of [[-27, 1, 1.2], [-27, 12, 1.0], [-27, 26, 1.3], [27, 1, 1.1], [27, 24, 1.2], [-12, 28, 1.0], [0, 28.5, 1.4], [12, 28, 1.1], [27, 12, 0.9], [-16, 4, 0.9], [16, 3, 1.0]]) {
    cyl(x, z, 0.25 * s, 1.6 * s, 0x8b5a2b);
    ball(x, 2.3 * s, z, 1.3 * s, [0x4f9a3f, 0x5ea94a, 0x3f8a34][Math.round(x + z) & 1 ? 0 : 1]);
    ball(x + 0.6 * s, 1.9 * s, z + 0.4 * s, 0.9 * s, 0x6bb553);
  }
  // 덤불
  for (const [x, z] of [[-26, 6], [-26, 20], [26, 7], [26, 18], [-6, 29], [6, 29], [-15, 10], [15, 21], [-15, 21], [15, 10]]) ball(x, 0.45, z, 0.75, 0x5c9e45, { sx: 1.4, sy: 0.8, solid: true });
  // 벤치
  for (const [x, z, r] of [[-15, 15, 1], [15, 15, 1], [-6, 26, 0], [6, 26, 0]]) {
    if (r) { box(x, z, 0.5, 2.0, 0.45, 0x9c6b3f); box(x + 0.25, z, 0.08, 2.0, 0.5, 0x9c6b3f, { y: 0.45, solid: false }); }
    else { box(x, z, 2.0, 0.5, 0.45, 0x9c6b3f); box(x, z + 0.25, 2.0, 0.08, 0.5, 0x9c6b3f, { y: 0.45, solid: false }); }
  }
  // 국기 게양대, 창고
  cyl(-4, 1.8, 0.06, 5, 0xc5ccd3); box(-3.5, 1.8, 0.9, 0.04, 0.6, 0xffffff, { y: 4.3, solid: false });
  box(24, 27, 4, 3, 2.6, 0x9fb7a5); box(24, 25.45, 1.4, 0.1, 2.0, 0x6b4a2c, { solid: false }); box(24, 27, 4.4, 3.4, 0.2, 0x8a5a3b, { y: 2.6 });
  box(-24, 27, 3, 2, 1.2, 0x3d85c6); // 공 바구니 상자
  for (let i = 0; i < 5; i++) ball(-25 + i * 0.5, 1.4, 27, 0.22, PAPER.map((c) => parseInt(c.slice(1), 16))[i]);
  // 울타리
  const F = 0x7a8f9e;
  box(0, BOUNDS.z1, 60, 0.1, 1.4, F); box(BOUNDS.x0, 7, 0.1, 48, 1.4, F); box(BOUNDS.x1, 7, 0.1, 48, 1.4, F);
  box(-25, BOUNDS.z0 + 0.4, 10, 0.1, 1.4, F); box(25, BOUNDS.z0 + 0.4, 10, 0.1, 1.4, F);
  box(-20.5, -9, 0.1, 15, 1.4, F); box(20.5, -9, 0.1, 15, 1.4, F);

  // 합치기 (질감마다 하나씩)
  const merged = Object.entries(parts).map(([mat, list]) => {
    const mesh = new THREE.Mesh(mergeGeometries(list), new THREE.MeshLambertMaterial({ vertexColors: true, map: detail[mat] }));
    mesh.userData.detail = detail[mat];
    scene.add(mesh);
    return mesh;
  });
  return { colliders, solidMeshes: [...merged, ...textured] };
}

function mergeGeometries(list) {
  let total = 0;
  for (const g of list) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), uvs = new Float32Array(total * 2);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    uvs.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

// ---------- 말랑이 캐릭터 ----------
export const POSES = {
  stand: { h: 1.35, sy: 1, sx: 1, sz: 1, speed: 1 },
  crouch: { h: 0.62, sy: 0.55, sx: 1.15, sz: 1.15, speed: 0.55 },
  flat: { h: 0.32, sy: 0.25, sx: 1.45, sz: 1.45, speed: 0.25 },
  wall: { h: 1.35, sy: 1.05, sx: 1.25, sz: 0.32, speed: 0.45 },   // 벽 붙기: 얇고 평평하게
};
export const POSE_NAMES = { stand: "서기", crouch: "웅크리기", flat: "납작", wall: "벽 붙기" };
export const PART_NAMES = ["머리", "몸", "발"];
export const WHITE = 0xffffff;

export function makeCharacter({ seeker = false } = {}) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  // 몸이 너무 동그랗게 그늘지지 않게 조금 스스로 빛나요
  const mats = [0, 1, 2].map(() => new THREE.MeshLambertMaterial({ color: WHITE, transparent: true, opacity: 1, emissive: 0x2a2a2a }));
  const REPEAT = [[2.4, 1.2], [3, 1.5], [1, 1]];   // 무늬가 실제 크기와 비슷하게 (머리, 몸, 발)
  const keys = ["", "", ""];
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mats[1]);
  body.scale.set(1, 1.05, 0.9); body.position.y = 0.52;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), mats[0]);
  head.position.y = 1.0;
  const feet = [-0.17, 0.17].map((x) => { const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mats[2]); f.scale.set(1, 0.7, 1.4); f.position.set(x, 0.09, 0.06); return f; });
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1d2433 });
  const eyes = new THREE.Group();
  for (const x of [-0.12, 0.12]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), eyeMat); e.position.set(x, 1.04, 0.27);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), pupilMat); p.position.set(x, 1.04, 0.345);
    eyes.add(e, p);
  }
  const lidMat = new THREE.MeshBasicMaterial({ color: 0xcfd3da });   // 감은 눈: 머리 색보다 조금만 진하게
  const closed = new THREE.Group();
  for (const x of [-0.12, 0.12]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.02), lidMat); l.position.set(x, 1.03, 0.32); closed.add(l); }
  closed.visible = false;
  inner.add(body, head, ...feet, eyes, closed);
  let cap = null;
  if (seeker) {
    cap = new THREE.Group();
    const capMat = new THREE.MeshLambertMaterial({ color: 0xf6c343 });
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat); top.position.y = 1.08;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14), capMat); brim.scale.set(1, 1, 1.3); brim.position.set(0, 1.1, 0.3);
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x1d2433 });
    const glass = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 14), glassMat); glass.position.set(0.12, 1.04, 0.33);
    cap.add(top, brim, glass);
    inner.add(cap);
    mats.forEach((m) => m.color.setHex(0xffe7d1));
  }
  // 그림자 동그라미
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  root.add(shadow);
  const hit = [body, head, ...feet];
  const api = {
    root, hit, mats,
    colors: [WHITE, WHITE, WHITE], pose: "stand", eyesClosed: false, ghost: false, phase: 0,
    setColors(c) {
      c.forEach((paint, i) => {
        if (paint === undefined || paint === null) return;
        const k = paintKey(paint);
        api.colors[i] = paint;
        if (k === keys[i]) return;
        keys[i] = k;
        const m = mats[i];
        if (i === 0) lidMat.color.setHex(paintAverage(paint)).multiplyScalar(0.45);
        if (m.map) { m.map.dispose(); m.map = null; m.emissiveMap = null; }
        if (typeof paint === "number") m.color.setHex(paint);
        else {
          const tex = new THREE.CanvasTexture(paintCanvas(paint).canvas);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(...REPEAT[i]);
          m.map = tex; m.emissiveMap = tex; m.color.setHex(0xffffff);
        }
        m.needsUpdate = true;
      });
    },
    setPose(p) { api.pose = POSES[p] ? p : "stand"; const P = POSES[api.pose]; inner.scale.set(P.sx, P.sy, P.sz); },
    setEyes(closedNow) { api.eyesClosed = closedNow; eyes.visible = !closedNow; closed.visible = closedNow; },
    setGhost(g) { api.ghost = g; mats.forEach((m) => { m.opacity = g ? 0.3 : 1; m.depthWrite = !g; }); eyeMat.transparent = g; eyeMat.opacity = g ? 0.3 : 1; shadow.visible = !g; },
    animate(dt, moving) {
      api.phase += dt * (moving ? 12 : 2.2);
      const P = POSES[api.pose];
      const bob = moving ? Math.abs(Math.sin(api.phase)) * 0.08 : Math.sin(api.phase) * 0.012;
      inner.position.y = bob * P.sy;
      feet[0].position.z = 0.06 + (moving ? Math.sin(api.phase) * 0.12 : 0);
      feet[1].position.z = 0.06 - (moving ? Math.sin(api.phase) * 0.12 : 0);
    },
  };
  root.traverse((o) => { if (o.isMesh) o.userData.character = api; });
  return api;
}

// ---------- 부딪히기 ----------
const RADIUS = 0.3, STEP = 0.4, GRAVITY = 18, JUMP = 6.2;
export function makePhysics(colliders) {
  // 4m 칸마다 상자 목록 (빠르게 찾기)
  const cell = 4, grid = new Map();
  const key = (cx, cz) => cx * 1000 + cz;
  colliders.forEach((c, i) => {
    for (let cx = Math.floor(c.x0 / cell); cx <= Math.floor(c.x1 / cell); cx++)
      for (let cz = Math.floor(c.z0 / cell); cz <= Math.floor(c.z1 / cell); cz++) {
        const k = key(cx, cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
      }
  });
  const near = (x, z) => {
    const out = new Set();
    for (let cx = Math.floor((x - 1) / cell); cx <= Math.floor((x + 1) / cell); cx++)
      for (let cz = Math.floor((z - 1) / cell); cz <= Math.floor((z + 1) / cell); cz++) (grid.get(key(cx, cz)) || []).forEach((i) => out.add(i));
    return [...out].map((i) => colliders[i]);
  };
  const overlaps = (c, x, z, r) => {
    const px = Math.max(c.x0, Math.min(x, c.x1)), pz = Math.max(c.z0, Math.min(z, c.z1));
    return (x - px) ** 2 + (z - pz) ** 2 < r * r;
  };
  // 몸: {x,y,z,vy,ground,h}
  function step(b, dx, dz, dt, jump) {
    const list = near(b.x, b.z);
    const blocks = (c) => c.y1 > b.y + STEP && c.y0 < b.y + b.h;
    // 옆으로: x, z 따로 움직이며 밀어내기
    for (const [ax, az] of [[dx, 0], [0, dz]]) {
      b.x += ax; b.z += az;
      for (const c of list) {
        if (!blocks(c) || !overlaps(c, b.x, b.z, RADIUS)) continue;
        if (ax) b.x = ax > 0 ? Math.min(b.x, c.x0 - RADIUS) : Math.max(b.x, c.x1 + RADIUS);
        if (az) b.z = az > 0 ? Math.min(b.z, c.z0 - RADIUS) : Math.max(b.z, c.z1 + RADIUS);
      }
    }
    b.x = Math.max(BOUNDS.x0 + 0.4, Math.min(BOUNDS.x1 - 0.4, b.x));
    b.z = Math.max(BOUNDS.z0 + 0.6, Math.min(BOUNDS.z1 - 0.4, b.z));
    // 위아래
    let floor = 0;
    for (const c of near(b.x, b.z)) if (c.y1 <= b.y + STEP && overlaps(c, b.x, b.z, RADIUS * 0.7)) floor = Math.max(floor, c.y1);
    let ceil = Infinity;
    for (const c of near(b.x, b.z)) if (c.y0 >= b.y + 0.1 && overlaps(c, b.x, b.z, RADIUS * 0.7)) ceil = Math.min(ceil, c.y0);
    if (jump && b.ground) { b.vy = JUMP; b.ground = false; }
    b.vy -= GRAVITY * dt;
    b.y += b.vy * dt;
    if (b.y + b.h > ceil) { b.y = ceil - b.h; b.vy = Math.min(0, b.vy); }
    if (b.y <= floor) { b.y = floor; b.vy = 0; b.ground = true; } else b.ground = false;
    return b;
  }
  // 이 자세로 설 수 있나 (책상 밑에서 일어나기 막기)
  function fits(b, h) {
    return !near(b.x, b.z).some((c) => c.y1 > b.y + STEP && c.y0 < b.y + h && overlaps(c, b.x, b.z, RADIUS));
  }
  function free(x, z, y = 0, h = 1.35) { return fits({ x, z, y }, h); }
  return { step, fits, free };
}

// ---------- 세상 만들기 ----------
export function createWorld(canvas, { quality = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality > 0.9, powerPreference: "high-performance" });
  renderer.setClearColor(0xbfe2f5);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xbfe2f5, 30, 70);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb7a88e, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(12, 20, 8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(70, 1366 / 650, 0.05, 120);
  const map = buildMap(scene);
  const physics = makePhysics(map.colliders);
  const raycaster = new THREE.Raycaster();

  // 내 몸
  const me = { id: null, role: "hider", x: SPAWN.hider.x, y: 0, z: SPAWN.hider.z, vy: 0, ground: true, h: POSES.stand.h, yaw: Math.PI, pitch: -0.15, frozen: false, moving: false };
  let myChar = makeCharacter();
  scene.add(myChar.root);
  const keys = new Set();
  let jumpQueued = false;
  const others = new Map();   // id → { char, target, shown }

  function setRole(role, { spawn = true, id = me.id } = {}) {
    me.id = id;
    const wasSeeker = me.role === "seeker";
    me.role = role;
    if ((role === "seeker") !== wasSeeker) {
      scene.remove(myChar.root);
      myChar = makeCharacter({ seeker: role === "seeker" });
      scene.add(myChar.root);
    }
    myChar.setGhost(role === "ghost");
    myChar.root.visible = role !== "seeker";   // 술래는 1인칭이라 내 몸이 안 보여요
    if (spawn) {
      const s = role === "seeker" ? SPAWN.seeker : SPAWN.hider;
      const jitter = role === "seeker" ? 0 : (rand() - 0.5) * 6;
      Object.assign(me, { x: s.x + jitter, z: s.z + (role === "seeker" ? 0 : rand() * 2), y: 0, vy: 0, yaw: role === "seeker" ? Math.PI : Math.PI, pitch: role === "seeker" ? 0 : -0.15 });
      setPose("stand", true);
    }
  }
  function setPose(p, force = false) {
    const P = POSES[p];
    if (!P) return false;
    if (!force && P.h > me.h && !physics.fits(me, P.h)) return false; // 위가 막혔어요
    me.h = P.h;
    myChar.setPose(p);
    return true;
  }

  // 입력
  const isTyping = () => ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
  const onKey = (e) => {
    if (isTyping()) return;
    const k = e.code;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft", "ShiftRight"].includes(k)) e.preventDefault();
    if (e.type === "keydown") { keys.add(k); if (k === "Space") jumpQueued = true; }
    else keys.delete(k);
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", () => keys.clear());
  let dragging = false, lastX = 0, lastY = 0;
  const look = (dx, dy) => {
    me.yaw -= dx * 0.0032;
    me.pitch = Math.max(-1.2, Math.min(me.role === "seeker" ? 1.1 : 0.5, me.pitch - dy * 0.0028));
  };
  canvas.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
    else if (dragging) { look(e.clientX - lastX, e.clientY - lastY); lastX = e.clientX; lastY = e.clientY; }
  });
  canvas.addEventListener("mousedown", (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener("mouseup", () => { dragging = false; });
  // 터치 (태블릿·터치 크롬북)
  let touch = null;
  canvas.addEventListener("touchstart", (e) => { const t = e.touches[0]; touch = { x: t.clientX, y: t.clientY }; }, { passive: true });
  canvas.addEventListener("touchmove", (e) => { const t = e.touches[0]; if (touch) look((t.clientX - touch.x) * 1.4, (t.clientY - touch.y) * 1.4); touch = { x: t.clientX, y: t.clientY }; }, { passive: true });

  // 움직이기
  const fwd = new THREE.Vector3();
  function moveMe(dt) {
    let ix = 0, iz = 0;
    if (!me.frozen && !isTyping()) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) iz += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) iz -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
      ix += virtualStick.x; iz += virtualStick.z;
    }
    const len = Math.hypot(ix, iz);
    const P = POSES[myChar.pose];
    const run = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1.35 : 1;
    const speed = (me.role === "seeker" ? 4.6 : me.role === "ghost" ? 6 : 4.2) * (me.role === "seeker" ? 1 : P.speed) * run;
    let dx = 0, dz = 0;
    if (len > 0.01) {
      ix /= Math.max(1, len); iz /= Math.max(1, len);
      const s = Math.sin(me.yaw), c = Math.cos(me.yaw);
      dx = (s * iz - c * ix) * speed * dt;
      dz = (c * iz + s * ix) * speed * dt;
    }
    me.moving = len > 0.01;
    physics.step(me, dx, dz, dt, jumpQueued && !me.frozen && myChar.pose === "stand");
    jumpQueued = false;
    myChar.root.position.set(me.x, me.y, me.z);
    if (me.moving) {
      const target = Math.atan2(dx, dz);
      let diff = target - myChar.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      myChar.root.rotation.y += diff * Math.min(1, dt * 12);
    }
    myChar.animate(dt, me.moving);
  }
  const virtualStick = { x: 0, z: 0 };

  // 카메라
  const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3(), dir = new THREE.Vector3();
  function placeCamera() {
    if (me.role === "seeker") {
      camera.position.set(me.x, me.y + 1.45, me.z);
      dir.set(Math.sin(me.yaw) * Math.cos(me.pitch), Math.sin(me.pitch), Math.cos(me.yaw) * Math.cos(me.pitch));
      camera.lookAt(camera.position.clone().add(dir));
      return;
    }
    const P = POSES[myChar.pose];
    camTarget.set(me.x, me.y + 0.55 + 0.6 * P.sy, me.z);
    dir.set(-Math.sin(me.yaw) * Math.cos(me.pitch), -Math.sin(me.pitch), -Math.cos(me.yaw) * Math.cos(me.pitch));
    let dist = 3.6;
    raycaster.set(camTarget, dir);
    raycaster.far = dist;
    const hit = raycaster.intersectObjects(map.solidMeshes, false)[0];
    if (hit) dist = Math.max(0.6, hit.distance - 0.25);
    camPos.copy(camTarget).addScaledVector(dir, dist);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }

  // 다른 친구
  function setOther(id, data, { seeker = false, visible = true, ghost = false } = {}) {
    let o = others.get(id);
    if (!o || o.seeker !== seeker) {
      if (o) scene.remove(o.char.root);
      o = { char: makeCharacter({ seeker }), seeker, target: null, moving: false };
      o.char.root.userData.playerId = id;
      o.char.hit.forEach((m) => (m.userData.playerId = id));
      scene.add(o.char.root);
      others.set(id, o);
      if (data) o.char.root.position.set(data.x, data.y, data.z);
    }
    if (data) {
      const before = o.target;
      o.target = data;
      o.moving = before ? Math.hypot(before.x - data.x, before.z - data.z) > 0.01 : false;
      if (!seeker && Array.isArray(data.c)) o.char.setColors(data.c);
      o.char.setPose(data.p || "stand");
      o.char.setEyes(!!data.e);
    }
    o.char.setGhost(ghost);
    o.char.root.visible = visible && !!o.target;
    o.visible = visible;
    o.ghost = ghost;
  }
  function removeOther(id) { const o = others.get(id); if (o) { scene.remove(o.char.root); others.delete(id); } }
  function clearOthers() { for (const id of [...others.keys()]) removeOther(id); }
  function moveOthers(dt) {
    for (const o of others.values()) {
      if (!o.target) continue;
      const r = o.char.root;
      const k = Math.min(1, dt * 10);
      const far = Math.hypot(r.position.x - o.target.x, r.position.z - o.target.z) > 4;
      if (far) r.position.set(o.target.x, o.target.y, o.target.z);
      else { r.position.x += (o.target.x - r.position.x) * k; r.position.y += (o.target.y - r.position.y) * k; r.position.z += (o.target.z - r.position.z) * k; }
      let diff = (o.target.r || 0) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * k;
      const moving = Math.hypot(o.target.x - r.position.x, o.target.z - r.position.z) > 0.03;
      o.char.animate(dt, moving);
    }
  }

  // 화면 가운데로 쏘는 광선
  const center = new THREE.Vector2(0, 0);
  function centerRay(far) {
    raycaster.setFromCamera(center, camera);
    raycaster.far = far;
  }
  // 색 뽑기: 화면 가운데에 보이는 물건의 색
  // 뽑은 자리의 무늬 (약 80cm 넓이)
  const r2 = (x) => Math.round(x * 100) / 100;
  function paintAt(hit) {
    const m = hit.object;
    if (m.userData.detail && hit.uv && hit.face) {
      const c = m.geometry.attributes.color, i = hit.face.a;
      return { t: m.userData.detail.userData.id, u: r2(hit.uv.x), v: r2(hit.uv.y), s: 0.8, c: new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).getHex() };
    }
    if (m.material.map?.userData.id !== undefined && hit.uv && !m.userData.character) {
      const t = m.material.map;
      return { t: t.userData.id, u: r2(hit.uv.x * t.repeat.x), v: r2(hit.uv.y * t.repeat.y), s: r2(Math.min(1, 0.8 / (m.userData.mpu || 1))), c: 0xffffff };
    }
    if (m.userData.character && !m.userData.character.ghost) {
      const ch = m.userData.character, i = ch.mats.indexOf(m.material);
      return i >= 0 ? ch.colors[i] : null;
    }
    return null;
  }
  const colorAt = (hit) => { const p = paintAt(hit); return p === null ? null : paintAverage(p); };
  function pickColor() {
    const from = me.role === "seeker" ? 4 : 7.5;
    centerRay(from);
    const targets = [...map.solidMeshes];
    for (const o of others.values()) if (o.visible && !o.ghost && o.char.root.visible) targets.push(...o.char.hit);
    const hit = raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    return { paint: paintAt(hit), dist: hit.distance };
  }
  // 술래: 가까이 보고 있는 친구
  function aimTarget(maxDist = 4.5) {
    centerRay(maxDist);
    const targets = [...map.solidMeshes];
    for (const o of others.values()) if (o.visible && !o.ghost && o.char.root.visible && !o.seeker) targets.push(...o.char.hit);
    const hit = raycaster.intersectObjects(targets, false)[0];
    if (!hit || hit.object.userData.playerId === undefined) return null;
    return { id: hit.object.userData.playerId, dist: hit.distance };
  }

  // 로봇용: 두 점 사이가 뚫려 있나, 친구 뒤의 배경 색
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function lineOfSight(a, b) {
    tmpA.set(a.x, (a.y || 0) + 1.3, a.z); tmpB.set(b.x, (b.y || 0) + 0.5, b.z);
    const d = tmpB.clone().sub(tmpA); const len = d.length(); d.normalize();
    raycaster.set(tmpA, d); raycaster.far = len - 0.3;
    return raycaster.intersectObjects(map.solidMeshes, false).length === 0;
  }
  function backgroundColor(from, at) {
    tmpA.set(from.x, (from.y || 0) + 1.3, from.z); tmpB.set(at.x, (at.y || 0) + 0.5, at.z);
    const d = tmpB.clone().sub(tmpA).normalize();
    raycaster.set(tmpB.clone().addScaledVector(d, 0.45), d); raycaster.far = 12;
    const hit = raycaster.intersectObjects(map.solidMeshes, false)[0];
    return hit ? colorAt(hit) : 0xbfe2f5;
  }
  // 로봇이 숨을 자리: 물건 바로 옆, 그 물건 색으로
  function hideSpot(rng = Math.random) {
    for (let tries = 0; tries < 80; tries++) {
      const x = BOUNDS.x0 + 2 + rng() * (BOUNDS.x1 - BOUNDS.x0 - 4), z = BOUNDS.z0 + 1.5 + rng() * (BOUNDS.z1 - BOUNDS.z0 - 3);
      if (!physics.free(x, z)) continue;
      const a = rng() * Math.PI * 2;
      const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      raycaster.set(new THREE.Vector3(x, 0.5, z), d); raycaster.far = 0.9;
      const hit = raycaster.intersectObjects(map.solidMeshes, false)[0];
      if (!hit) continue;
      const c = paintAt(hit);
      if (c === null) continue;
      return { x, z, yaw: a + Math.PI, color: c, pose: ["crouch", "wall", "stand", "crouch"][Math.floor(rng() * 4)] };
    }
    return { x: 0, z: 10, yaw: 0, color: 0xc98f5e, pose: "crouch" };
  }

  // 그리기
  let last = performance.now(), running = false, onFrame = null;
  function resize(w, h, ratio) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function loop() {
    if (!running) return;
    const t = performance.now(), dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    moveMe(dt);
    moveOthers(dt);
    onFrame?.(dt);
    placeCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  return {
    me, physics, camera, scene, renderer,
    get char() { return myChar; },
    setRole, setPose,
    setColors: (c) => myChar.setColors(c),
    setEyes: (v) => myChar.setEyes(v),
    setOther, removeOther, clearOthers, others,
    pickColor, aimTarget, lineOfSight, backgroundColor, hideSpot,
    virtualStick,
    resize,
    start(cb) { onFrame = cb; if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } },
    stop() { running = false; },
    renderOnce() { placeCamera(); renderer.render(scene, camera); },
    snapshot() { return { x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), r: +myChar.root.rotation.y.toFixed(2), p: myChar.pose, c: myChar.colors.slice(), e: myChar.eyesClosed ? 1 : 0 }; },
  };
}
export { hexOf };
