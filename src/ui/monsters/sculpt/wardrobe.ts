import { ExtrudeGeometry, Shape } from 'three';
import type { Accessory } from '../../../model/monsters';
import type { Gesture, Rig } from './silhouettes';
import { Part, berry, gold, grape, icing, ink, sides, sphere, type Dye, type XYZ } from './clay';

const orchid: Dye = ['ff5399', '930644', 0.62];
const mint: Dye = ['27ffe4', '007fcd', 0.57];
const over = Math.PI / 2;

function crown() {
  const hat = new Part().oval(gold, [0, 0.051, 0], [0.271, 0.103, 0.181]).ring(gold, [0, 0.009, 0], 0.261, 0.179, 0.026, [over, 0, 0]);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.151;
    const y = i === 0 ? 0.293 : 0.229;
    const tip: XYZ = [x * 1.659, y, 0.045];
    hat
      .sweep(gold, [[x, 0.036, 0.025], [x * 1.43, 0.141, 0.032], tip], [0.109, 0.094, 0.043, 0.024])
      .ball(gold, tip, 0.043)
      .ball(i === 0 ? orchid : mint, [x * 1.1, 0.079, i === 0 ? 0.18 : 0.137], i === 0 ? 0.056 : 0.035);
  }
  return hat;
}

function party() {
  return new Part()
    .sweep(
      grape,
      [
        [0, 0, 0],
        [0.016, 0.186, 0.0],
        [0.057, 0.376, 0.0],
      ],
      [0.183, 0.124, 0.067, 0],
      16,
      24,
    )
    .sweep(
      gold,
      [
        [0.014, 0.101, 0.0],
        [0.015, 0.176, 0.0],
      ],
      [0.151, 0.133, 0.112],
      10,
      24,
    )
    .sweep(
      mint,
      [
        [0.034, 0.249, 0.0],
        [0.041, 0.288, 0.0],
      ],
      [0.09, 0.069],
      8,
      24,
    )
    .ring(grape, [0, 0.021, 0], 0.177, 0.177, 0.028, [over, 0, 0.098])
    .ball(orchid, [0.057, 0.365, 0], 0.075);
}

function flower() {
  const hat = new Part();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    hat.oval(berry, [0.107 * Math.sin(angle), 0.107 * Math.cos(angle), 0], [0.076, 0.101, 0.056], [0, 0, -angle]);
  }
  return hat.ball(gold, [0, 0, 0.07], 0.086);
}

function bow() {
  const hat = new Part();
  for (const s of sides) {
    hat
      .oval(berry, [s * 0.149, 0.027, 0], [0.153, 0.12, 0.061], [0, 0, s * 0.362])
      .oval(orchid, [s * 0.142, 0.029, 0.044], [0.116, 0.054, 0.023], [0, 0, s * 0.221])
      .oval(berry, [s * 0.132, -0.076, -0.029], [0.065, 0.163, 0.034], [0, 0, s * 0.996]);
  }
  return hat.ball(orchid, [0, 0, 0.063], 0.087);
}

function halo() {
  return new Part()
    .ring(gold, [0, 0, 0], 0.377, 0.286, 0.036, [1.304, 0, 0])
    .oval(icing, [0.312, 0.057, 0.0], [0.015, 0.082, 0.032])
    .oval(icing, [0.312, 0.057, 0.0], [0.062, 0.016, 0.027]);
}

function shades(radius: number, distance: number) {
  const hat = new Part();
  // Bloop gets one large visor. Spark gets two star lenses and a bridge.
  for (const s of distance ? sides : [0]) {
    for (const rim of [true, false]) {
      const outline = new Shape();
      const size = radius * (rim ? 1.263 : 1.071);
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * i) / 5;
        const r = i % 2 ? size * 0.676 : size;
        const x = r * Math.sin(a),
          y = r * Math.cos(a);
        if (!i) outline.moveTo(x, y);
        else outline.lineTo(x, y);
      }
      outline.closePath();
      const geometry = new ExtrudeGeometry(outline, {
        depth: 0.017,
        bevelSize: 0.017,
        bevelThickness: 0.014,
        bevelSegments: 3,
      });
      hat.add(geometry, rim ? orchid : ['553d92', '100b30', 0.054], [s * distance * 1.219, 0, rim ? 0 : 0.036]);
    }
    const shimmer: Dye = ['dadffe', '6f82ff', 0.39];
    const cx = s * distance * 1.219;
    hat
      .oval(shimmer, [cx - radius * 0.263, 0.137 * radius, 0.076], [radius * 0.078, radius * 0.337, 0.013], [0, 0, -0.61])
      .oval(grape, [cx - radius * 0.16, 0.037 * radius, 0.076], [radius * 0.034, radius * 0.287, 0.012], [0, 0, -0.61])
      .oval(icing, [cx + radius * 0.357, 0.103 * radius, 0.076], [radius * 0.041, radius * 0.181, 0.012])
      .oval(icing, [cx + radius * 0.357, 0.103 * radius, 0.076], [radius * 0.136, radius * 0.033, 0.012]);
  }
  if (distance) hat.oval(orchid, [0, 0, 0], [0.122, 0.038, 0.023]);
  return hat;
}

function beanie() {
  const hat = new Part()
    .add(
      sphere(32, 20, (p) => {
        p.y = Math.max(p.y, -0.222);
      }).scale(0.435, 0.259, 0.298),
      grape,
    )
    .ball(icing, [0.067, 0.243, 0.0], 0.089, 16);
  for (let i = -3; i <= 3; i++) {
    const x = Math.sin(i * 0.342);
    const z = Math.cos(i * 0.342);
    hat.sweep(
      ['7054cd', '342577', 0.03],
      [
        [0.431 * x, -0.068, 0.298 * z],
        [0.378 * x, 0.134, 0.257 * z],
        [0.261 * x, 0.206, 0.18 * z],
        [0.041, 0.259, 0.0],
      ],
      [0.014, 0.018, 0.019, 0.006],
      18,
      6,
    );
  }
  return hat.ring(gold, [0, 0, 0], 0.393, 0.264, 0.092, [over, 0, 0]);
}

function headphones(width: number) {
  const hat = new Part();
  const profile = (y: number) =>
    [
      [-width, 0.0, 0],
      [-width * 0.854, 0.391 + y, 0.0],
      [0, 0.657 + y, 0.0],
      [width * 0.854, 0.391 + y, 0],
      [width, 0, 0],
    ] as XYZ[];
  hat
    .sweep(ink, profile(0), [0.073, 0.061, 0.062, 0.061, 0.073], 30)
    .sweep(mint, profile(0.05), [0.046, 0.038, 0.031, 0.038, 0.046], 30);
  for (const s of sides) {
    hat
      .oval(ink, [s * width, 0, 0.033], [0.127, 0.219, 0.239], [0, 0, -s * 0.081], 22)
      .oval(orchid, [s * (width + 0.064), 0.007, 0.065], [0.122, 0.193, 0.213], [0, 0, -s * 0.081], 20)
      .oval(mint, [s * (width + 0.147), 0.021, 0.079], [0.057, 0.117, 0.117], [0, 0, -s * 0.081]);
  }
  return hat;
}

export function dress({ kind, material, root, d }: Rig, accessory: Accessory): Gesture | undefined {
  let piece: Part;
  let at: XYZ;
  let tilt = 0;
  switch (accessory) {
    case 'none':
      return;
    case 'shades':
      piece = shades(d.eye[3], d.eye[0]);
      at = [0, d.eye[1] + 0.028, d.eye[2] + d.eye[3] * 0.654];
      break;
    case 'beanie':
      piece = beanie();
      at = [0.023, 0.472, 0.384];
      tilt = -0.137;
      break;
    case 'party':
      piece = party();
      at = [0.021, kind === 'boom' ? 0.493 : 0.441, 0.363];
      tilt = -0.186;
      break;
    case 'headphones':
      piece = headphones(kind === 'mimic' ? 0.62 : 0.713);
      at = [0, 0.021, 0.252];
      break;
    case 'crown':
      piece = crown();
      at = [0, kind === 'spark' ? 0.511 : 0.457, 0.367];
      tilt = -0.143;
      break;
    case 'flower':
      piece = flower();
      at = [0.344, 0.358, 0.398];
      break;
    case 'bow':
      piece = bow();
      at = [0.296, 0.376, 0.421];
      tilt = -0.357;
      break;
    case 'halo':
      piece = halo();
      at = [0, 0.786, 0.419];
      tilt = -0.09;
      break;
  }
  const item = piece.join(root, material, accessory, at);
  return (p, t) => {
    item.position.y = at[1] + (accessory === 'halo' ? 0.026 * Math.sin(t * 2.459) : 0);
    if (accessory === 'shades') {
      const raised = p.happy || p.sleeping;
      if (raised) item.position.y = 0.493;
      item.scale.setScalar(raised ? 0.81 : 1);
    }
    item.rotation.z = tilt + (accessory === 'shades' ? 0 : p.sing * 0.085);
  };
}
