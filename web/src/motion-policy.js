// Kept pure so performance/reduced-motion decisions can be tested without a browser.
export function graphicsPolicy({
  reduced = false,
  compact = false,
  enabled = true,
  visible = true,
  paused = false,
} = {}) {
  return {
    canvas: enabled && !reduced,
    dpr: compact ? 1 : 1.5,
    segments: compact ? 24 : 48,
    frameLoop: !enabled || !visible || paused || compact || reduced ? 'demand' : 'always',
    float: enabled && visible && !paused && !compact && !reduced,
  };
}
