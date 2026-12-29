import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  Euler,
  type ShaderMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rgb } from './studio';

export type XYZ = [number, number, number];
export type Dye = [bright: string, shadow: string, shine: number];
export const ink: Dye = ['321738', '150825', 0.01];
export const icing: Dye = ['fffcec', 'ffbf70', 0.2];
export const gold: Dye = ['fff066', 'ff6d08', 0.66];
export const berry: Dye = ['ff6ea2', 'cc1062', 0.65];
export const grape: Dye = ['9773ff', '36259d', 0.28];

export const sides = [-1, 1] as const;
const zero: XYZ = [0, 0, 0];
const tau = Math.PI * 2;

/** Deform a unit sphere and keep normals continuous across the longitude seam. */
export function sphere(u: number, v: number, warp?: (p: Vector3) => void) {
  const g = new SphereGeometry(1, u, v);
  if (!warp) return g;
  const pos = g.getAttribute('position');
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    warp(p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const normal = g.getAttribute('normal');
  const neighbour = new Vector3();
  for (let y = 0; y <= v; y++) {
    const first = y * (u + 1);
    const atPole = y === 0 || y === v;
    p.set(0, 0, 0);
    for (let x = 0; x <= u; x += atPole ? 1 : u) {
      p.add(neighbour.fromBufferAttribute(normal, first + x));
    }
    p.normalize();
    for (let x = 0; x <= u; x += atPole ? 1 : u) normal.setXYZ(first + x, p.x, p.y, p.z);
  }
  return g;
}

export function tint(g: BufferGeometry, dye: Dye) {
  const count = g.getAttribute('position').count;
  const [high, low, shine] = dye;
  for (const [key, value] of [
    ['lightDye', high],
    ['darkDye', low],
  ]) {
    const colors = new Float32Array(count * 3);
    const colour = rgb(value);
    for (let i = 0; i < count; i++) colors.set(colour, i * 3);
    g.setAttribute(key, new Float32BufferAttribute(colors, 3));
  }
  g.setAttribute('polish', new Float32BufferAttribute(new Float32Array(count).fill(shine), 1));
  return g;
}

/** A part is one moving joint. Merge its layers and painted details into one draw. */
export class Part {
  private readonly shapes: BufferGeometry[] = [];

  get empty() {
    return !this.shapes.length;
  }

  add(g: BufferGeometry, dye: Dye, at: XYZ = zero, rot: XYZ = zero) {
    const matrix = new Matrix4().makeRotationFromEuler(new Euler(...rot));
    matrix.setPosition(...at);
    // Extruded shapes are non-indexed. The other surfaces share vertices.
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    this.shapes.push(tint(g.applyMatrix4(matrix), dye));
    return this;
  }

  oval(dye: Dye, at: XYZ, size: XYZ, rot: XYZ = zero, segments = 16) {
    return this.add(sphere(segments, Math.ceil(segments * 0.67)).scale(...size), dye, at, rot);
  }

  ball(dye: Dye, at: XYZ, r: number, segments = 14) {
    return this.oval(dye, at, [r, r, r], zero, segments);
  }

  /** Tapered curved horns, locks of hair, fingers and embroidered seams. */
  sweep(dye: Dye, knots: XYZ[], widths: number[], segments = 12, sides = 10, band?: Dye) {
    const curve = new CatmullRomCurve3(knots.map((k) => new Vector3(...k)));
    const g = new TubeGeometry(curve, segments, 1, sides, false);
    const pos = g.getAttribute('position');
    const p = new Vector3();
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const centre = curve.getPointAt(u);
      const j = u * (widths.length - 1);
      const k = Math.floor(j);
      const radius = widths[k] + ((widths[k + 1] ?? widths[k]) - widths[k]) * (j - k);
      for (let side = 0; side <= sides; side++) {
        const idx = i * (sides + 1) + side;
        p.fromBufferAttribute(pos, idx).sub(centre).multiplyScalar(radius).add(centre);
        pos.setXYZ(idx, p.x, p.y, p.z);
      }
    }
    g.computeVertexNormals();
    this.add(g, dye);
    if (band) {
      const light = rgb(band[0]),
        dark = rgb(band[1]);
      for (let i = 0; i < pos.count; i++) {
        const u = g.getAttribute('uv').getX(i);
        if ((u > 0.305 && u < 0.41) || (u > 0.643 && u < 0.736)) {
          g.getAttribute('lightDye').setXYZ(i, light[0], light[1], light[2]);
          g.getAttribute('darkDye').setXYZ(i, dark[0], dark[1], dark[2]);
        }
      }
    }
    return this;
  }

  ring(dye: Dye, at: XYZ, rx: number, ry: number, radius: number, rot: XYZ) {
    const points = Array.from({ length: 20 }, (_, i) => new Vector3(rx * Math.cos((tau * i) / 20), ry * Math.sin((tau * i) / 20), 0));
    return this.add(new TubeGeometry(new CatmullRomCurve3(points, true), 36, radius, 8, true), dye, at, rot);
  }

  join(group: Group, paint: ShaderMaterial, name: string, pivot: XYZ = zero) {
    const geometry = mergeGeometries(this.shapes);
    const mesh = new Mesh(geometry, paint);
    mesh.position.set(...pivot);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  }
}
