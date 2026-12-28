import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, itemAt, itemForChar, mouthAt, splitSentences, stripTones, tokenize, viseme } from '../src/viseme.js';

test('bỏ dấu thanh nhưng giữ nguyên âm có mũ/móc/trăng', () => {
  assert.equal(stripTones('Nguyệt'), 'Nguyêt');
  assert.equal(stripTones('những'), 'nhưng');
  assert.equal(stripTones('ẩn sĩ'), 'ân si');
  assert.equal(stripTones('Đặng'), 'Đăng');
});

test('khẩu hình theo nguyên âm chính, âm đầu và âm cuối', () => {
  assert.equal(viseme('ba').onset, 'close');
  assert.equal(viseme('ba').open, 1);
  assert.equal(viseme('phải').onset, 'teeth');
  assert.ok(viseme('đi').shape > 0.5, 'i bè môi');
  assert.ok(viseme('cũng').shape < -0.5, 'u chu môi');
  assert.equal(viseme('làm').coda, 'close');
  assert.equal(viseme('trăng').coda, 'half');
  assert.equal(viseme('quả').open, 1, 'qu: u là âm đệm, a là nguyên âm chính');
  assert.equal(viseme('gì').open, 0.3, 'gi đứng một mình: i là nguyên âm');
  assert.equal(viseme('giờ').open, 0.58, 'gi + ơ: ơ là nguyên âm chính');
});

test('tách từ có vị trí ký tự và khoảng ngắt theo dấu câu', () => {
  const t = tokenize('Chào bạn, mình là Lam Nguyệt. Hỏi đi!');
  assert.deepEqual(t.map((x) => x.word), ['Chào', 'bạn', 'mình', 'là', 'Lam', 'Nguyệt', 'Hỏi', 'đi']);
  assert.equal(t[1].pause, 0.22);
  assert.equal(t[5].pause, 0.42);
  assert.equal(t[0].pause, 0);
  assert.equal('Chào bạn, mình là Lam Nguyệt. Hỏi đi!'.slice(t[5].index, t[5].end), 'Nguyệt');
});

test('dòng thời gian tăng dần, tìm được âm tiết theo thời gian và theo ký tự', () => {
  const tl = buildTimeline('Năm 2026 sẽ rất tốt.');
  for (let i = 1; i < tl.items.length; i++) assert.ok(tl.items[i].start > tl.items[i - 1].start);
  assert.ok(tl.items[1].syllables > 3, 'số đọc thành nhiều âm tiết');
  assert.equal(itemAt(tl, -1), -1);
  assert.equal(itemAt(tl, tl.items[2].start + 0.01), 2);
  assert.equal(itemForChar(tl, 'Năm 2026 sẽ'.indexOf('sẽ')), 2);
  assert.ok(tl.total > tl.items.at(-1).start);
});

test('miệng mím ở đầu âm m/b/p, mở ở giữa âm tiết, khép khi im lặng', () => {
  const tl = buildTimeline('ba');
  const it = tl.items[0];
  assert.ok(mouthAt(tl, it.start + it.dur * 0.05).jaw < 0, 'b: mím môi');
  assert.ok(mouthAt(tl, it.start + it.dur * 0.5).jaw > 0.6, 'a: mở rộng');
  assert.equal(mouthAt(tl, it.start + it.dur + 0.5).jaw, 0);
  for (let t = 0; t < tl.total; t += 0.01) {
    const j = mouthAt(tl, t).jaw;
    assert.ok(j >= -0.3 && j <= 1, `jaw ngoài khoảng tại ${t}: ${j}`);
  }
});

test('chia câu dài để Web Speech không bị cắt', () => {
  assert.deepEqual(splitSentences('Một. Hai!  Ba?'), ['Một.', 'Hai!', 'Ba?']);
  const long = Array.from({ length: 30 }, (_, i) => `đoạn ${i}`).join(', ') + '.';
  const parts = splitSentences(long, 60);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(p.length <= 60, p);
  assert.equal(parts.join(' '), long);
});

import { VISEMES, visemesAt } from '../src/viseme.js';

test('khẩu hình Oculus cho phụ âm đầu, nguyên âm, âm cuối tiếng Việt', () => {
  const v = (w) => viseme(w).vis;
  assert.deepEqual([v('ba').onset, v('ba').vowel], ['PP', 'aa']);
  assert.equal(v('phải').onset, 'FF');
  assert.equal(v('nghĩ').onset, 'kk');
  assert.equal(v('nhé').onset, 'nn');
  assert.equal(v('trăng').onset, 'CH');
  assert.equal(v('trăng').coda, 'kk');
  assert.equal(v('sao').onset, 'SS');
  assert.equal(v('sao').glide, 'O', 'ao: lướt về o');
  assert.equal(v('thầy').onset, 'DD');
  assert.equal(v('làm').coda, 'PP');
  assert.equal(v('ôm').vowel, 'O');
  assert.equal(v('ôm').onset, null, 'bắt đầu bằng nguyên âm');
  assert.equal(v('cũng').vowel, 'U');
  assert.equal(v('đi').vowel, 'I');
});

test('trọng số khẩu hình: tổng không quá 1, im lặng ngoài âm tiết, nguyên âm mạnh nhất giữa âm tiết', () => {
  const tl = buildTimeline('Ba lá bài.');
  const first = tl.items[0];
  const mid = visemesAt(tl, first.start + first.dur * 0.5);
  assert.ok(mid.weights.aa > 0.6, `aa = ${mid.weights.aa}`);
  assert.ok(mid.jaw > 0.4);
  const start = visemesAt(tl, first.start + 0.005);
  assert.ok(start.weights.PP > 0.8, 'b: môi khép ở đầu âm tiết');
  assert.equal(visemesAt(tl, tl.total + 1).weights.sil, 1);
  for (let t = 0; t < tl.total; t += 0.01) {
    const { weights } = visemesAt(tl, t);
    const sum = VISEMES.reduce((a, k) => a + weights[k], 0);
    assert.ok(sum <= 1.0001, `tổng ${sum} tại ${t}`);
  }
});
