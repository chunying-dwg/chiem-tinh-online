// Khẩu hình tiếng Việt: tách âm tiết, đoán độ mở miệng và dáng môi, dựng dòng thời gian khẩu hình.
// Tiếng Việt là ngôn ngữ đơn âm tiết nên mỗi "từ" viết liền là một âm tiết.

const TONE_MARKS = /[̣̀́̃̉]/g;

// Bỏ dấu thanh, giữ dấu mũ/móc/trăng (â, ê, ô, ơ, ư, ă) vì chúng đổi nguyên âm.
export function stripTones(s) {
  return s.normalize('NFD').replace(TONE_MARKS, '').normalize('NFC');
}

// Độ mở hàm (0..1) và dáng môi (+ bè ngang, − tròn chu) của nguyên âm chính.
const OPEN = { a: 1, ă: 0.85, â: 0.6, e: 0.72, ê: 0.52, i: 0.3, y: 0.3, o: 0.78, ô: 0.55, ơ: 0.58, u: 0.36, ư: 0.42 };
const SHAPE = { a: 0.1, ă: 0.1, â: 0, e: 0.55, ê: 0.5, i: 0.8, y: 0.8, o: -0.6, ô: -0.75, ơ: -0.1, u: -0.9, ư: 0.1 };

// Khẩu hình chuẩn Oculus (15 khẩu hình: sil PP FF TH DD kk CH SS nn RR aa E I O U) cho nguyên âm chính
// kèm độ mạnh, và cho phụ âm đầu / âm cuối. Giọng chuẩn là giọng Bắc (d, gi, r đọc gần như /z/).
const VOWEL_VIS = { a: ['aa', 1], ă: ['aa', 0.85], â: ['aa', 0.55], e: ['E', 0.95], ê: ['E', 0.75], i: ['I', 0.85], y: ['I', 0.85], o: ['O', 1], ô: ['O', 0.8], ơ: ['E', 0.55], u: ['U', 0.95], ư: ['I', 0.6] };
const ONSET_VIS = [
  [/^(ngh|ng|gh|kh|qu|[ckgqh])/, 'kk'],
  [/^nh/, 'nn'],
  [/^(ph|[vf])/, 'FF'],
  [/^(tr|ch)/, 'CH'],
  [/^(gi|[dsxr])/, 'SS'],
  [/^(th|[tđnl])/, 'DD'],
  [/^[mbp]/, 'PP'],
];
const CODA_VIS = { m: 'PP', p: 'PP', n: 'nn', t: 'DD', ng: 'kk', c: 'kk', nh: 'nn', ch: 'CH' };

export function viseme(word) {
  const w = stripTones(word.toLowerCase());
  let onset = null;
  if (/^(ph|v|f)/.test(w)) onset = 'teeth';
  else if (/^[mbp]/.test(w)) onset = 'close';
  const onsetVis = ONSET_VIS.find(([re]) => re.test(w))?.[1] ?? null;
  const core = w.replace(/^qu/, 'q').replace(/^gi(?=[aăâeêoôơuư])/, 'g');
  const m = core.match(/[aăâeêioôơuưy]+/);
  if (!m) return { open: 0.35, shape: 0, onset, coda: null, glide: null, vis: { onset: onsetVis, vowel: 'E', weight: 0.4, coda: null, glide: null } };
  const vs = m[0];
  const main = [...vs].reduce((best, ch) => (OPEN[ch] > OPEN[best] ? ch : best), vs[0]);
  const tail = core.slice(m.index + vs.length);
  let coda = null;
  if (/^[mp]$/.test(tail)) coda = 'close';
  else if (/^(n|ng|nh|t|c|ch)$/.test(tail)) coda = 'half';
  const last = vs[vs.length - 1];
  const glideCh = vs.length > 1 && last !== main ? last : null;
  const [vowel, weight] = VOWEL_VIS[main];
  return {
    open: OPEN[main],
    shape: SHAPE[main],
    onset,
    coda,
    glide: glideCh ? SHAPE[glideCh] : null,
    vis: { onset: onsetVis, vowel, weight, coda: CODA_VIS[tail] ?? null, glide: glideCh ? VOWEL_VIS[glideCh][0] : null },
  };
}

// Tách từ kèm vị trí ký tự (để khớp với sự kiện boundary của Web Speech) và độ ngắt sau từ.
export function tokenize(text) {
  const out = [];
  const re = /[\p{L}\p{N}]+/gu;
  let m;
  while ((m = re.exec(text))) out.push({ word: m[0], index: m.index, end: m.index + m[0].length, pause: 0 });
  for (let i = 0; i < out.length; i++) {
    const gap = text.slice(out[i].end, i + 1 < out.length ? out[i + 1].index : text.length);
    if (/[.!?…]/.test(gap)) out[i].pause = 0.42;
    else if (/[,;:–—]/.test(gap)) out[i].pause = 0.22;
  }
  return out;
}

// Số viết bằng chữ số đọc thành nhiều âm tiết ("2026" ≈ 7 âm tiết).
function syllablesOf(word) {
  return /^\d+$/.test(word) ? Math.max(1, Math.round(word.length * 1.6)) : 1;
}

export function buildTimeline(text, { syllable = 0.21 } = {}) {
  const items = [];
  let t = 0;
  for (const tk of tokenize(text)) {
    const n = syllablesOf(tk.word);
    const dur = syllable * n * (0.8 + Math.min(tk.word.length, 7) * 0.05);
    items.push({ ...viseme(tk.word), syllables: n, start: t, dur, index: tk.index, end: tk.end, word: tk.word });
    t += dur + tk.pause;
  }
  return { items, total: t };
}

// Chỉ số âm tiết đang nói tại thời điểm t (âm tiết cuối cùng đã bắt đầu), -1 nếu chưa bắt đầu.
export function itemAt(tl, t) {
  let lo = 0;
  let hi = tl.items.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (tl.items[mid].start <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

// Âm tiết chứa ký tự charIndex (sự kiện boundary trả về vị trí đầu từ).
export function itemForChar(tl, charIndex) {
  for (let i = 0; i < tl.items.length; i++) if (tl.items[i].end > charIndex) return i;
  return tl.items.length - 1;
}

// Khẩu hình tại thời điểm t: jaw < 0 là mím môi (m, b, p), 0 là môi hé như ảnh gốc.
export function mouthAt(tl, t) {
  const i = itemAt(tl, t);
  if (i < 0) return { jaw: 0, wide: 0, index: -1 };
  const it = tl.items[i];
  const local = t - it.start;
  if (local > it.dur) return { jaw: 0, wide: 0, index: i };
  // Số nhiều âm tiết: lặp đường bao cho từng âm tiết.
  const per = it.dur / it.syllables;
  const k = (local % per) / per;
  let jaw;
  if (it.onset === 'close' && k < 0.18) jaw = -0.25;
  else if (it.onset === 'teeth' && k < 0.16) jaw = -0.1;
  else {
    const rise = Math.min(1, (k - 0.1) / 0.25);
    const fall = k > 0.72 ? (k - 0.72) / 0.28 : 0;
    const end = it.coda === 'close' ? -0.22 : it.coda === 'half' ? 0.18 : 0.05;
    jaw = it.open * 0.9 * Math.max(0, rise) * (1 - fall) + end * fall;
  }
  const wide = it.glide !== null && k > 0.55 ? it.glide : it.shape;
  return { jaw, wide, index: i };
}

// Chia đoạn dài thành câu để Web Speech không bị cắt (Chrome dừng câu nói dài quá ~15 giây).
export function splitSentences(text, max = 180) {
  const parts = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?…])\s+/u)
    .filter(Boolean);
  const out = [];
  for (const p of parts) {
    if (p.length <= max) {
      out.push(p);
      continue;
    }
    let buf = '';
    for (const piece of p.split(/(?<=[,;:])\s+/u)) {
      if (buf && (buf + ' ' + piece).length > max) {
        out.push(buf);
        buf = piece;
      } else buf = buf ? buf + ' ' + piece : piece;
    }
    if (buf) out.push(buf);
  }
  return out;
}

export const VISEMES = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Trọng số 15 khẩu hình Oculus tại thời điểm t (tổng ≤ 1) và độ mở hàm, cho nhân vật 3D.
// Trong một âm tiết: phụ âm đầu → nguyên âm (lên, giữ, xuống) → âm cuối hoặc bán âm lướt.
export function visemesAt(tl, t) {
  const out = Object.fromEntries(VISEMES.map((k) => [k, 0]));
  const i = itemAt(tl, t);
  if (i < 0 || t - tl.items[i].start > tl.items[i].dur) {
    out.sil = 1;
    return { weights: out, jaw: 0, index: i };
  }
  const it = tl.items[i];
  const per = it.dur / it.syllables;
  const k = ((t - it.start) % per) / per;
  const v = it.vis;
  const add = (key, w) => {
    if (key && w > 0) out[key] = Math.max(out[key], w);
  };
  const on = v.onset ? 1 - smooth(0.12, 0.32, k) : 0;
  add(v.onset, on);
  const body = smooth(0.08, 0.3, k) * (1 - smooth(0.68, 0.92, k));
  const glideK = v.glide ? smooth(0.5, 0.8, k) : 0;
  add(v.vowel, body * v.weight * (1 - glideK) * (1 - on * 0.6));
  add(v.glide, body * 0.8 * glideK);
  add(v.coda, smooth(0.66, 0.9, k) * 0.9);
  const sum = Object.values(out).reduce((a, b) => a + b, 0);
  if (sum > 1) for (const key of VISEMES) out[key] /= sum;
  const jaw = (out.aa * 1 + out.O * 0.8 + out.E * 0.6 + out.I * 0.35 + out.U * 0.35 + out.CH * 0.3 + out.kk * 0.35 + out.DD * 0.3 + out.SS * 0.2) * 0.9;
  return { weights: out, jaw, index: i };
}
