// 미술 도구 친구 8명 (직접 그린 SVG). 빛은 왼쪽 위에서 와요.
const K = "#2a1b3d";
export const NAMES = ["크레용", "물감 방울", "연필", "지우개", "물감", "붓", "테이프", "팔레트"];
const shade = (d, o = 0.18) => `<path d="${d}" fill="${K}" opacity="${o}" stroke="none"/>`;
const shine = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" opacity=".75"/>`;
function look(x, y, mood) {
  const eye = (ex) => `<ellipse cx="${ex}" cy="${y}" rx="5" ry="7" fill="${K}" stroke="none"/><circle cx="${ex - 1.6}" cy="${y - 2.6}" r="2" fill="#fff" stroke="none"/>`;
  const cheek = (ex) => `<ellipse cx="${ex}" cy="${y + 9}" rx="5" ry="3.2"/>`;
  const smile = `<path d="M${x - 6} ${y + 9}q6 7 12 0" fill="none"/>`;
  const mouth = { open: `<path d="M${x - 8} ${y + 8}h16q-1 12-8 12t-8-12Z" fill="#8c1f3b"/><path d="M${x - 4} ${y + 17}q4-4 8 0" stroke="none" fill="#ff8fa3"/>`, oh: `<ellipse cx="${x}" cy="${y + 13}" rx="4" ry="5" fill="#8c1f3b"/>` }[mood] || smile;
  return `${eye(x - 12)}${mood === "wink" ? `<path d="M${x + 7} ${y + 1}q5-6 10 0" fill="none"/>` : eye(x + 12)}<g stroke="none" fill="#ff5d7a" opacity=".45">${cheek(x - 20)}${cheek(x + 20)}</g>${mouth}`;
}
function limbs(c, up) {
  const [arm, hx, hy] = up ? ["M22 72Q8 62 7 42", 7, 40] : ["M22 72Q8 76 9 90", 9, 92];
  return `<path d="M40 100v14M61 100v14" stroke-width="6"/><path d="M31 117q0-7 11-7h3v7ZM58 117v-7h3q11 0 11 7Z" fill="${K}"/><path d="${arm}M78 72Q92 76 91 90" fill="none" stroke-width="6"/><circle cx="${hx}" cy="${hy}" r="6" fill="${c}"/><circle cx="91" cy="92" r="6" fill="${c}"/>`;
}
const BODY = [
  ["#ff4b3e", (m) => `<path d="M36 30 43 8q7-6 14 0l7 22Z" fill="#ff7a5c"/><path d="M24 30h52v68q0 6-6 6H30q-6 0-6-6Z" fill="#ff4b3e"/>${shade("M62 32h12v68q0 2-4 2h-8Z")}<path d="M24 42h52M24 92h52"/>${shine("M32 50v14")}${look(50, 62, m)}`],
  ["#2f7bff", (m) => `<path d="M50 4Q56 24 72 42 86 58 84 76 80 104 50 104T16 76Q14 58 28 42 44 24 50 4Z" fill="#2f7bff"/>${shade("M58 24Q84 54 82 76 78 102 50 102 72 92 71 66 70 44 58 24Z")}${shine("M30 56q4-9 10-15")}${look(48, 68, m)}`],
  ["#ffc72e", (m) => `<path d="M26 40 50 4 74 40Z" fill="#ffe3ba"/><path d="M42 16 50 4l8 12q-8 5-16 0Z" fill="${K}"/><path d="M26 40q6 7 12 0 6 7 12 0 6 7 12 0 6 7 12 0v58q0 6-6 6H32q-6 0-6-6Z" fill="#ffc72e"/>${shade("M62 44q6 5 10-1v55q0 4-4 4h-6Z")}<path d="M26 94h48v4q0 6-6 6H32q-6 0-6-6Z" fill="#ff8fb0"/>${shine("M34 52v10")}${look(50, 64, m)}`],
  ["#ff86b3", (m) => `<path d="M20 26q0-10 10-10h44q8 0 8 9v24H20Z" fill="#fff"/><path d="M20 48h62v48q0 8-8 8H28q-8 0-8-8Z" fill="#ff86b3"/>${shade("M68 18h6q6 0 6 7v71q0 6-6 6h-6Z", 0.14)}<path d="M20 90h62" stroke-width="6" stroke="#fff"/><path d="M20 48h62M20 48v48q0 8 8 8h46q8 0 8-8V48" fill="none"/>${look(49, 64, m)}`],
  ["#22b573", (m) => `<path d="M38 4h24v16H38Z" fill="#fff"/><path d="M44 5v14M50 5v14M56 5v14" stroke-width="2"/><path d="M34 20h32q14 6 16 24l2 50H16l2-50q2-18 16-24Z" fill="#22b573"/>${shade("M62 22q12 6 14 22l2 48h-13Z")}<path d="M12 92h76v12H12Z" fill="#c9d6de"/>${shine("M29 40q2-7 7-10")}${look(49, 58, m)}`],
  ["#8d5bff", (m) => `<path d="M50 0Q66 12 74 26 78 36 72 46H28Q22 36 28 26 40 20 50 0Z" fill="#ff9f1c"/><path d="M40 30q4-6 8-8M58 34q2-8 0-12" fill="none" stroke-width="3"/><path d="M26 44h48v14H26Z" fill="#dfe6ee"/><path d="M28 58h44l-4 40q-1 6-7 6H39q-6 0-7-6Z" fill="#8d5bff"/>${shade("M60 60h10l-4 38q-1 4-5 4h-5Z")}${look(50, 72, m)}`],
  ["#ff9f1c", (m) => `<circle cx="50" cy="60" r="44" fill="#ff9f1c"/>${shade("M66 20A44 44 0 0 1 50 102 60 98 74 82 80 48 66 20Z")}<circle cx="50" cy="60" r="31" fill="#fff3d6"/><path d="M80 91l16 12-9 1-2 7-20-10Z" fill="#ffd48a"/>${shine("M17 44q4-9 11-14")}${look(50, 56, m)}`],
  ["#d99a5b", (m) => `<path d="M50 14Q92 14 92 56T56 104Q44 104 46 94T36 84Q8 84 8 54 10 14 50 14Z" fill="#e8ae6e"/>${shade("M70 20Q92 30 90 58T56 102Q78 90 80 58 80 34 70 20Z")}<circle cx="30" cy="30" r="8" fill="#ff4b3e"/><circle cx="52" cy="24" r="8" fill="#ffd21f"/><circle cx="74" cy="33" r="8" fill="#2f7bff"/>${look(48, 56, m)}`],
];
const USUAL = ["smile", "open", "smile", "wink", "open", "smile", "smile", "smile"];
export function friend(i, mood = USUAL[i % 8], up = false) {
  const [c, draw] = BODY[i % 8];
  return `<svg class="friend" viewBox="-2 -6 104 126" aria-hidden="true"><g stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${limbs(c, up)}${draw(mood)}</g></svg>`;
}
