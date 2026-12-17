import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { footballPanels, curvedPanel } from './footballGeometry';

function Flythrough({ onReady }) {
  const time = useRef(0),
    ball = useRef(),
    shards = useRef(),
    light = useRef();
  const parts = useMemo(
    () =>
      footballPanels().map((p) => ({
        g: curvedPanel(p.points),
        black: p.black,
        direction: p.points.reduce((a, b) => a.add(b), new THREE.Vector3()).normalize(),
      })),
    [],
  );
  useEffect(() => {
    onReady();
    return () => parts.forEach((p) => p.g.dispose());
  }, [onReady, parts]);
  useFrame(({ camera }, delta) => {
    time.current += Math.min(delta, 0.06);
    const t = time.current,
      e = Math.min(1, t / 2.1),
      ease = 1 - (1 - e) ** 3;
    camera.position.set(0, 8 - 6.7 * ease, 15 - 8.6 * ease);
    camera.lookAt(0, 0.3, 0);
    light.current.intensity = Math.min(4, t * 3);
    if (ball.current) {
      ball.current.visible = t < 3;
      ball.current.rotation.y = t * 0.7;
      ball.current.position.z = Math.max(0, t - 2.3) * 5;
    }
    if (shards.current) {
      shards.current.visible = t >= 3;
      shards.current.children.forEach((m, i) => {
        const d = parts[i].direction;
        m.position.copy(d).multiplyScalar(Math.max(0, t - 3) * 7);
        m.rotation.set((t - 3) * i * 0.11, (t - 3) * 0.7, 0);
      });
    }
  });
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight ref={light} position={[0, 6, 4]} intensity={0} />
      <pointLight position={[0, 2, 0]} intensity={22} color="#b8ff36" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.4, 0]}>
        <planeGeometry args={[28, 40]} />
        <meshStandardMaterial color="#12270d" roughness={0.9} />
      </mesh>
      {[-5, 5].map((x) => (
        <mesh key={x} position={[x, -1.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, 26]} />
          <meshBasicMaterial color="#a4c887" />
        </mesh>
      ))}
      <mesh position={[0, -1.37, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.4, 2.43, 80]} />
        <meshBasicMaterial color="#b8ff36" />
      </mesh>
      <group ref={ball}>
        {parts.map((p, i) => (
          <mesh key={i} geometry={p.g}>
            <meshStandardMaterial
              color={p.black ? '#142012' : '#edf2e3'}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
      <group ref={shards} visible={false}>
        {parts.map((p, i) => (
          <mesh key={i} geometry={p.g}>
            <meshStandardMaterial
              color={p.black ? '#16311a' : '#ccff81'}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
export default function CinemaScene({ onReady, onLost }) {
  return (
    <Canvas
      camera={{ position: [0, 8, 15], fov: 48 }}
      dpr={1.25}
      gl={{ powerPreference: 'low-power' }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })
      }
    >
      <Flythrough onReady={onReady} />
    </Canvas>
  );
}
