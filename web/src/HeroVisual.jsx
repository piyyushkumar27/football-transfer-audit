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
import { supportsWebGL2 } from './webgl-support';
const FootballScene = lazy(() => import('./FootballScene'));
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
    { reduced, compact, systemReduced, effectsMode } = useMotionPreferences();
  const enabled = window.innerWidth > 768 && !compact;
  const [ready, setReady] = useState(false),
    [mounted, setMounted] = useState(false),
    [visible, setVisible] = useState(!document.hidden),
    [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const f = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => {
    if (enabled && !reduced && inView && visible && !unavailable) {
      if (supportsWebGL2()) {
        setMounted(true);
      } else {
        setUnavailable(true);
      }
    }
  }, [enabled, reduced, inView, visible, unavailable]);
  const onReady = useCallback(() => setReady(true), []),
    onLost = useCallback(() => {
      setReady(false);
      setUnavailable(true);
      setMounted(false);
    }, []);
  const policy = graphicsPolicy({
    reduced,
    compact,
    enabled,
    visible: inView && visible && !suspended,
  });
  const active = mounted && policy.canvas && !unavailable;
  useEffect(() => {
    if (!active) setReady(false);
  }, [active]);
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
                  <FootballScene policy={policy} onReady={onReady} onLost={onLost} />
                </Suspense>
              </SceneBoundary>
            </div>
          ) : null
        }
      />
      <div className="scene-controls">
        <span className="scene-caption">
          {systemReduced
            ? 'REDUCED MOTION · STATIC VIEW'
            : effectsMode === 'off'
              ? 'EFFECTS OFF · STATIC VIEW'
              : compact
                ? 'AUTO-REDUCED · STATIC VIEW'
                : reduced
                  ? 'REDUCED · STATIC VIEW'
                  : unavailable
                    ? 'STATIC VIEW · WEBGL UNAVAILABLE'
                    : active
                      ? 'DRAG TO ROTATE THE BALL'
                      : 'STATIC VIEW · 3D IS OPTIONAL'}
        </span>
      </div>
    </div>
  );
}
