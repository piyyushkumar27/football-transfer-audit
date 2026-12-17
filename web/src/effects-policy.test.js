import test from 'node:test';
import assert from 'node:assert/strict';
import { effectiveEffectsMode, normalizeEffectsMode } from './effects-policy.js';

test('effects modes accept only Full, Reduced, or Off and recover invalid storage', () => {
  assert.equal(normalizeEffectsMode('off'), 'off');
  assert.equal(normalizeEffectsMode('unknown'), 'full');
  assert.equal(normalizeEffectsMode('unknown', 'reduced'), 'reduced');
});

test('system reduced-motion prevents Full but allows an explicit Off preference', () => {
  assert.equal(effectiveEffectsMode('full', true), 'reduced');
  assert.equal(effectiveEffectsMode('reduced', true), 'reduced');
  assert.equal(effectiveEffectsMode('off', true), 'off');
});
