// Khung xương 2.5D của nhân vật, đo trực tiếp trên ảnh concept (1672×941 px).
// Mọi toạ độ là pixel của ảnh gốc: x sang phải, y đi xuống.
// Góc tính bằng radian theo atan2(dy, dx) trong hệ toạ độ ảnh.
// Đổi ảnh concept thì phải đo lại các số này (bảng Khớp → "Hiện khung xương trên ảnh" để so).

export const IMAGE = { w: 1672, h: 941 };

export const RIG = {
  // Mắt: tâm = trung điểm hai khoé, hw = nửa khoảng cách hai khoé,
  // top/bot = mép mí trên/mí dưới (chỗ mi gặp nhãn cầu) so với đường nối khoé,
  // skew = mí trên cao hơn về phía u > 0, lash = độ dày hàng mi trên (giữ nguyên khi chớp).
  eyes: [
    { c: [699.5, 237.85], ang: 0.111, hw: 34.7, top: 13.8, bot: 9.8, skew: 0.2, lash: 5 },
    { c: [838.5, 218.75], ang: -0.341, hw: 29.2, top: 19.3, bot: 3.5, skew: 0.25, lash: 8 },
  ],
  // Miệng: khe môi là hai đường cong bậc ba theo t = (x - cx) / hw (đo trên ảnh).
  // hi = mép dưới môi trên, lo = mép trên môi dưới. jaw = độ hạ hàm tối đa (px).
  mouth: { cx: 802.5, hw: 58.5, hi: [369.764, -9.03, -9.179, -2.464], lo: [374.265, -9.574, -13.177, -2.181], jaw: 9 },
  brows: [
    { c: [700, 198], r: [50, 14], ang: 0.05 },
    { c: [848, 177], r: [56, 14], ang: -0.2 },
  ],
  face: { c: [795, 300], r: [125, 160], ang: -0.17 },
  nose: [790, 312],
  // Đầu xoay quanh điểm tì lên lòng bàn tay.
  head: { c: [790, 245], r: [195, 240], ang: -0.17, pivot: [722, 440] },
  hand: { c: [680, 420], r: [100, 88] },
  forearm: { a: [748, 482], b: [672, 725], r: 50 },
  elbow: [640, 845],
  fingers: { c: [650, 364], r: 30 },
  torso: { c: [850, 590], r: [430, 230] },
  hairL: { a: [565, 260], b: [520, 780], r: 70 },
  hairR: { a: [962, 300], b: [1010, 800], r: 70 },
  veilL: { a: [430, 150], b: [300, 820], r: 120 },
  veilR: { a: [1090, 320], b: [1260, 820], r: 120 },
  lavL: [0, 270, 220, 650],
  lavR: [1360, 190, 1672, 570],
  cat: { c: [1505, 790], r: [205, 145], base: [1500, 905] },
  catEar: { c: [1617, 706], r: [42, 48], pivot: [1608, 752] },
  ball: { c: [1122, 942], r: 176 },
  wheel: { c: [1326, 104], r: 292 },
  lantern: [106, 66],
  candle: [131, 648],
  flame: { c: [131, 642], r: [12, 24] },
};

const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const v2 = ([x, y]) => `vec2(${f(x)}, ${f(y)})`;
const v4 = ([a, b, c, d]) => `vec4(${f(a)}, ${f(b)}, ${f(c)}, ${f(d)})`;

function eyeConsts(i, e) {
  return `
const vec2 EYE${i}_C = ${v2(e.c)};
const vec4 EYE${i}_S = ${v4([e.ang, e.hw, e.top, e.bot])};
const vec2 EYE${i}_K = ${v2([e.skew, e.lash])};`;
}

const R = RIG;

// Shader vẽ ảnh: với mỗi điểm ảnh đầu ra, đi ngược chuỗi biến dạng để tìm điểm lấy mẫu trong ảnh gốc.
// Thứ tự thuận: mắt → miệng → ngón tay → mày → quay mặt → nghiêng đầu → ngả người → thở → môi trường.
export const PHOTO_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uImg;
uniform sampler2D uGlow;
uniform vec2 uCanvas;
uniform vec2 uViewOrigin;
uniform float uViewScale;
uniform float uTime;
uniform float uLean, uRoll, uJaw, uWide, uBrow, uBreath, uTap, uEar, uFlicker, uMagic;
uniform vec2 uTurn, uBlink, uGaze;
out vec4 outColor;

const vec2 IMG = vec2(${f(IMAGE.w)}, ${f(IMAGE.h)});
${eyeConsts(0, R.eyes[0])}
${eyeConsts(1, R.eyes[1])}
const vec2 M_X = ${v2([R.mouth.cx, R.mouth.hw])};
const vec4 M_HI = ${v4(R.mouth.hi)};
const vec4 M_LO = ${v4(R.mouth.lo)};
const float M_JAW = ${f(R.mouth.jaw)};
const vec2 BROW0_C = ${v2(R.brows[0].c)}; const vec2 BROW0_R = ${v2(R.brows[0].r)}; const float BROW0_A = ${f(R.brows[0].ang)};
const vec2 BROW1_C = ${v2(R.brows[1].c)}; const vec2 BROW1_R = ${v2(R.brows[1].r)}; const float BROW1_A = ${f(R.brows[1].ang)};
const vec2 FACE_C = ${v2(R.face.c)}; const vec2 FACE_R = ${v2(R.face.r)}; const float FACE_A = ${f(R.face.ang)};
const vec2 NOSE = ${v2(R.nose)};
const vec2 HEAD_C = ${v2(R.head.c)}; const vec2 HEAD_R = ${v2(R.head.r)}; const float HEAD_A = ${f(R.head.ang)};
const vec2 PIVOT = ${v2(R.head.pivot)};
const vec2 HAND_C = ${v2(R.hand.c)}; const vec2 HAND_R = ${v2(R.hand.r)};
const vec2 ARM_A = ${v2(R.forearm.a)}; const vec2 ARM_B = ${v2(R.forearm.b)}; const float ARM_R = ${f(R.forearm.r)};
const vec2 ELBOW = ${v2(R.elbow)};
const vec2 FING_C = ${v2(R.fingers.c)}; const float FING_R = ${f(R.fingers.r)};
const vec2 TORSO_C = ${v2(R.torso.c)}; const vec2 TORSO_R = ${v2(R.torso.r)};
const vec2 HAIRL_A = ${v2(R.hairL.a)}; const vec2 HAIRL_B = ${v2(R.hairL.b)}; const float HAIRL_R = ${f(R.hairL.r)};
const vec2 HAIRR_A = ${v2(R.hairR.a)}; const vec2 HAIRR_B = ${v2(R.hairR.b)}; const float HAIRR_R = ${f(R.hairR.r)};
const vec2 VEILL_A = ${v2(R.veilL.a)}; const vec2 VEILL_B = ${v2(R.veilL.b)}; const float VEILL_R = ${f(R.veilL.r)};
const vec2 VEILR_A = ${v2(R.veilR.a)}; const vec2 VEILR_B = ${v2(R.veilR.b)}; const float VEILR_R = ${f(R.veilR.r)};
const vec4 LAV_L = ${v4(R.lavL)};
const vec4 LAV_R = ${v4(R.lavR)};
const vec2 CAT_C = ${v2(R.cat.c)}; const vec2 CAT_R = ${v2(R.cat.r)}; const vec2 CAT_BASE = ${v2(R.cat.base)};
const vec2 EAR_C = ${v2(R.catEar.c)}; const vec2 EAR_R = ${v2(R.catEar.r)}; const vec2 EAR_P = ${v2(R.catEar.pivot)};
const vec2 BALL_C = ${v2(R.ball.c)}; const float BALL_R = ${f(R.ball.r)};
const vec2 WHEEL_C = ${v2(R.wheel.c)}; const float WHEEL_R = ${f(R.wheel.r)};
const vec2 LANTERN = ${v2(R.lantern)};
const vec2 CANDLE = ${v2(R.candle)};
const vec2 FLAME_C = ${v2(R.flame.c)}; const vec2 FLAME_R = ${v2(R.flame.r)};

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ell(vec2 p, vec2 c, vec2 r, float a, float fe) {
  vec2 d = rot(-a) * (p - c);
  float e = length(d / r);
  return 1.0 - smoothstep(1.0 - fe, 1.0 + fe, e);
}
float cap(vec2 p, vec2 a, vec2 b, float r, float fe) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return 1.0 - smoothstep(r * (1.0 - fe), r * (1.0 + fe), length(pa - ba * h));
}
float box(vec2 p, vec4 b, float fe) {
  vec2 lo = smoothstep(b.xy - fe, b.xy + fe, p);
  vec2 hi = 1.0 - smoothstep(b.zw - fe, b.zw + fe, p);
  return lo.x * lo.y * hi.x * hi.y;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float poly3(vec4 c, float t) { return c.x + t * (c.y + t * (c.z + t * c.w)); }

// Độ hạ thuận (px, theo trục y) tại cột t, độ cao v tính từ mép trên môi dưới (v > 0 là phía cằm).
// Răng và môi trên đứng yên; dải tối ở mép môi dưới bị kéo giãn thành lòng miệng.
float mouthD(float t, float v) {
  float at = abs(t);
  float hl = 1.0 - smoothstep(0.55, 1.08, at);
  float hj = 1.0 - smoothstep(0.85, 1.7, at);
  float h = mix(hl, hj, smoothstep(10.0, 38.0, v));
  float low = smoothstep(-1.6, 1.4, v) * (1.0 - smoothstep(62.0, 115.0, v));
  return uJaw * M_JAW * low * h;
}

// Nghịch đảo biến dạng miệng. inner.x = mức phủ lòng miệng (khe môi bị kéo giãn), inner.y = vị trí từ răng (0) xuống môi dưới (1).
vec2 mouthInv(vec2 q, out vec2 inner) {
  inner = vec2(0.0);
  float t = (q.x - M_X.x) / M_X.y;
  if (abs(t) > 1.9) return q;
  float tc = clamp(t, -1.0, 1.0);
  float lo = poly3(M_LO, tc);
  float v = q.y - lo;
  if (v < -40.0 || v > 130.0) return q;
  float hi = poly3(M_HI, tc);
  // Bè ra / chu tròn: kéo ngang quanh tâm miệng trong dải môi.
  float band = 1.0 - smoothstep(14.0, 32.0, abs(q.y - 0.5 * (hi + lo)));
  q.x -= uWide * 3.2 * tc * (1.0 - smoothstep(0.9, 1.5, abs(t))) * band;
  // f(v) = v + D(v) đơn điệu tăng nên tìm nghịch đảo bằng chia đôi.
  float a = v - 12.0, b = v + 12.0;
  for (int i = 0; i < 14; i++) {
    float m = 0.5 * (a + b);
    if (m + mouthD(t, m) < v) a = m; else b = m;
  }
  float sv = 0.5 * (a + b);
  float stretch = 1.0 + (mouthD(t, sv + 0.25) - mouthD(t, sv - 0.25)) * 2.0;
  float fa = -1.6 + mouthD(t, -1.6), fb = 1.4 + mouthD(t, 1.4);
  inner = vec2(clamp((stretch - 1.0) * 0.45, 0.0, 1.0), clamp((v - fa) / max(fb - fa, 1e-3), 0.0, 1.0));
  q.y = lo + sv;
  return q;
}

// Nghịch đảo mắt: mí trên trượt xuống che nhãn cầu (chớp), con ngươi dịch trong khoé (liếc).
// Hàng mi trên tịnh tiến nguyên khối; chỉ phần da mí phía trên hàng mi bị kéo giãn.
vec2 eyeInv(vec2 q, vec2 c, vec4 s, vec2 k, float blink, vec2 gaze) {
  float ang = s.x, hw = s.y, hTop = s.z, hBot = s.w, skew = k.x, lash = k.y;
  vec2 l = rot(-ang) * (q - c);
  float u = l.x / hw;
  float reach = hTop * 1.8 + lash + 4.0;
  if (abs(u) > 1.45 || l.y < -reach || l.y > hBot + 12.0) return q;
  vec2 gz = rot(-ang) * gaze;
  float uc = clamp(u, -1.0, 1.0);
  float prof = 1.0 - uc * uc;
  float top = -hTop * pow(prof, 0.65) * (1.0 + skew * uc);
  float bot = hBot * pow(prof, 0.75);
  float lid = mix(top + max(gz.y, 0.0) * 0.7 * prof, bot + 0.8, blink);
  lid = max(lid, top);
  float d = lid - top;
  float lashTop = top - lash;
  float brow = lashTop - hTop * 0.8;
  float hf = 1.0 - smoothstep(0.95, 1.4, abs(u));
  float v = l.y;
  if (v < lid && v > brow) {
    float sv;
    if (v >= lid - lash) sv = v - d;
    else sv = brow + (v - brow) * (lashTop - brow) / max(lashTop + d - brow, 1e-3);
    l.y = mix(v, sv, hf);
  } else if (v >= lid && v <= bot) {
    float tt = (v - top) / max(bot - top, 1e-3);
    float wv = smoothstep(0.0, 0.35, tt) * smoothstep(1.0, 0.72, tt);
    float wu = 1.0 - smoothstep(0.5, 0.92, abs(u));
    l -= gz * wv * wu;
  }
  return c + rot(ang) * l;
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y);
  vec2 p = uViewOrigin + frag * uViewScale;
  vec2 q = p;
  float t = uTime;

  // --- Môi trường: oải hương, voan, tóc, mèo, nến, quả cầu.
  float lavL = box(q, LAV_L, 18.0) * smoothstep(LAV_L.w, LAV_L.y, q.y);
  float lavR = box(q, LAV_R, 18.0) * smoothstep(LAV_R.w, LAV_R.y, q.y);
  q.x -= (sin(t * 0.9 + q.y * 0.013) * 2.2 + sin(t * 1.7 + q.x * 0.05) * 0.6) * lavL;
  q.x -= (sin(t * 0.8 + q.y * 0.012 + 1.7) * 2.2 + sin(t * 1.5 + q.x * 0.05) * 0.6) * lavR;
  q.x -= sin(t * 0.55 + q.y * 0.009) * 1.6 * cap(q, VEILL_A, VEILL_B, VEILL_R, 0.5);
  q.x -= sin(t * 0.5 + q.y * 0.008 + 2.0) * 1.6 * cap(q, VEILR_A, VEILR_B, VEILR_R, 0.5);
  float hairM = cap(q, HAIRL_A, HAIRL_B, HAIRL_R, 0.5) + cap(q, HAIRR_A, HAIRR_B, HAIRR_R, 0.5);
  q.x -= sin(t * 0.7 + q.y * 0.012) * 1.1 * hairM * smoothstep(300.0, 700.0, q.y);
  float cm = ell(q, CAT_C, CAT_R, 0.0, 0.35);
  q = CAT_BASE + (q - CAT_BASE) / (1.0 + 0.012 * sin(t * 1.25) * cm);
  float em = ell(q, EAR_C, EAR_R, 0.0, 0.4);
  q = EAR_P + rot(-uEar * 0.14 * em) * (q - EAR_P);
  float fm = ell(q, FLAME_C, FLAME_R, 0.0, 0.5);
  q.x -= sin(t * 11.0 + q.y * 0.35) * 1.3 * fm * clamp((FLAME_C.y + FLAME_R.y - q.y) / (2.0 * FLAME_R.y), 0.0, 1.0);
  vec2 bd = q - BALL_C;
  float br = length(bd) / BALL_R;
  // Lõi quả cầu xoay qua lại thật chậm, biên độ nhỏ; viền và vệt phản chiếu phía trên đứng yên.
  float swirl = (sin(t * 0.21) * 0.6 + sin(t * 0.13 + 1.0) * 0.4) * 0.16 * (1.0 - smoothstep(0.45, 0.8, br));
  q = BALL_C + rot(-swirl) * bd;

  // --- Nhân vật (ngược thứ tự thuận).
  q.y += uBreath * 1.4 * ell(q, TORSO_C, TORSO_R, 0.0, 0.45);
  float lm = max(max(ell(q, HEAD_C, HEAD_R * 1.08, HEAD_A, 0.3), ell(q, HAND_C, HAND_R, 0.0, 0.35)),
                 cap(q, ARM_A, ARM_B, ARM_R, 0.45));
  q = ELBOW + rot(-uLean * lm) * (q - ELBOW);
  float hm = ell(q, HEAD_C, HEAD_R, HEAD_A, 0.28);
  q = PIVOT + rot(-uRoll * hm) * (q - PIVOT);
  float fk = ell(q, FACE_C, FACE_R, FACE_A, 0.35);
  vec2 nd = q - NOSE;
  float ng = exp(-dot(nd, nd) / (2.0 * 75.0 * 75.0));
  q -= vec2(uTurn.x * 6.0, uTurn.y * 4.5) * fk * (0.3 + 0.7 * ng);
  q.y += uBrow * 3.0 * (ell(q, BROW0_C, BROW0_R * 1.7, BROW0_A, 0.6) + ell(q, BROW1_C, BROW1_R * 1.7, BROW1_A, 0.6));
  q -= vec2(1.2, -1.8) * uTap * ell(q, FING_C, vec2(FING_R), 0.0, 0.6);
  vec2 inner;
  q = mouthInv(q, inner);
  q = eyeInv(q, EYE0_C, EYE0_S, EYE0_K, uBlink.x, uGaze);
  q = eyeInv(q, EYE1_C, EYE1_S, EYE1_K, uBlink.y, uGaze);

  vec2 uv = q / IMG;
  vec3 col = texture(uImg, uv).rgb;
  vec4 g = texture(uGlow, uv);
  vec3 mouthCol = mix(vec3(0.13, 0.04, 0.05), vec3(0.45, 0.16, 0.17), smoothstep(0.45, 1.0, inner.y) * 0.75);
  col = mix(col, mouthCol * (0.75 + 0.25 * col), inner.x * 0.88);

  // --- Ánh sáng.
  float L = lum(col);
  vec2 dl = p - LANTERN, dc = p - CANDLE;
  float warm = (uFlicker - 1.0) * (exp(-dot(dl, dl) / (2.0 * 280.0 * 280.0)) * 1.3 + exp(-dot(dc, dc) / (2.0 * 110.0 * 110.0)) * 1.6);
  col *= 1.0 + warm * vec3(1.0, 0.8, 0.55);
  col += g.rgb * (0.22 + 0.45 * uMagic + 0.6 * max(warm, 0.0));

  // Lấp lánh: điểm nhỏ sáng hơn hẳn vùng quanh nó; bỏ qua khuôn mặt và các mảng sáng lớn (ngọn lửa, đèn).
  float zone = 1.0 - ell(p, FACE_C, FACE_R * 1.2, FACE_A, 0.2);
  float spark = smoothstep(0.10, 0.30, L - g.a) * zone * (1.0 - smoothstep(0.55, 0.8, g.a));
  float ph = vnoise(p * 0.35);
  float tw = pow(0.5 + 0.5 * sin(t * (1.5 + ph * 3.0) + ph * 40.0), 3.0);
  col += spark * tw * 0.4 * vec3(1.0, 0.95, 1.1);

  // Vòng hoàng đạo: một vệt sáng quét qua các nét vàng.
  vec2 dw = p - WHEEL_C;
  float wr = length(dw) / WHEEL_R;
  float beam = pow(max(0.0, cos(atan(dw.y, dw.x) - t * 0.35)), 24.0) * smoothstep(0.25, 0.35, wr) * (1.0 - smoothstep(0.98, 1.05, wr));
  float gold = clamp((col.r - col.b) * 3.0, 0.0, 1.0) * smoothstep(0.3, 0.6, L);
  col += beam * gold * 0.55 * vec3(1.0, 0.82, 0.5);
  col += vec3(0.9, 0.85, 1.0) * exp(-dot(dw, dw) / (2.0 * 16.0 * 16.0)) * (0.25 + 0.2 * sin(t * 1.3));

  // Quả cầu sáng lên khi tráo bài.
  float bm = 1.0 - smoothstep(0.2, 0.92, length(p - BALL_C) / BALL_R);
  col += vec3(0.45, 0.4, 1.0) * bm * (0.06 + 0.04 * sin(t * 0.8) + 0.3 * uMagic);

  vec2 sv2 = frag / uCanvas - 0.5;
  col *= 1.0 - dot(sv2, sv2) * 0.35;
  col += (hash(frag + fract(t) * 100.0) - 0.5) * 0.022;
  outColor = vec4(col, 1.0);
}`;

export const FULLSCREEN_VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
