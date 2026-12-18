import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
function Crowd({ compact }) {
  const ref = useRef();
  const count = compact ? 100 : 360;
  useEffect(() => {
    const dummy = new THREE.Object3D(),
      c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1,
        row = Math.floor(i / 2) % 3,
        n = Math.floor(i / 6);
      dummy.position.set(
        side * (4.65 + row * 0.28),
        -1.1 + row * 0.22,
        -5.2 + (n % 60) * 0.18,
      );
      dummy.scale.set(0.11, 0.18, 0.11);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      c.set(['#425b70', '#d2cabc', '#b46951', '#8098aa', '#252f39'][i % 5]);
      ref.current.setColorAt(i, c);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, [count]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.95} />
    </instancedMesh>
  );
}
export default function Ground({ compact }) {
  const lines = useMemo(() => {
    const p = [];
    const seg = (a, b) => p.push(...a, ...b);
    const y = -1.385;
    const rect = (x1, z1, x2, z2) => {
      seg([x1, y, z1], [x2, y, z1]);
      seg([x2, y, z1], [x2, y, z2]);
      seg([x2, y, z2], [x1, y, z2]);
      seg([x1, y, z2], [x1, y, z1]);
    };
    rect(-3.95, -5.5, 3.95, 5.5);
    seg([-3.95, y, 0], [3.95, y, 0]);
    rect(-1.8, -5.5, 1.8, -3.8);
    rect(-1.8, 3.8, 1.8, 5.5);
    rect(-0.85, -5.5, 0.85, -4.9);
    rect(-0.85, 4.9, 0.85, 5.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  }, []);
  useEffect(() => () => lines.dispose(), [lines]);
  return (
    <group>
      <mesh position={[0, -1.47, 0]}>
        <boxGeometry args={[9, 0.13, 12.2]} />
        <meshStandardMaterial color="#152a27" />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.398, i - 5.5]}>
          <planeGeometry args={[8.6, 1]} />
          <meshStandardMaterial color={i % 2 ? '#2d5143' : '#284839'} roughness={1} />
        </mesh>
      ))}
      <lineSegments geometry={lines}>
        <lineBasicMaterial color="#e5e7da" transparent opacity={0.75} />
      </lineSegments>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.384, 0]}>
        <ringGeometry args={[1.16, 1.18, 64]} />
        <meshBasicMaterial color="#e5e7da" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.383, 0]}>
        <circleGeometry args={[0.035, 12]} />
        <meshBasicMaterial color="#fff9e7" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[0, -1.38, s * 5.56]}>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[1.7, 0.035, 0.04]} />
            <meshStandardMaterial color="#f6f0df" />
          </mesh>
          {[-0.84, 0.84].map((x) => (
            <mesh key={x} position={[x, 0.32, 0]}>
              <boxGeometry args={[0.035, 0.67, 0.04]} />
              <meshStandardMaterial color="#f6f0df" />
            </mesh>
          ))}
          <mesh position={[0, 0.33, s * 0.35]}>
            <planeGeometry args={[1.7, 0.65, 12, 5]} />
            <meshBasicMaterial
              color="#bdc8c5"
              wireframe
              transparent
              opacity={0.4}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          {[0, 1, 2].map((row) => (
            <mesh key={row} position={[side * (4.65 + row * 0.28), -1.27 + row * 0.22, 0]}>
              <boxGeometry args={[0.35, 0.2, 11]} />
              <meshStandardMaterial color="#243545" />
            </mesh>
          ))}
          {[-5, 5].map((z) => (
            <group key={z} position={[side * 4.6, 0.5, z]}>
              <mesh>
                <cylinderGeometry args={[0.03, 0.07, 3.8, 6]} />
                <meshStandardMaterial color="#70828e" metalness={0.55} roughness={0.45} />
              </mesh>
              <mesh position={[0, 2, 0]} rotation={[0.4, side * 0.4, 0]}>
                <boxGeometry args={[0.9, 0.25, 0.08]} />
                <meshBasicMaterial color="#e6f1ff" />
              </mesh>
              {!compact && (
                <mesh position={[-side * 0.5, 0.6, 0]} rotation={[0, 0, -side * 0.35]}>
                  <coneGeometry args={[1.4, 3.6, 16, 1, true]} />
                  <meshBasicMaterial
                    color="#adc6e7"
                    transparent
                    opacity={0.025}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}
      <Crowd compact={compact} />
    </group>
  );
}
