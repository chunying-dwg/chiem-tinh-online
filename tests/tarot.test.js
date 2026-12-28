import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, POSITIONS, cleanQuestion, composeReading } from '../src/tarot.js';

test('đủ 22 lá Ẩn Chính, mỗi lá có đủ nội dung cho ba vị trí', () => {
  assert.equal(CARDS.length, 22);
  const names = new Set();
  for (const c of CARDS) {
    for (const k of ['n', 'name', 'en', 'past', 'present', 'future', 'advice']) assert.ok(c[k] && c[k].length > 0, `${c.name}.${k}`);
    assert.ok(['sáng', 'trung', 'trầm'].includes(c.tone));
    names.add(c.name);
  }
  assert.equal(names.size, 22);
});

test('ghép lời đọc ba lá theo đúng vị trí và câu hỏi', () => {
  const r = composeReading('  Công việc   năm tới? ', [17, 19, 21]);
  assert.match(r.intro, /Công việc năm tới\?/);
  assert.equal(r.lines.length, 3);
  r.lines.forEach((l, k) => {
    assert.equal(l.position, POSITIONS[k]);
    assert.ok(l.text.includes(l.card.name));
    assert.ok(l.text.includes(l.card[POSITIONS[k].key]));
  });
  assert.match(r.outro, /thuận/);
});

test('lời kết đổi theo tông của các lá', () => {
  assert.match(composeReading('', [16, 15, 18]).outro, /thử thách/);
  assert.match(composeReading('', [16, 19, 2]).outro, /thăng bằng/);
  assert.match(composeReading('', [0, 1, 2]).intro, /Ba lá bài đã chọn bạn/);
});

test('làm sạch câu hỏi và từ chối đầu vào sai', () => {
  assert.equal(cleanQuestion('a\u0000b\n c'), 'a b c');
  assert.equal(cleanQuestion('x'.repeat(500)).length, 160);
  assert.equal(cleanQuestion(undefined), '');
  assert.throws(() => composeReading('', [1, 2]));
  assert.throws(() => composeReading('', [1, 2, 99]));
});
