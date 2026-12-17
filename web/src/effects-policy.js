export const EFFECT_MODES = Object.freeze(['full', 'reduced', 'off']);

export function normalizeEffectsMode(value, fallback = 'full') {
  return EFFECT_MODES.includes(value)
    ? value
    : EFFECT_MODES.includes(fallback)
      ? fallback
      : 'full';
}

export function effectiveEffectsMode(selected = 'full', systemReduced = false) {
  const mode = normalizeEffectsMode(selected);
  return systemReduced && mode === 'full' ? 'reduced' : mode;
}
