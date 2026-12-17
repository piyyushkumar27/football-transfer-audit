import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./vibrant-tokens.css', import.meta.url), 'utf8');
const pairSpec = JSON.parse(
  readFileSync(new URL('./vibrant-pairings.json', import.meta.url), 'utf8'),
);
const tokens = Object.fromEntries(
  [...css.matchAll(/(--v-[\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map(([, name, hex]) => [
    name,
    hex.toLowerCase(),
  ]),
);
function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = rgb.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(foreground, background) {
  const a = luminance(foreground),
    b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('all clean-theme tokens and every ordered pair are parseable', () => {
  assert.equal(Object.keys(tokens).length, 10);
  assert.equal(Object.keys(tokens).length ** 2, 100);
  for (const foreground of Object.values(tokens)) {
    for (const background of Object.values(tokens)) {
      assert.ok(contrast(foreground, background) >= 1);
    }
  }
  for (const pair of pairSpec.approved.concat(pairSpec.rejected)) {
    assert.ok(tokens[pair.foreground], `missing token ${pair.foreground}`);
    assert.ok(tokens[pair.background], `missing token ${pair.background}`);
    assert.ok(contrast(tokens[pair.foreground], tokens[pair.background]) >= 1);
  }
});

test('every approved text, large-text and UI pairing meets WCAG AA contrast', () => {
  for (const pair of pairSpec.approved) {
    const minimum = pair.role === 'large_or_ui' ? 3 : 4.5;
    const measured = contrast(tokens[pair.foreground], tokens[pair.background]);
    assert.ok(
      measured >= minimum,
      `${pair.foreground} on ${pair.background}: ${measured.toFixed(2)}:1 < ${minimum}:1`,
    );
  }
});

test('known low-contrast combinations are explicitly rejected from text use', () => {
  for (const pair of pairSpec.rejected) {
    const measured = contrast(tokens[pair.foreground], tokens[pair.background]);
    const minimum = pair.role === 'large_or_ui' ? 3 : 4.5;
    assert.ok(
      measured < minimum,
      `${pair.foreground} on ${pair.background} now measures ${measured}`,
    );
  }
  assert.ok(contrast(tokens['--v-orange'], tokens['--v-cobalt']) < 3);
  assert.ok(contrast(tokens['--v-electric-yellow'], tokens['--v-offwhite']) < 4.5);
});
