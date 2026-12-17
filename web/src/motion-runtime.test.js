import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMotionLoop } from './motion-runtime.js';

function harness() {
  let nextId = 0;
  const scheduled = new Map();
  const cancelled = [];
  const loop = createMotionLoop({
    requestFrame(callback) {
      const id = ++nextId;
      scheduled.set(id, callback);
      return id;
    },
    cancelFrame(id) {
      cancelled.push(id);
      scheduled.delete(id);
    },
  });
  return {
    loop,
    scheduled,
    cancelled,
    frame(time) {
      assert.equal(scheduled.size, 1, 'exactly one shared animation frame should be pending');
      const [id, callback] = scheduled.entries().next().value;
      scheduled.delete(id);
      callback(time);
    },
  };
}

test('all subscribers share one requestAnimationFrame callback and timestamp', () => {
  const h = harness();
  const received = [];
  const stopA = h.loop.subscribe((time, delta) => received.push(['a', time, delta]));
  const stopB = h.loop.subscribe((time, delta) => received.push(['b', time, delta]));
  assert.equal(h.scheduled.size, 1);
  h.frame(100);
  assert.deepEqual(received, [
    ['a', 100, 0],
    ['b', 100, 0],
  ]);
  assert.equal(h.scheduled.size, 1);
  h.frame(116);
  assert.deepEqual(received.slice(-2), [
    ['a', 116, 16],
    ['b', 116, 16],
  ]);
  stopA();
  stopB();
  assert.equal(h.scheduled.size, 0);
});

test('hidden documents cancel scheduled frames and do not accrue hidden elapsed time', () => {
  const h = harness();
  const received = [];
  h.loop.subscribe((time, delta) => received.push([time, delta]));
  h.frame(200);
  h.loop.setVisible(false);
  assert.equal(h.scheduled.size, 0);
  assert.equal(h.cancelled.length, 1, 'the next pending frame is cancelled when hidden');
  h.loop.setVisible(true);
  h.frame(5000);
  assert.deepEqual(received.at(-1), [5000, 0]);
});

test('removing the final subscriber cancels the shared pending frame', () => {
  const h = harness();
  const stop = h.loop.subscribe(() => {});
  assert.equal(h.scheduled.size, 1);
  stop();
  assert.equal(h.scheduled.size, 0);
  assert.deepEqual(h.cancelled, [1]);
});

test('shared motion token file defines the duration, easing and distance primitives', () => {
  const css = readFileSync(new URL('./motion-tokens.css', import.meta.url), 'utf8');
  for (const token of [
    '--motion-duration-fast',
    '--motion-duration-base',
    '--motion-duration-reveal',
    '--motion-duration-count',
    '--motion-duration-flip',
    '--motion-duration-card',
    '--motion-duration-layout',
    '--motion-duration-scene',
    '--motion-ease-standard',
    '--motion-ease-emphasized',
    '--motion-distance-reveal',
    '--motion-distance-tab',
  ]) {
    assert.match(css, new RegExp(`${token}:`));
  }
});
