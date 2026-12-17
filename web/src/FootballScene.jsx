import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { footballPanels, curvedPanel } from './footballGeometry';
function Ball({ policy, command }) {
  const group = useRef(),
    drag = useRef(null),
    offset = useRef([0, 0]),
    { invalidate, gl } = useThree();
  const panels = useMemo(() => footballPanels(), []);
  const geometry = useMemo(
    () =>
      panels
        .filter((p) => p.black)
        .map((p) => curvedPanel(p.points, 1.204, policy.segments === 24 ? 3 : 6)),
    [panels, policy.segments],
  );
  const seams = useMemo(() => {
    const vertices = [];
    for (const { points } of panels)
      for (let i = 0; i < points.length; i++) {
        const a = points[i],
          b = points[(i + 1) % points.length];
        for (let j = 0; j < 8; j++) {
          for (const t of [j / 8, (j + 1) / 8]) {
            const v = a.clone().lerp(b, t).normalize().multiplyScalar(1.207);
            vertices.push(v.x, v.y, v.z);
          }
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    return g;
  }, [panels]);
  useEffect(
    () => () => {
      geometry.forEach((g) => g.dispose());
    },
    [geometry],
  );
  useEffect(() => () => seams.dispose(), [seams]);
  useEffect(() => {
    if (!group.current || !command) return;
    if (command.type === 'reset') {
      offset.current = [0, 0];
    } else offset.current[1] += command.type === 'left' ? -0.4 : 0.4;
    group.current.rotation.set(...offset.current, 0);
    invalidate();
  }, [command, invalidate]);
  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    if (policy.float) {
      group.current.position.y = 0.25 + Math.sin(clock.elapsedTime * 0.8) * 0.13;
      if (!drag.current) {
        offset.current[1] += Math.min(delta, 0.05) * 0.12;
        group.current.rotation.y = offset.current[1];
      }
    }
  });
  const release = (e) => {
    drag.current = null;
    e.target.releasePointerCapture?.(e.pointerId);
    gl.domElement.style.cursor = 'grab';
  };
  return (
    <group
      ref={group}
      position={[0, 0.25, 0]}
      rotation={[0, 0, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        drag.current = [e.clientX, e.clientY];
        e.target.setPointerCapture(e.pointerId);
        gl.domElement.style.cursor = 'grabbing';
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        offset.current[0] += (e.clientY - drag.current[1]) * 0.008;
        offset.current[1] += (e.clientX - drag.current[0]) * 0.008;
        group.current.rotation.set(...offset.current, 0);
        drag.current = [e.clientX, e.clientY];
        invalidate();
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <mesh>
        <sphereGeometry args={[1.2, policy.segments, policy.segments]} />
        <meshStandardMaterial color="#e5ead7" roughness={0.67} metalness={0.05} />
      </mesh>
      {geometry.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color="#121b12" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <lineSegments geometry={seams}>
        <lineBasicMaterial color="#53614a" transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
}
function StadiumRig({ compact }) {
  return (
    <group>
      {!compact && <Stars radius={20} depth={8} count={180} factor={1.3} fade speed={0} />}
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[Math.PI / 2, 0, 0]} position={[0, -1.3 + i * 0.18, -0.8]}>
          <torusGeometry args={[3.3 + i * 0.35, 0.065, 6, 64]} />
          <meshStandardMaterial color="#233323" metalness={0.4} roughness={0.8} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 3, 0, -2.2]}>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.025, 0.06, 3.1, 6]} />
            <meshStandardMaterial color="#4a5a42" />
          </mesh>
          <mesh position={[0, 1.7, 0]} rotation={[0.35, -side * 0.35, 0]}>
            <boxGeometry args={[0.8, 0.2, 0.1]} />
            <meshBasicMaterial color="#ecffd2" />
          </mesh>
          {!compact && (
            <mesh position={[-side * 0.65, 0.1, 0.15]} rotation={[0, 0, -side * 0.4]}>
              <coneGeometry args={[1.2, 3.4, 24, 1, true]} />
              <meshBasicMaterial
                color="#d6ffb0"
                transparent
                opacity={0.035}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
function Stage({ policy, command, onReady, onLost }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e) => {
      e.preventDefault();
      onLost();
    };
    canvas.addEventListener('webglcontextlost', lost);
    onReady();
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [gl, onReady, onLost]);
  return (
    <>
      <ambientLight intensity={1.3} />
      <directionalLight position={[3, 5, 4]} intensity={3.3} color="#eef6df" />
      <pointLight position={[-3, 0.6, -2]} intensity={12} color="#aaff3c" />
      <StadiumRig compact={policy.segments === 24} />
      <Ball policy={policy} command={command} />
      <group position={[0, -1.35, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.15, 64]} />
          <meshBasicMaterial color="#14220d" transparent opacity={0.85} />
        </mesh>
        {[0, 0.025, 0.07].map((x, i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.62, x || 0.009, 8, policy.segments === 24 ? 64 : 128]} />
            <meshBasicMaterial
              color="#b8ff36"
              transparent
              opacity={i === 0 ? 0.95 : i === 1 ? 0.2 : 0.06}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
      <Grid
        position={[0, -1.38, 0]}
        args={[12, 12]}
        cellSize={0.6}
        cellThickness={0.45}
        cellColor="#2c3b20"
        sectionSize={3}
        sectionColor="#41592b"
        fadeDistance={9}
        infiniteGrid={false}
      />
    </>
  );
}
export default function FootballScene({ policy, command, onReady, onLost }) {
  return (
    <Canvas
      camera={{ position: [0, 1.3, 6.4], fov: 43 }}
      dpr={policy.dpr}
      frameloop={policy.frameLoop}
      gl={{ antialias: policy.dpr > 1, alpha: true, powerPreference: 'low-power' }}
      style={{ touchAction: 'none', cursor: 'grab' }}
    >
      <Stage policy={policy} command={command} onReady={onReady} onLost={onLost} />
    </Canvas>
  );
}
