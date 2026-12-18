import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceConstraints, graphicsPolicy } from './motion-policy.js';
import { footballPanels, curvedPanel } from './footballGeometry.js';
test('small screens, constrained memory/cores and data saver auto-select reduced complexity', () => {
  for (const profile of [
    deviceConstraints({ width: 390, deviceMemory: 8, hardwareConcurrency: 8 }),
    deviceConstraints({ width: 1440, deviceMemory: 2, hardwareConcurrency: 8 }),
    deviceConstraints({ width: 1440, deviceMemory: 8, hardwareConcurrency: 2 }),
    deviceConstraints({
      width: 1440,
      deviceMemory: 8,
      hardwareConcurrency: 8,
      saveData: true,
    }),
    deviceConstraints({
      width: 1440,
      deviceMemory: 8,
      hardwareConcurrency: 8,
      effectiveType: '2g',
    }),
  ]) {
    assert.equal(profile.compact, true);
    assert.equal(profile.lowPower, true);
  }
  const unconstrained = deviceConstraints({
    width: 1440,
    deviceMemory: 8,
    hardwareConcurrency: 8,
    effectiveType: '4g',
  });
  assert.equal(unconstrained.compact, false);
  assert.equal(unconstrained.lowPower, false);
});
test('reduced motion never enables the canvas or continuous frames', () => {
  const p = graphicsPolicy({ reduced: true });
  assert.equal(p.canvas, false);
  assert.equal(p.float, false);
  assert.equal(p.frameLoop, 'demand');
});
test('mobile opts into low-DPR on-demand geometry without floating', () => {
  const p = graphicsPolicy({ compact: true });
  assert.equal(p.dpr, 1);
  assert.equal(p.segments, 24);
  assert.equal(p.frameLoop, 'demand');
  assert.equal(p.float, false);
});
test('paused, background and offscreen scenes have no continuous render loop', () => {
  for (const options of [{ paused: true }, { visible: false }, { enabled: false }]) {
    const p = graphicsPolicy(options);
    assert.equal(p.frameLoop, 'demand');
    assert.equal(p.float, false);
  }
  const desktop = graphicsPolicy();
  assert.equal(desktop.frameLoop, 'always');
  assert.equal(desktop.dpr, 1.5);
});
test('procedural football has exactly 12 pentagons and 20 hexagons', () => {
  const panels = footballPanels();
  assert.equal(panels.length, 32);
  assert.equal(panels.filter((p) => p.black).length, 12);
  for (const p of panels) {
    assert.equal(p.points.length, p.black ? 5 : 6);
    for (const v of p.points) assert.ok(Math.abs(v.length() - 1.2) < 1e-6);
  }
});
test('curved patches conform to the ball and have finite normals', () => {
  for (const panel of footballPanels().filter((p) => p.black)) {
    const g = curvedPanel(panel.points);
    const p = g.attributes.position,
      n = g.attributes.normal;
    assert.equal(p.count % 3, 0);
    for (let i = 0; i < p.count; i++) {
      assert.ok(Math.abs(Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) - 1.204) < 1e-6);
      assert.ok(Number.isFinite(n.getX(i)));
    }
    g.dispose();
  }
});
