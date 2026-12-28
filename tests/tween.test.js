import test from 'node:test';
import assert from 'node:assert/strict';
import { Timeline, noise1, randomInt, shuffled } from '../src/tween.js';

const runFor = (tl, sec, dt = 1 / 60) => {
  for (let t = 0; t < sec; t += dt) tl.update(dt);
};

test('tween có cung nhưng không đổi y/z thì vật về đúng chỗ cũ (lỗi lá bài bay mất khi lật)', async () => {
  const tl = new Timeline();
  const card = { x: 0, y: 100, z: 50, ry: 0 };
  let minY = Infinity;
  const p = tl.tween(card, { ry: Math.PI }, 0.8, { arc: 26 });
  for (let t = 0; t < 1; t += 1 / 60) {
    tl.update(1 / 60);
    minY = Math.min(minY, card.y);
  }
  await p;
  assert.ok(Math.abs(card.y - 100) < 1e-6, `y = ${card.y}`);
  assert.ok(Math.abs(card.z - 50) < 1e-6, `z = ${card.z}`);
  assert.ok(minY < 80, 'giữa đường phải được nâng lên');
  assert.equal(card.ry, Math.PI);
});

test('tween có cung và có y trong đích thì dừng đúng đích', async () => {
  const tl = new Timeline();
  const o = { y: 0, z: 0 };
  const p = tl.tween(o, { y: 200, z: 10 }, 0.5, { arc: 40 });
  runFor(tl, 0.6);
  await p;
  assert.equal(o.y, 200);
  assert.equal(o.z, 10);
});

test('trì hoãn: giá trị đầu được chụp lúc việc bắt đầu, không phải lúc tạo', async () => {
  const tl = new Timeline();
  const o = { x: 0 };
  const p = tl.tween(o, { x: 10 }, 0.2, { delay: 0.3 });
  o.x = 5;
  runFor(tl, 0.31);
  assert.ok(o.x >= 5 && o.x < 6, `x = ${o.x}`);
  runFor(tl, 0.3);
  await p;
  assert.equal(o.x, 10);
});

test('clear giải phóng mọi lời hứa đang chờ', async () => {
  const tl = new Timeline();
  const p = tl.wait(100);
  tl.clear();
  await p;
  assert.equal(tl.jobs.size, 0);
});

test('xáo bài là hoán vị, ngẫu nhiên đều trong khoảng', () => {
  const a = shuffled([...Array(22).keys()]);
  assert.deepEqual([...a].sort((x, y) => x - y), [...Array(22).keys()]);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const r = randomInt(7);
    assert.ok(r >= 0 && r < 7);
    seen.add(r);
  }
  assert.equal(seen.size, 7);
  for (let x = -5; x < 5; x += 0.37) assert.ok(Math.abs(noise1(x)) <= 1);
});
