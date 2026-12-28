// Vẽ bộ bài lên một tấm atlas bằng canvas 2D: mặt lưng tím ánh vàng như trên bàn trong ảnh concept,
// 22 mặt bài nét vàng trên nền chàm, cùng bóng đổ và quầng sáng.
// Ô 0: mặt lưng; ô 1..22: mặt bài theo số; ô 23: bóng; ô 24: quầng sáng.

import { CARDS } from './tarot.js';

export const CARD_PX = { w: 300, h: 520 };
const CELL = { w: 320, h: 540 };
export const ATLAS_COLS = 5;
export const ATLAS_ROWS = 5;
export const CELL_BACK = 0;
export const CELL_SHADOW = 23;
export const CELL_GLOW = 24;

export function cellUV(cell) {
  const W = CELL.w * ATLAS_COLS;
  const H = CELL.h * ATLAS_ROWS;
  const cx = (cell % ATLAS_COLS) * CELL.w + (CELL.w - CARD_PX.w) / 2;
  const cy = Math.floor(cell / ATLAS_COLS) * CELL.h + (CELL.h - CARD_PX.h) / 2;
  return [cx / W, cy / H, (cx + CARD_PX.w) / W, (cy + CARD_PX.h) / H];
}

// Bộ sinh số giả ngẫu nhiên cố định để mỗi lần vẽ ra cùng một bộ bài.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function goldStroke(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fff1c4');
  g.addColorStop(0.35, '#e9c27a');
  g.addColorStop(0.6, '#b98a3e');
  g.addColorStop(1, '#f4d895');
  return g;
}

// Nền vẽ tay: hàng trăm nét cọ mờ chồng lên nhau, hạt bụi sao, viền tối.
function paintGround(ctx, w, h, seed, hues) {
  const r = rng(seed);
  const base = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.5, h * 0.7);
  base.addColorStop(0, hues[0]);
  base.addColorStop(1, hues[1]);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = r() * w;
    const y = r() * h;
    const len = 8 + r() * 40;
    const a = r() * Math.PI;
    const hue = 245 + r() * 40;
    ctx.strokeStyle = `hsla(${hue}, ${40 + r() * 30}%, ${18 + r() * 30}%, ${0.04 + r() * 0.08})`;
    ctx.lineWidth = 1 + r() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 8, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  for (let i = 0; i < 140; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = r() < 0.9 ? 0.6 + r() * 0.8 : 1.5 + r() * 1.2;
    ctx.fillStyle = `rgba(255, ${235 + r() * 20}, ${210 + r() * 45}, ${0.25 + r() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(5,2,20,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function frame(ctx, w, h, gold) {
  ctx.save();
  ctx.strokeStyle = gold;
  ctx.shadowColor = 'rgba(255, 205, 120, 0.55)';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 3;
  roundRect(ctx, 12, 12, w - 24, h - 24, 14);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  roundRect(ctx, 20, 20, w - 40, h - 40, 10);
  ctx.stroke();
  // Hoa văn góc.
  for (const [x, y, sx, sy] of [[20, 20, 1, 1], [w - 20, 20, -1, 1], [20, h - 20, 1, -1], [w - 20, h - 20, -1, -1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.moveTo(4, 30);
    ctx.quadraticCurveTo(6, 6, 30, 4);
    ctx.moveTo(10, 22);
    ctx.quadraticCurveTo(12, 12, 22, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9, 9, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function star(ctx, x, y, r1, r2, n, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i * Math.PI) / n;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

// Trăng lưỡi liềm hở về bên phải: cung ngoài của đường tròn (x, y) trừ đi đường tròn lệch sang phải `off`.
function crescent(ctx, x, y, r, off) {
  const o = Math.max(2, Math.min(off, r * 1.6));
  const h = Math.sqrt(Math.max(0, r * r - (o / 2) ** 2));
  const a1 = Math.atan2(h, o / 2);
  const a2 = Math.atan2(-h, o / 2) + Math.PI * 2;
  const b1 = Math.atan2(-h, -o / 2);
  const b2 = Math.atan2(h, -o / 2);
  ctx.beginPath();
  ctx.arc(x, y, r, a1, a2, false);
  ctx.arc(x + o, y, r, b1, b2, true);
  ctx.closePath();
}

function sunRays(ctx, x, y, r0, r1, n, alt = true) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = alt && i % 2 ? r0 + (r1 - r0) * 0.55 : r1;
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.stroke();
}

// Biểu tượng của từng lá, vẽ quanh gốc (0,0) trong ô khoảng 170 px.
const SYMBOLS = [
  (c) => { // Kẻ Khờ: mặt trời trên mép vực, con đường vẽ thành vòng xoắn
    c.beginPath(); c.arc(0, -40, 24, 0, Math.PI * 2); c.stroke(); sunRays(c, 0, -40, 32, 48, 16);
    c.beginPath(); c.moveTo(-70, 70); c.lineTo(-10, 40); c.lineTo(30, 52); c.lineTo(48, 30); c.stroke();
    c.beginPath(); c.moveTo(48, 30); c.quadraticCurveTo(80, 40, 70, 70); c.stroke();
    star(c, 48, 22, 7, 3, 4); c.fill();
  },
  (c) => { // Nhà Ảo Thuật: biểu tượng vô cực trên cây gậy
    c.beginPath(); c.moveTo(0, -48);
    c.bezierCurveTo(22, -78, 52, -62, 34, -48); c.bezierCurveTo(52, -34, 22, -18, 0, -48);
    c.bezierCurveTo(-22, -78, -52, -62, -34, -48); c.bezierCurveTo(-52, -34, -22, -18, 0, -48); c.stroke();
    c.lineWidth *= 1.6; c.beginPath(); c.moveTo(0, -10); c.lineTo(0, 78); c.stroke(); c.lineWidth /= 1.6;
    c.beginPath(); c.arc(0, -10, 6, 0, Math.PI * 2); c.fill(); star(c, 0, 82, 8, 3, 4); c.fill();
  },
  (c) => { // Nữ Tư Tế: trăng lưỡi liềm giữa hai cột
    for (const x of [-58, 58]) { c.strokeRect(x - 10, -70, 20, 140); c.beginPath(); c.moveTo(x - 14, -74); c.lineTo(x + 14, -74); c.stroke(); }
    crescent(c, -8, -10, 30, 18); c.stroke(); star(c, 0, 50, 10, 4, 4); c.stroke();
  },
  (c) => { // Hoàng Hậu: dấu Kim tinh giữa bông lúa
    c.beginPath(); c.arc(0, -24, 30, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(0, 6); c.lineTo(0, 66); c.moveTo(-22, 38); c.lineTo(22, 38); c.stroke();
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(s * (52 + i * 2), 50 - i * 22, 6, 12, s * 0.5, 0, Math.PI * 2); c.stroke(); }
  },
  (c) => { // Hoàng Đế: vương miện và quyền trượng
    c.beginPath(); c.moveTo(-50, 0); c.lineTo(-50, -40); c.lineTo(-25, -15); c.lineTo(0, -55); c.lineTo(25, -15); c.lineTo(50, -40); c.lineTo(50, 0); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(-54, 10); c.lineTo(54, 10); c.stroke();
    for (const x of [-50, 0, 50]) { c.beginPath(); c.arc(x, x ? -44 : -60, 5, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); c.moveTo(0, 24); c.lineTo(0, 80); c.stroke(); c.beginPath(); c.arc(0, 24, 8, 0, Math.PI * 2); c.stroke();
  },
  (c) => { // Giáo Hoàng: hai chìa khoá bắt chéo
    for (const s of [-1, 1]) {
      c.save(); c.rotate(s * 0.6);
      c.beginPath(); c.arc(0, -52, 14, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(0, -38); c.lineTo(0, 62); c.moveTo(0, 46); c.lineTo(14, 46); c.moveTo(0, 58); c.lineTo(12, 58); c.stroke();
      c.restore();
    }
    star(c, 0, -80, 8, 3, 4); c.fill();
  },
  (c) => { // Tình Nhân: hai trái tim lồng nhau dưới mặt trời
    const heart = (x, y, s) => { c.beginPath(); c.moveTo(x, y + 22 * s); c.bezierCurveTo(x - 40 * s, y - 6 * s, x - 18 * s, y - 34 * s, x, y - 14 * s); c.bezierCurveTo(x + 18 * s, y - 34 * s, x + 40 * s, y - 6 * s, x, y + 22 * s); c.stroke(); };
    heart(-18, 30, 1.2); heart(18, 30, 1.2);
    c.beginPath(); c.arc(0, -52, 16, 0, Math.PI * 2); c.stroke(); sunRays(c, 0, -52, 22, 34, 12);
  },
  (c) => { // Cỗ Xe: bánh xe dưới ngôi sao
    c.beginPath(); c.arc(0, 26, 46, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(0, 26, 8, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 8, 26 + Math.sin(a) * 8); c.lineTo(Math.cos(a) * 46, 26 + Math.sin(a) * 46); c.stroke(); }
    star(c, 0, -56, 20, 8, 5); c.stroke();
  },
  (c) => { // Sức Mạnh: vô cực trên đoá hoa
    c.beginPath(); c.moveTo(0, -60);
    c.bezierCurveTo(18, -84, 44, -72, 30, -60); c.bezierCurveTo(44, -48, 18, -36, 0, -60);
    c.bezierCurveTo(-18, -84, -44, -72, -30, -60); c.bezierCurveTo(-44, -48, -18, -36, 0, -60); c.stroke();
    for (let i = 0; i < 8; i++) { c.save(); c.translate(0, 26); c.rotate((i * Math.PI) / 4); c.beginPath(); c.ellipse(0, -26, 10, 22, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    c.beginPath(); c.arc(0, 26, 9, 0, Math.PI * 2); c.fill();
  },
  (c) => { // Ẩn Sĩ: đèn lồng có ngôi sao bên trong
    c.beginPath(); c.moveTo(-30, -40); c.lineTo(30, -40); c.lineTo(38, 40); c.lineTo(-38, 40); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(-20, -40); c.lineTo(-12, -62); c.lineTo(12, -62); c.lineTo(20, -40); c.stroke();
    c.beginPath(); c.arc(0, -72, 10, Math.PI, 0); c.stroke();
    star(c, 0, 2, 22, 9, 6); c.fill();
    c.beginPath(); c.moveTo(-44, 52); c.lineTo(44, 52); c.stroke();
  },
  (c) => { // Bánh Xe Số Phận: vòng tám nan như vòng hoàng đạo
    for (const r of [70, 54, 18]) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); }
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.beginPath(); c.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); c.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); c.stroke(); c.beginPath(); c.arc(Math.cos(a + 0.39) * 62, Math.sin(a + 0.39) * 62, 3, 0, Math.PI * 2); c.fill(); }
  },
  (c) => { // Công Lý: cán cân và thanh gươm
    c.beginPath(); c.moveTo(0, -70); c.lineTo(0, 70); c.moveTo(-62, -40); c.lineTo(62, -40); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 62, -40); c.lineTo(s * 44, 6); c.moveTo(s * 62, -40); c.lineTo(s * 80, 6); c.stroke(); c.beginPath(); c.arc(s * 62, 6, 18, 0, Math.PI); c.stroke(); }
    c.beginPath(); c.moveTo(-14, 56); c.lineTo(14, 56); c.stroke(); star(c, 0, -76, 8, 3, 4); c.fill();
  },
  (c) => { // Người Treo Ngược: cây chữ T và vầng hào quang
    c.beginPath(); c.moveTo(-60, -66); c.lineTo(60, -66); c.moveTo(-50, -66); c.lineTo(-50, 70); c.moveTo(50, -66); c.lineTo(50, 70); c.moveTo(0, -66); c.lineTo(0, -6); c.stroke();
    c.beginPath(); c.arc(0, 22, 24, 0, Math.PI * 2); c.stroke(); sunRays(c, 0, 22, 30, 42, 14, false);
  },
  (c) => { // Cái Chết: mặt trời mọc giữa hai tháp, đoá hồng
    for (const x of [-56, 56]) { c.strokeRect(x - 12, -10, 24, 72); c.beginPath(); c.moveTo(x - 12, -10); c.lineTo(x, -26); c.lineTo(x + 12, -10); c.stroke(); }
    c.beginPath(); c.arc(0, 20, 30, Math.PI, 0); c.stroke(); sunRays(c, 0, 20, 36, 52, 18); c.beginPath(); c.moveTo(-80, 20); c.lineTo(80, 20); c.stroke();
    for (let i = 0; i < 5; i++) { c.save(); c.translate(0, -58); c.rotate((i * Math.PI * 2) / 5); c.beginPath(); c.ellipse(0, -10, 7, 11, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
  },
  (c) => { // Tiết Độ: hai chiếc cốc rót nước cho nhau
    const cup = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-16, -20); c.quadraticCurveTo(-16, 16, 0, 18); c.quadraticCurveTo(16, 16, 16, -20); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(0, 18); c.lineTo(0, 32); c.moveTo(-10, 32); c.lineTo(10, 32); c.stroke(); c.restore(); };
    cup(-40, -40, 0.5); cup(40, 40, -0.4);
    c.beginPath(); c.moveTo(-26, -52); c.bezierCurveTo(10, -40, -10, 10, 30, 22); c.stroke();
    star(c, 0, -80, 9, 3.5, 4); c.fill();
  },
  (c) => { // Ác Quỷ: trăng sừng và xiềng xích
    c.beginPath(); c.arc(0, -36, 26, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.beginPath(); c.moveTo(-26, -40); c.quadraticCurveTo(-40, -70, -22, -84); c.moveTo(26, -40); c.quadraticCurveTo(40, -70, 22, -84); c.stroke();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-30 + i * 20, 30 + (i % 2) * 6, 12, 7, 0, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(-60, 60); c.lineTo(60, 60); c.stroke();
  },
  (c) => { // Tòa Tháp: tháp và tia sét
    c.beginPath(); c.moveTo(-26, 76); c.lineTo(-20, -40); c.lineTo(20, -40); c.lineTo(26, 76); c.stroke();
    c.beginPath(); c.moveTo(-28, -40); c.lineTo(-20, -56); c.lineTo(20, -56); c.lineTo(28, -40); c.stroke();
    for (const y of [-10, 26]) { c.strokeRect(-7, y, 14, 18); }
    c.beginPath(); c.moveTo(58, -88); c.lineTo(24, -48); c.lineTo(44, -48); c.lineTo(8, -4); c.stroke();
    for (const [x, y] of [[-48, -20], [-60, 10], [54, 20]]) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
  },
  (c) => { // Ngôi Sao: sao tám cánh và bảy sao nhỏ
    star(c, 0, -10, 46, 16, 8); c.stroke(); star(c, 0, -10, 22, 8, 8); c.fill();
    for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; star(c, Math.cos(a) * 72, 30 + Math.sin(a) * -30 + 30, 7, 2.5, 4); c.fill(); }
  },
  (c) => { // Mặt Trăng: trăng khuyết, giọt sương, hai tháp
    c.beginPath(); c.arc(0, -36, 34, 0, Math.PI * 2); c.stroke(); crescent(c, -4, -36, 27, 16); c.fill();
    for (let i = 0; i < 5; i++) { const x = -32 + i * 16; c.beginPath(); c.moveTo(x, 10); c.quadraticCurveTo(x + 5, 20, x, 24); c.quadraticCurveTo(x - 5, 20, x, 10); c.stroke(); }
    for (const x of [-60, 60]) { c.strokeRect(x - 10, 34, 20, 44); c.beginPath(); c.moveTo(x - 10, 34); c.lineTo(x, 22); c.lineTo(x + 10, 34); c.stroke(); }
  },
  (c) => { // Mặt Trời: vầng dương rực rỡ
    c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.fill();
    sunRays(c, 0, 0, 42, 80, 24);
  },
  (c) => { // Phán Xét: đôi cánh và chiếc kèn
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * 8, -30 + i * 6); c.quadraticCurveTo(s * (40 + i * 10), -70 + i * 14, s * (70 - i * 6), -10 + i * 18); c.stroke(); }
    c.beginPath(); c.moveTo(-10, 10); c.lineTo(40, 60); c.lineTo(56, 44); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(-10, 10); c.lineTo(-40, -6); c.stroke();
    sunRays(c, 62, 52, 22, 36, 8, false);
  },
  (c) => { // Thế Giới: vòng nguyệt quế ôm ngôi sao
    c.beginPath(); c.ellipse(0, 0, 52, 76, 0, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const x = Math.cos(a) * 52; const y = Math.sin(a) * 76; c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.beginPath(); c.ellipse(-6, 0, 4, 9, 0.6, 0, Math.PI * 2); c.stroke(); c.restore(); }
    star(c, 0, 0, 26, 10, 5); c.fill();
  },
];

function paintBack(ctx, w, h) {
  paintGround(ctx, w, h, 7, ['#4a3794', '#170f38']);
  const gold = goldStroke(ctx, w, h);
  frame(ctx, w, h, gold);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = gold;
  ctx.fillStyle = gold;
  ctx.shadowColor = 'rgba(255, 210, 130, 0.7)';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 81, Math.sin(a) * 81, 1.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.lineWidth = 1.6;
  sunRays(ctx, 0, 0, 34, 70, 32);
  star(ctx, 0, 0, 30, 12, 8); ctx.fill();
  ctx.fillStyle = '#21184d';
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = gold;
  crescent(ctx, -2, 0, 9, 6); ctx.fill();
  for (const y of [-170, 170]) { star(ctx, 0, y, 14, 5, 4); ctx.fill(); ctx.beginPath(); ctx.arc(0, y, 22, 0, Math.PI * 2); ctx.stroke(); }
  for (const x of [-95, 95]) for (const y of [-130, 130]) { star(ctx, x, y, 5, 2, 4); ctx.fill(); }
  ctx.restore();
}

function paintFace(ctx, w, h, id, fonts) {
  const card = CARDS[id];
  paintGround(ctx, w, h, 101 + id * 17, ['#2d2468', '#0f0b26']);
  const gold = goldStroke(ctx, w, h);
  frame(ctx, w, h, gold);
  ctx.save();
  // Quầng sáng sau biểu tượng.
  const halo = ctx.createRadialGradient(w / 2, h * 0.45, 4, w / 2, h * 0.45, 120);
  halo.addColorStop(0, 'rgba(255, 214, 150, 0.32)');
  halo.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 30px ${fonts.title}`;
  ctx.fillText(card.n, w / 2, 56);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(w / 2 - 50, 80); ctx.lineTo(w / 2 + 50, 80); ctx.stroke();
  ctx.translate(w / 2, h * 0.45);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 205, 120, 0.8)';
  ctx.shadowBlur = 12;
  SYMBOLS[id](ctx);
  ctx.restore();
  // Băng tên.
  ctx.save();
  ctx.fillStyle = 'rgba(10, 6, 30, 0.55)';
  roundRect(ctx, 30, h - 112, w - 60, 72, 10);
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#f6e3b0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 30;
  ctx.font = `600 ${size}px ${fonts.title}`;
  while (ctx.measureText(card.name).width > w - 80 && size > 18) ctx.font = `600 ${--size}px ${fonts.title}`;
  ctx.fillText(card.name, w / 2, h - 86);
  ctx.fillStyle = 'rgba(246, 227, 176, 0.7)';
  ctx.font = `italic 500 17px ${fonts.title}`;
  ctx.fillText(card.en, w / 2, h - 58);
  ctx.restore();
}

export function paintAtlas(fonts = { title: '"Cormorant Garamond", Georgia, serif' }) {
  const canvas = document.createElement('canvas');
  canvas.width = CELL.w * ATLAS_COLS;
  canvas.height = CELL.h * ATLAS_ROWS;
  const ctx = canvas.getContext('2d');
  const { w, h } = CARD_PX;
  const at = (cell, fn) => {
    const ox = (cell % ATLAS_COLS) * CELL.w + (CELL.w - w) / 2;
    const oy = Math.floor(cell / ATLAS_COLS) * CELL.h + (CELL.h - h) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    fn();
    ctx.restore();
  };
  const clipCard = (fn) => () => {
    roundRect(ctx, 0, 0, w, h, 18);
    ctx.save();
    ctx.clip();
    fn();
    ctx.restore();
    // Viền mép thẻ.
    roundRect(ctx, 0.5, 0.5, w - 1, h - 1, 18);
    ctx.strokeStyle = 'rgba(255, 230, 180, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  at(CELL_BACK, clipCard(() => paintBack(ctx, w, h)));
  for (let id = 0; id < CARDS.length; id++) at(id + 1, clipCard(() => paintFace(ctx, w, h, id, fonts)));
  at(CELL_SHADOW, () => {
    if ('filter' in ctx) {
      ctx.filter = 'blur(10px)';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      roundRect(ctx, 22, 22, w - 44, h - 44, 18);
      ctx.fill();
      ctx.filter = 'none';
    } else {
      // Trình duyệt không hỗ trợ filter: làm mềm bằng nhiều lớp mờ chồng nhau.
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        roundRect(ctx, 22 - i * 2, 22 - i * 2, w - 44 + i * 4, h - 44 + i * 4, 18 + i * 2);
        ctx.fill();
      }
    }
  });
  at(CELL_GLOW, () => {
    ctx.shadowColor = 'rgba(255, 214, 140, 1)';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = 'rgba(255, 224, 160, 0.9)';
    ctx.lineWidth = 8;
    roundRect(ctx, 14, 14, w - 28, h - 28, 18);
    ctx.stroke();
  });
  return canvas;
}
