// Shared, cached capability probe for the optional Three.js scenes.
// The temporary context is explicitly released so capability checks do not reserve GPU resources.
let supported;

export function probeWebGL2(createCanvas = () => document.createElement('canvas')) {
  try {
    const context = createCanvas().getContext('webgl2');
    const available = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return available;
  } catch {
    return false;
  }
}

export function supportsWebGL2() {
  if (supported === undefined) supported = probeWebGL2();
  return supported;
}
