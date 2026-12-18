import * as THREE from 'three';
// Truncate an icosahedron: 12 pentagons + 20 hexagons, projected onto a sphere.
export function footballPanels(radius = 1.2) {
  const ico = new THREE.IcosahedronGeometry(1, 0),
    p = ico.attributes.position;
  const vertices = [],
    index = [],
    seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const key = v
      .toArray()
      .map((x) => x.toFixed(5))
      .join(',');
    if (!seen.has(key)) {
      seen.set(key, vertices.length);
      vertices.push(v);
    }
    index.push(seen.get(key));
  }
  ico.dispose();
  const neighbours = vertices.map(() => new Set()),
    faces = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3);
    faces.push([a, b, c]);
    for (const [x, y] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      neighbours[x].add(y);
      neighbours[y].add(x);
    }
  }
  const point = (a, b) =>
    vertices[a]
      .clone()
      .multiplyScalar(2 / 3)
      .addScaledVector(vertices[b], 1 / 3)
      .normalize()
      .multiplyScalar(radius);
  const panels = vertices.map((v, i) => {
    const normal = v.clone().normalize(),
      u = vertices[[...neighbours[i]][0]].clone().projectOnPlane(normal).normalize(),
      w = new THREE.Vector3().crossVectors(normal, u);
    const points = [...neighbours[i]].map((j) => point(i, j));
    points.sort((a, b) => Math.atan2(a.dot(w), a.dot(u)) - Math.atan2(b.dot(w), b.dot(u)));
    return { black: true, points };
  });
  for (const [a, b, c] of faces)
    panels.push({
      black: false,
      points: [point(a, b), point(b, a), point(b, c), point(c, b), point(c, a), point(a, c)],
    });
  return panels;
}
export function curvedPanel(points, radius = 1.204, subdivisions = 5) {
  const center = points
      .reduce((s, v) => s.add(v), new THREE.Vector3())
      .normalize()
      .multiplyScalar(radius),
    positions = [];
  function vertex(a, b, c, i, j) {
    return a
      .clone()
      .multiplyScalar(1 - (i + j) / subdivisions)
      .addScaledVector(b, i / subdivisions)
      .addScaledVector(c, j / subdivisions)
      .normalize()
      .multiplyScalar(radius);
  }
  function triangle(a, b, c) {
    for (const v of [a, b, c]) positions.push(v.x, v.y, v.z);
  }
  for (let edge = 0; edge < points.length; edge++) {
    const a = center,
      b = points[edge],
      c = points[(edge + 1) % points.length];
    for (let i = 0; i < subdivisions; i++)
      for (let j = 0; j < subdivisions - i; j++) {
        triangle(vertex(a, b, c, i, j), vertex(a, b, c, i + 1, j), vertex(a, b, c, i, j + 1));
        if (i + j < subdivisions - 1)
          triangle(
            vertex(a, b, c, i + 1, j),
            vertex(a, b, c, i + 1, j + 1),
            vertex(a, b, c, i, j + 1),
          );
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}
