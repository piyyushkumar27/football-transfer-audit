import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import Ground from './Ground';
import * as THREE from 'three';
import { footballPanels, curvedPanel } from './footballGeometry';
import './showpiece-scene.css';
function Ball({ policy, command }) {
  const group = useRef(),
    drag = useRef(null),
    kick = useRef(null),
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
      kick.current = null;
      group.current.position.set(0, 0.25, 0);
    } else if (command.type === 'kick') {
      kick.current = performance.now();
    } else offset.current[1] += command.type === 'left' ? -0.4 : 0.4;
    group.current.rotation.set(...offset.current, 0);
    invalidate();
  }, [command, invalidate]);
  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    if (kick.current !== null) {
      const t = Math.min(1, (performance.now() - kick.current) / 1200);
      group.current.position.y = 0.25 + Math.sin(Math.PI * t) * 1.1;
      group.current.position.z = Math.sin(Math.PI * t) * 1.4;
      group.current.rotation.x = offset.current[0] + t * Math.PI * 2;
      if (t < 1) invalidate();
      else {
        kick.current = null;
        group.current.position.z = 0;
        group.current.rotation.x = offset.current[0];
      }
      return;
    }
    if (policy.float) {
      group.current.position.y = 0.25 + Math.sin(clock.elapsedTime * 0.8) * 0.13;
      group.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 1.4) * 0.008);
      if (!drag.current) {
        offset.current[1] += Math.min(delta, 0.05) * 0.12;
        group.current.rotation.y = offset.current[1];
      }
    } else {
      group.current.scale.setScalar(1);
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
function OrbitingBalls({ policy }) {
  const ring = useRef(null);
  useFrame(({ clock }, delta) => {
    if (!ring.current || !policy.float) return;
    ring.current.rotation.y = clock.elapsedTime * 0.18;
    ring.current.rotation.x = 0.92 + Math.sin(clock.elapsedTime * 0.28) * 0.05;
  });
  return (
    <group ref={ring} position={[0, 0.25, 0]}>
      <mesh>
        <torusGeometry args={[2.05, 0.012, 6, 96]} />
        <meshBasicMaterial color="#2448ed" transparent opacity={0.32} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => {
        const angle = (index / 7) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 2.05, Math.sin(angle) * 2.05, 0]}>
            <sphereGeometry args={[0.115, 16, 12]} />
            <meshStandardMaterial
              color={index % 3 === 0 ? '#2448ed' : '#eef0f3'}
              emissive={index % 3 === 0 ? '#1737bd' : '#000000'}
              emissiveIntensity={0.45}
              roughness={0.42}
              metalness={0.08}
            />
          </mesh>
        );
      })}
    </group>
  );
}
function ParticleStream({ policy }) {
  const points = useRef(null);
  const count = 84;
  const geometry = useMemo(() => {
    const next = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    next.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    next.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4.5);
    return next;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    if (!points.current || !policy.float) return;
    const positions = geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const progress = (i / count + clock.elapsedTime * 0.16) % 1;
      const radius = 4.1 - progress * 2.1;
      const angle = i * 2.399963 + progress * 2.4;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 0.25 + Math.sin(angle) * radius * 0.48;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.72;
    }
    geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial
        color="#6d86ed"
        size={0.045}
        sizeAttenuation
        transparent
        opacity={0.62}
      />
    </points>
  );
}
function CameraDrift({ policy }) {
  const pointer = useThree((state) => state.pointer);
  const camera = useThree((state) => state.camera);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, delta) => {
    if (!policy.float) return;
    const t = clock.elapsedTime;
    target.set(
      Math.sin(t * 0.22) * 0.16 + pointer.x * 0.22,
      3.2 + Math.cos(t * 0.19) * 0.08 + pointer.y * 0.12,
      8.5,
    );
    camera.position.lerp(target, Math.min(1, delta * 1.2));
    camera.lookAt(pointer.x * 0.08, 0.18 + pointer.y * 0.04, 0);
  });
  return null;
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
      <pointLight position={[-3, 0.6, -2]} intensity={12} color="#abc9ec" />
      <CameraDrift policy={policy} />
      <Ball policy={policy} command={command} />
      <OrbitingBalls policy={policy} />
      <ParticleStream policy={policy} />
      <Ground compact={policy.segments === 24} />
    </>
  );
}
export default function FootballScene({ policy, command, onReady, onLost }) {
  return (
    <Canvas
      camera={{ position: [0, 3.2, 8.5], fov: 43 }}
      dpr={policy.dpr}
      frameloop={policy.frameLoop}
      gl={{ antialias: policy.dpr > 1, alpha: true, powerPreference: 'low-power' }}
      style={{ touchAction: 'none', cursor: 'grab' }}
    >
      <Stage policy={policy} command={command} onReady={onReady} onLost={onLost} />
    </Canvas>
  );
}
