export function createMotionLoop({ requestFrame, cancelFrame }) {
  const subscribers = new Set();
  let frameId = null;
  let previousTime = null;
  let visible = true;

  const schedule = () => {
    if (visible && subscribers.size > 0 && frameId === null) {
      frameId = requestFrame(tick);
    }
  };
  const tick = (now) => {
    frameId = null;
    if (!visible || subscribers.size === 0) return;
    const delta = previousTime === null ? 0 : Math.min(100, Math.max(0, now - previousTime));
    previousTime = now;
    for (const callback of [...subscribers]) {
      if (!subscribers.has(callback)) continue;
      try {
        callback(now, delta);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
    schedule();
  };
  const setVisible = (nextVisible) => {
    visible = Boolean(nextVisible);
    previousTime = null;
    if (!visible && frameId !== null) {
      cancelFrame(frameId);
      frameId = null;
    } else {
      schedule();
    }
  };
  const subscribe = (callback) => {
    subscribers.add(callback);
    schedule();
    return () => {
      subscribers.delete(callback);
      if (subscribers.size === 0) {
        if (frameId !== null) cancelFrame(frameId);
        frameId = null;
        previousTime = null;
      }
    };
  };
  return { subscribe, setVisible, getSubscriberCount: () => subscribers.size };
}

const inertLoop = createMotionLoop({ requestFrame: () => null, cancelFrame: () => {} });
export const sharedMotionLoop =
  typeof window !== 'undefined' && typeof document !== 'undefined'
    ? createMotionLoop({
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (id) => window.cancelAnimationFrame(id),
      })
    : inertLoop;

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    sharedMotionLoop.setVisible(!document.hidden);
  });
}

export function subscribeMotionFrame(callback) {
  return sharedMotionLoop.subscribe(callback);
}
