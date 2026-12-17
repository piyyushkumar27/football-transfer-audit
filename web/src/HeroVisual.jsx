import React, {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useInView } from 'framer-motion';
import { useMotionPreferences } from './Motion';
import { graphicsPolicy } from './motion-policy';
const FootballScene = lazy(() => import('./FootballScene'));
let supported;
function hasWebGL() {
  if (supported !== undefined) return supported;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    supported = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    supported = false;
  }
  return supported;
}
class SceneBoundary extends Component {
  constructor(p) {
    super(p);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onLost();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export default function HeroVisual({ StaticPitch, suspended = false }) {
  const ref = useRef(null),
    inView = useInView(ref, { margin: '100px' }),
    { reduced, compact } = useMotionPreferences();
  const [enabled, setEnabled] = useState(() => window.innerWidth > 768),
    [paused, setPaused] = useState(false),
    [ready, setReady] = useState(false),
    [mounted, setMounted] = useState(false),
    [visible, setVisible] = useState(!document.hidden),
    [unavailable, setUnavailable] = useState(false),
    [command, setCommand] = useState(null);
  useEffect(() => {
    const f = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => {
    if (enabled && !reduced && inView && visible) {
      if (hasWebGL()) {
        setMounted(true);
      } else {
        setUnavailable(true);
        setEnabled(false);
      }
    }
  }, [enabled, reduced, inView, visible]);
  const onReady = useCallback(() => setReady(true), []),
    onLost = useCallback(() => {
      setReady(false);
      setUnavailable(true);
      setEnabled(false);
      setMounted(false);
    }, []);
  const policy = graphicsPolicy({
    reduced,
    compact,
    enabled,
    paused,
    visible: inView && visible && !suspended,
  });
  const active = mounted && policy.canvas && !unavailable;
  useEffect(() => {
    if (!active) setReady(false);
  }, [active]);
  const issue = (type) => setCommand({ type, sequence: Date.now() });
  return (
    <div
      className="hero-visual"
      ref={ref}
      data-3d={active && ready ? 'ready' : 'static'}
      data-render-loop={active ? policy.frameLoop : 'off'}
    >
      <StaticPitch
        ready={active && ready}
        scene={
          active ? (
            <div className={'three-host ' + (ready ? 'ready' : '')} aria-hidden="true">
              <SceneBoundary onLost={onLost}>
                <Suspense fallback={null}>
                  <FootballScene
                    policy={policy}
                    command={command}
                    onReady={onReady}
                    onLost={onLost}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
          ) : null
        }
      />
      <div className="scene-controls">
        <span className="scene-caption">
          {reduced
            ? 'REDUCED MOTION · STATIC VIEW'
            : unavailable
              ? 'STATIC VIEW · WEBGL UNAVAILABLE'
              : active
                ? compact
                  ? 'DRAG TO ROTATE · LITE 3D'
                  : 'DRAG TO ROTATE THE BALL'
                : 'STATIC VIEW · 3D IS OPTIONAL'}
        </span>
        <div>
          {!reduced && !unavailable && (
            <button
              aria-pressed={enabled}
              onClick={() => {
                setEnabled(!enabled);
                if (enabled) setMounted(false);
              }}
            >
              {enabled ? '3D off' : 'Enable 3D'}
            </button>
          )}
          {active && (
            <>
              <button aria-label="Rotate football left" onClick={() => issue('left')}>
                ←
              </button>
              <button aria-label="Rotate football right" onClick={() => issue('right')}>
                →
              </button>
              <button aria-label="Reset football rotation" onClick={() => issue('reset')}>
                Reset
              </button>
              <button aria-label="Kick the football" onClick={() => issue('kick')}>
                Kick off ↗
              </button>
              {!compact && (
                <button aria-pressed={paused} onClick={() => setPaused(!paused)}>
                  {paused ? 'Resume motion' : 'Pause motion'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
