import { BufferGeometry, Float32BufferAttribute, Vector3, type Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Comb short, tapered strands along the orange locks. Seeded per vertex so
// changing costumes never makes the fur crawl. Baked into the same draw.
export function comb(mesh: Mesh, crest = false) {
  const source = mesh.geometry;
  const { position, normal, lightDye, darkDye } = source.attributes;
  const points: number[] = [],
    normals: number[] = [],
    brights: number[] = [],
    shadows: number[] = [];
  const p = new Vector3(),
    n = new Vector3(),
    tangent = new Vector3(),
    side = new Vector3();
  const base = new Vector3(),
    tip = new Vector3(),
    l = new Vector3(),
    r = new Vector3();
  let seed = 353927;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < position.count; i++) {
    // Skip the eyebrows and striped horns.
    if (lightDye.getZ(i) > 0.188 || lightDye.getX(i) < 0.902) continue;
    n.fromBufferAttribute(normal, i);
    p.fromBufferAttribute(position, i);
    if (n.z < -0.27 || p.z < -0.013 || n.lengthSq() < 0.9) continue;
    const length = 0.026 + sample() * 0.037;
    const width = 0.003 + sample() * 0.007;
    const shade = 0.806 + sample() * 0.355;
    tangent.set((crest ? 0.47 : Math.sign(p.x) * 0.664) + sample() * 0.48 - 0.24, crest ? 1 : -0.9, 0);
    tangent.addScaledVector(n, -tangent.dot(n)).normalize();
    side.crossVectors(tangent, n).normalize();
    base
      .copy(p)
      .addScaledVector(n, 0.00072)
      .addScaledVector(side, sample() * 0.026 - 0.013);
    tip.copy(base).addScaledVector(tangent, length).addScaledVector(n, 0.018);
    l.copy(base).addScaledVector(side, -width);
    r.copy(base).addScaledVector(side, width);
    points.push(l.x, l.y, l.z, r.x, r.y, r.z, tip.x, tip.y, tip.z);
    for (let j = 0; j < 3; j++) {
      normals.push(n.x, n.y, n.z);
      const v = shade + j * 0.039;
      brights.push(lightDye.getX(i) * v, lightDye.getY(i) * v, lightDye.getZ(i) * v);
      shadows.push(darkDye.getX(i) * v, darkDye.getY(i) * v, darkDye.getZ(i) * v);
    }
  }
  const count = points.length / 3;
  const fur = new BufferGeometry();
  fur.setAttribute('position', new Float32BufferAttribute(points, 3));
  fur.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  fur.setAttribute('lightDye', new Float32BufferAttribute(brights, 3));
  fur.setAttribute('darkDye', new Float32BufferAttribute(shadows, 3));
  fur.setAttribute('polish', new Float32BufferAttribute(new Float32Array(count).fill(0.02), 1));
  fur.setAttribute('uv', new Float32BufferAttribute(new Float32Array(count * 2), 2));
  fur.setIndex(Array.from({ length: count }, (_, i) => i));
  mesh.geometry = mergeGeometries([source, fur]);
}
