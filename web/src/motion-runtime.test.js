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
    '--motion-duration-hover',
    '--motion-duration-press',
    '--motion-duration-card-hover',
    '--motion-duration-hero',
    '--motion-duration-page',
    '--motion-duration-scroll',
    '--motion-duration-loading',
    '--motion-stagger-subhead',
    '--motion-stagger-cta',
    '--motion-duration-reveal',
    '--motion-duration-count',
    '--motion-duration-flip',
    '--motion-duration-card',
    '--motion-duration-layout',
    '--motion-duration-scene',
    '--motion-ease-standard',
    '--motion-ease-emphasized',
    '--motion-ease-out',
    '--motion-ease-in-out',
    '--motion-distance-reveal',
    '--motion-distance-tab',
    '--motion-distance-hero',
    '--motion-distance-scroll',
    '--motion-distance-scroll-x',
    '--motion-distance-page',
  ]) {
    assert.match(css, new RegExp(`${token}:`));
  }
});

test('Animation v2 styles keep requested interaction and scroll motion contracts', () => {
  const css = readFileSync(new URL('./animation-v2.css', import.meta.url), 'utf8');
  for (const contract of [
    'translateY(-5px)',
    'scale(1.03)',
    'scale(0.98)',
    'loading-dot-pulse',
    'animation-delay: 200ms',
    'prefers-reduced-motion: reduce',
  ]) {
    assert.ok(css.includes(contract), `missing animation contract: ${contract}`);
  }
  const runtime = readFileSync(new URL('./Motion.jsx', import.meta.url), 'utf8');
  assert.match(runtime, /viewport=\{\{ once: true, amount: 0\.1 \}\}/);
  assert.match(runtime, /motion-distance-scroll-x/);
  assert.match(runtime, /motion-duration-scroll/);
});
