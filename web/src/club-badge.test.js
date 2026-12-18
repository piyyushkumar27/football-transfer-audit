import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clubBadgeColor,
  clubBadgeInitials,
  normalizeClubBadgeSize,
  NEUTRAL_BADGE_COLORS,
  resolveOfficialCrest,
  shouldShowOfficialCrest,
  USE_OFFICIAL_CREST,
} from './club-badge-logic.js';

function luminance(hex) {
  const channels = hex.match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16) / 255);
  const linear = channels.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

test('official crests are disabled by default and never resolved when the flag is false', () => {
  const catalogue = { clubs: { 31: { name: 'Liverpool FC', src: '/club-logos/31.svg' } } };
  assert.equal(USE_OFFICIAL_CREST, false);
  assert.equal(resolveOfficialCrest('31', catalogue), null);
  assert.equal(shouldShowOfficialCrest('/club-logos/31.svg', false), false);
});

test('crest lookup uses the stringified club ID and only an explicit enabled flag', () => {
  const catalogue = {
    clubs: {
      31: { name: 'Liverpool FC', src: '/club-logos/31.svg' },
      29: { name: 'Everton FC', src: '/club-logos/29.svg' },
    },
  };
  assert.equal(resolveOfficialCrest(31, catalogue, true), '/club-logos/31.svg');
  assert.equal(resolveOfficialCrest('Everton FC', catalogue, true), null);
  assert.equal(resolveOfficialCrest(999, catalogue, true), null);
  assert.equal(resolveOfficialCrest(31, { clubs: { 31: { src: '' } } }, true), null);
});

test('crest rendering falls back after an image error or when no source exists', () => {
  assert.equal(shouldShowOfficialCrest('/club-logos/31.svg', false, true), true);
  assert.equal(shouldShowOfficialCrest('/club-logos/31.svg', true, true), false);
  assert.equal(shouldShowOfficialCrest(null, false, true), false);
});

test('club monograms use name words and short-name fallback without changing club IDs', () => {
  assert.equal(clubBadgeInitials('Chelsea FC'), 'CH');
  assert.equal(clubBadgeInitials('Manchester City'), 'MC');
  assert.equal(clubBadgeInitials('Arsenal'), 'AR');
  assert.equal(clubBadgeInitials(''), '??');
});

test('badge color is deterministic from the club ID and uses neutral AA-safe backgrounds', () => {
  assert.equal(clubBadgeColor(31), clubBadgeColor('31'));
  assert.ok(NEUTRAL_BADGE_COLORS.includes(clubBadgeColor(31)));
  const whiteLuminance = 1;
  for (const color of NEUTRAL_BADGE_COLORS) {
    const ratio = (whiteLuminance + 0.05) / (luminance(color) + 0.05);
    assert.ok(ratio >= 4.5, `${color} white-text contrast ${ratio.toFixed(2)} is below AA`);
  }
});

test('badge size is limited to the four documented fixed dimensions', () => {
  for (const size of [16, 24, 32, 48]) assert.equal(normalizeClubBadgeSize(size), size);
  assert.equal(normalizeClubBadgeSize(20), 24);
  assert.equal(normalizeClubBadgeSize('48'), 48);
});
