// Kept pure so capability and performance decisions can be tested without a browser.
export function deviceConstraints({
  width = 1440,
  deviceMemory,
  hardwareConcurrency,
  saveData = false,
  effectiveType = '',
} = {}) {
  const lowMemory =
    Number.isFinite(Number(deviceMemory)) &&
    Number(deviceMemory) > 0 &&
    Number(deviceMemory) <= 4;
  const lowCore =
    Number.isFinite(Number(hardwareConcurrency)) &&
    Number(hardwareConcurrency) > 0 &&
    Number(hardwareConcurrency) <= 4;
  const smallScreen = Number(width) <= 768;
  const dataSaver =
    Boolean(saveData) || ['slow-2g', '2g'].includes(String(effectiveType).toLowerCase());
  return {
    smallScreen,
    lowMemory,
    lowCore,
    dataSaver,
    lowPower: smallScreen || lowMemory || lowCore || dataSaver,
    compact: smallScreen || lowMemory || lowCore || dataSaver,
  };
}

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
