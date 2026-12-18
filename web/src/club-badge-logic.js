export const USE_OFFICIAL_CREST = false;

const BADGE_SIZES = new Set([16, 24, 32, 48]);
export const NEUTRAL_BADGE_COLORS = ['#293241', '#344054', '#3f4752', '#4b5563'];
const OMIT_FROM_INITIALS = new Set([
  'afc',
  'ca',
  'cf',
  'club',
  'de',
  'del',
  'fc',
  'la',
  'los',
  'real',
  'sc',
  'ud',
]);

export function normalizeClubBadgeSize(size) {
  return BADGE_SIZES.has(Number(size)) ? Number(size) : 24;
}

export function clubBadgeInitials(name) {
  const text = String(name ?? '').trim();
  const words = text
    .split(/[\s-]+/)
    .filter((word) => !OMIT_FROM_INITIALS.has(word.toLowerCase()));
  const initials = words
    .slice(0, 2)
    .map((word) => word[0])
    .join('');
  return (
    (initials.length > 1 ? initials : (words[0] || text).slice(0, 2)).toUpperCase() || '??'
  );
}

export function clubBadgeColor(clubId) {
  let hash = 2166136261;
  for (const character of String(clubId ?? '')) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return NEUTRAL_BADGE_COLORS[(hash >>> 0) % NEUTRAL_BADGE_COLORS.length];
}

export function resolveOfficialCrest(clubId, catalogue, enabled = USE_OFFICIAL_CREST) {
  if (!enabled || clubId == null || !catalogue?.clubs) return null;
  const source = catalogue.clubs[String(clubId)]?.src;
  return typeof source === 'string' && source.trim() ? source : null;
}

export function shouldShowOfficialCrest(source, failed, enabled = USE_OFFICIAL_CREST) {
  return enabled && Boolean(source) && !failed;
}
