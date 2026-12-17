import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { footballPanels, curvedPanel } from './footballGeometry';
function Cosmos({ nodes, flows, active, paused, onSelect, selected }) {
  const orbit = useRef(),
    beads = useRef([]);
  const positions = useMemo(
    () =>
      new Map(
        nodes.map((n, i) => [
          n.id,
          n.id === 0
            ? new THREE.Vector3(0, 0, 0)
            : new THREE.Vector3(
                Math.cos((i * 2 * Math.PI) / (nodes.length - 1)) * 4.2,
                Math.sin(i * 1.7) * 0.6,
                Math.sin((i * 2 * Math.PI) / (nodes.length - 1)) * 4.2,
              ),
        ]),
      ),
    [nodes],
  );
  const curves = useMemo(
    () =>
      flows
        .filter((f) => f.from !== f.to)
        .map((f) => {
          const a = positions.get(f.from),
            b = positions.get(f.to),
            mid = a.clone().add(b).multiplyScalar(0.5);
          mid.y += 1.4;
          const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
          return {
            flow: f,
            curve,
            geometry: new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)),
          };
        }),
    [flows, positions],
  );
  useEffect(() => () => curves.forEach((c) => c.geometry.dispose()), [curves]);
  useFrame(({ clock }) => {
    if (!active || paused) return;
    curves.forEach((c, i) => {
      if (beads.current[i])
        beads.current[i].position.copy(
          c.curve.getPoint((clock.elapsedTime * 0.13 + i * 0.11) % 1),
        );
    });
  });
  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[0, 5, 3]} intensity={70} color="#c6ff66" />
      <pointLight position={[-5, -2, -4]} intensity={35} color="#8bb4ff" />
      <Stars radius={32} depth={12} count={450} factor={2} fade speed={0} />
      {nodes.map((n, i) => (
        <group key={n.id} position={positions.get(n.id)}>
          <mesh
            onClick={(e) => {
              e.stopPropagation();
              onSelect(n.id);
            }}
          >
            <sphereGeometry
              args={[
                n.id === 0 ? 0.38 : 0.22 + Math.sqrt(n.known_fees_eur / 1e8) * 0.11,
                32,
                24,
              ]}
            />
            <meshStandardMaterial
              color={n.id === selected ? '#c2ff3a' : i % 3 === 0 ? '#7786b8' : '#36562d'}
              metalness={0.55}
              roughness={0.35}
              emissive={n.id === selected ? '#5a7a12' : '#071207'}
              emissiveIntensity={0.7}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.55, 0.008, 6, 48]} />
            <meshBasicMaterial
              color={n.id === selected ? '#c2ff3a' : '#47643a'}
              transparent
              opacity={0.6}
            />
          </mesh>
        </group>
      ))}
      {curves.map((c, i) => (
        <group key={i}>
          <line geometry={c.geometry}>
            <lineBasicMaterial
              color="#8bce4b"
              transparent
              opacity={c.flow.to === selected || c.flow.from === selected ? 0.65 : 0.16}
            />
          </line>
          <mesh
            ref={(el) => (beads.current[i] = el)}
            position={c.curve.getPoint((i * 0.11) % 1)}
          >
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshBasicMaterial color="#ddff9f" />
          </mesh>
        </group>
      ))}
      <OrbitControls
        ref={orbit}
        enablePan={false}
        minDistance={5}
        maxDistance={16}
        autoRotate={false}
      />
    </>
  );
}
export function GalaxyScene({ data, selected, onSelect, active, paused, onLost }) {
  return (
    <Canvas
      camera={{ position: [0, 6.5, 8], fov: 48 }}
      dpr={1.25}
      frameloop={active && !paused ? 'always' : 'demand'}
      gl={{ powerPreference: 'low-power' }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })
      }
    >
      <Cosmos
        nodes={data.nodes}
        flows={data.flows}
        selected={selected}
        onSelect={onSelect}
        active={active}
        paused={paused}
      />
    </Canvas>
  );
}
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
export function CinemaScene({ onReady, onLost }) {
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
