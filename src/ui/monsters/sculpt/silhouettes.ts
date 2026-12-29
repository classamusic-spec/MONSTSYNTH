import type { Group, ShaderMaterial } from 'three';
import type { Accessory } from '../../../model/monsters';
import type { MonsterKind } from '../../../model/types';
import { Part, gold, icing, sides, type Dye, type XYZ } from './clay';
import { comb } from './fluff';
import type { Design, Pose } from './studio';

export interface Rig {
  kind: MonsterKind;
  accessory: Accessory;
  root: Group;
  coat: Dye;
  material: ShaderMaterial;
  d: Design;
  extras: Part;
}

export type Gesture = (p: Pose, time: number) => void;

function antennae({ root, coat, material }: Rig): Gesture {
  const sensors = sides.map((s) => {
    const tip: XYZ = [s * 0.26, 0.373, 0.012];
    return new Part()
      .sweep(coat, [[0, 0, 0], [s * 0.058, 0.18, 0], [s * 0.152, 0.288, 0.01], tip], [0.079, 0.046, 0.037, 0.053])
      .ball(['99ffff', '0086f4', 1], tip, 0.135, 22)
      .ball(['ffffff', 'b6faff', 0.56], [tip[0] - 0.025, tip[1] + 0.073, 0.115], 0.021)
      .join(root, material, 'antenna', [s * 0.193, 0.363, 0]);
  });
  return (p, t) =>
    sensors.forEach((tip, i) => {
      const s = sides[i];
      tip.rotation.z = s * (0.054 * Math.sin(2.6 * t + i) + 0.24 * p.sing);
      tip.rotation.x = 0.12 * Math.sin(2.6 * t + i);
    });
}

function boom({ extras, coat, root, material, accessory }: Rig): Gesture | undefined {
  // Ivory horns grown in three sections and trimmed with apricot stripes.
  for (const s of sides) {
    extras.sweep(
      icing,
      [
        [s * 0.357, 0.266, 0.014],
        [s * 0.534, 0.493, 0.007],
        [s * 0.609, 0.724, -0.032],
        [s * 0.574, 0.863, -0.016],
      ],
      [0.183, 0.156, 0.129, 0.085, 0.041, 0.0],
      28,
      16,
      ['ffb16c', 'c2562e', 0.23],
    );
    // Layered locks curl away from each cheek.
    for (let i = 0; i < 7; i++) {
      const a = 0.674 + 0.314 * i;
      const y = 0.6 * Math.cos(a) - 0.068;
      const x = s * 0.638 * Math.sin(a);
      const endX = s * (0.781 + 0.026 * Math.sin(4 * a)) * Math.sin(a + 0.05);
      const endY = 0.689 * Math.cos(a) - 0.169;
      extras.sweep(
        i % 2 ? ['ff8320', 'd32805', 0.08] : coat,
        [
          [x * 0.62, y + 0.093, 0.019],
          [x, y, 0.173],
          [endX, endY, 0.131],
        ],
        [0.032, 0.156, 0.146, 0.088, 0],
        15,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = 1.055 + i * 0.427;
      const x = s * 0.549 * Math.sin(a);
      const y = 0.57 * Math.cos(a) - 0.086;
      extras.sweep(
        coat,
        [
          [x * 0.71, y + 0.028, 0.18],
          [x, y, 0.334],
          [x + s * 0.105, y - 0.149, 0.284],
        ],
        [0.025, 0.12, 0.095, 0.0],
      );
    }
    // Arched, tapered eyebrows.
    extras.sweep(
      ['802209', '611005', 0.09],
      [
        [s * 0.102, 0.296, 0.455],
        [s * 0.219, 0.347, 0.407],
        [s * 0.351, 0.316, 0.342],
      ],
      [0, 0.039, 0.044, 0.032, 0.0],
    );
  }
  if (accessory === 'beanie') return;
  const crest = new Part();
  for (const [x, y] of [
    [-0.26, 0.25],
    [-0.041, 0.39],
    [0.163, 0.289],
  ]) {
    crest.sweep(
      coat,
      [
        [x * 0.74, -0.051, 0],
        [x, 0.131, 0.049],
        [x + 0.113, y, 0.026],
      ],
      [0.103, 0.13, 0.133, 0.071, 0.0],
      14,
      14,
    );
  }
  const hair = crest.join(root, material, 'crest', [0, 0.369, 0.175]);
  comb(hair, true);
  if (accessory === 'headphones') hair.scale.y = 0.762;
  return (p, t) => {
    hair.rotation.z = 0.054 * Math.sin(t * 2.8) - p.sing * 0.178;
  };
}

function grumble({ extras }: Rig) {
  const lime: Dye = ['74ffb0', '018658', 0.33];
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.482;
    const high = 0.298 - 0.035 * Math.abs(i);
    extras.oval(lime, [0.674 * Math.sin(angle), 0.666 * Math.cos(angle) - 0.132, -0.014], [0.166, high, 0.147], [0, 0, -angle], 18);
  }
  for (const s of sides) {
    extras.oval(['368b3e', '0c693c', 0.0], [s * 0.069, -0.177, 0.599], [0.023, 0.038, 0.014], [0, 0, -s * 0.298]);
  }
}

function spark({ extras, root, material }: Rig): Gesture {
  const glints = sides.map((s) => {
    const twinkle = new Part();
    for (const a of [0, Math.PI / 2]) {
      twinkle.oval(gold, [0, 0, 0], [0.024, 0.108, 0.044], [0, 0, a]);
    }
    const at: XYZ = s === 1 ? [0.784, 0.529, 0.193] : [-0.72, -0.539, 0.072];
    extras.ball(icing, [at[0] + s * 0.084, at[1] + 0.14, 0.19], 0.037);
    return twinkle.join(root, material, 'glint', at);
  });
  return (p, t) =>
    glints.forEach((g, i) => {
      g.rotation.z = 0.326 * Math.sin(t * 3 + i);
      g.scale.setScalar(0.85 + 0.153 * Math.cos(t * 3 + i) + 0.49 * p.sing);
    });
}

function puff({ root, extras, material, coat }: Rig): Gesture {
  const cloud = new Part();
  for (const s of sides) {
    extras
      .ball(coat, [s * 0.443, 0.166, 0.036], 0.323, 20)
      .ball(coat, [s * 0.633, -0.148, 0.103], 0.312, 20)
      .ball(coat, [s * 0.367, -0.328, 0.062], 0.292, 18)
      .ball(coat, [s * 0.193, -0.413, 0.018], 0.227, 18);
  }
  const froth: Dye = ['fefbff', 'b583ff', 0.164];
  cloud
    .ball(froth, [0, -0.113, 0.115], 0.334, 24)
    .ball(froth, [-0.202, -0.218, 0.164], 0.224, 20)
    .ball(froth, [0.223, -0.183, 0.12], 0.24, 20)
    .sweep(
      froth,
      [
        [-0.091, 0.031, 0.129],
        [0.017, 0.167, 0.161],
        [0.232, 0.213, 0.208],
        [0.331, 0.333, 0.221],
      ],
      [0.161, 0.139, 0.094, 0.054, 0],
    );
  const tuft = cloud.join(root, material, 'billow', [-0.097, 0.418, 0.045]);
  return (p, t) => {
    tuft.rotation.z = 0.105 * Math.sin(t * 1.797) + 0.109 * p.sing;
  };
}

function mimic({ root, extras, material, coat, accessory }: Rig): Gesture {
  const inner: Dye = ['ffd6ea', 'ec306b', 0.226];
  const ears = sides.map((s) => {
    const ear = new Part();
    ear
      .oval(coat, [s * 0.19, 0.137, 0], [0.321, 0.391, 0.212], [0, 0, -s * 0.59], 24)
      .oval(inner, [s * 0.191, 0.131, 0.118], [0.255, 0.32, 0.131], [0, 0, -s * 0.59], 24)
      .ring(coat, [s * 0.19, 0.133, 0.143], 0.236, 0.297, 0.056, [0, 0, -s * 0.59])
      .sweep(
        ['f76599', 'bd1472', 0.118],
        [
          [s * 0.129, 0.078, 0.213],
          [s * 0.294, 0.17, 0.224],
          [s * 0.255, 0.244, 0.23],
          [s * 0.158, 0.236, 0.24],
          [s * 0.146, 0.173, 0.245],
          [s * 0.208, 0.17, 0.249],
        ],
        [0.019, 0.03, 0.026, 0.021, 0.013, 0.007],
        24,
      );
    return ear.join(root, material, 'ear', [s * 0.426, 0.248, -0.039]);
  });
  if (accessory === 'none')
    extras.sweep(
      coat,
      [
        [0.113, 0.384, 0.009],
        [-0.015, 0.526, 0.054],
        [-0.015, 0.667, 0.072],
        [0.127, 0.736, 0.115],
        [0.249, 0.656, 0.161],
        [0.205, 0.568, 0.207],
        [0.13, 0.581, 0.211],
      ],
      [0.134, 0.089, 0.076, 0.066, 0.06, 0.061, 0.0],
      32,
      12,
    );
  return (p, t) =>
    ears.forEach((ear, i) => {
      ear.rotation.z = sides[i] * (0.058 * Math.sin(3.4 * t + i) + p.sing * 0.292);
    });
}

export function details(rig: Rig): Gesture | undefined {
  switch (rig.kind) {
    case 'bloop':
      return antennae(rig);
    case 'boom':
      return boom(rig);
    case 'grumble':
      grumble(rig);
      return;
    case 'spark':
      return spark(rig);
    case 'puff':
      return puff(rig);
    case 'mimic':
      return mimic(rig);
  }
}

const shoulders: Record<Exclude<MonsterKind, 'spark'>, XYZ> = {
  bloop: [0.515, -0.241, 0.105],
  boom: [0.569, -0.273, 0.269],
  grumble: [0.615, -0.227, 0.194],
  puff: [0.547, -0.25, 0.322],
  mimic: [0.501, -0.25, 0.096],
};

export function hands({ kind, root, material, coat }: Rig): Gesture | undefined {
  if (kind === 'spark') return;
  const [x, y, z] = shoulders[kind];
  const size = kind === 'puff' ? 0.75 : 0.9;
  const arms = sides.map((s) => {
    const palm = new Part();
    palm
      .sweep(
        coat,
        [
          [-0.075, 0, -0.039],
          [0.032, 0, 0.019],
          [0.131, -0.035, 0.085],
          [0.24, 0.029, 0.147],
          [0.289, 0.102, 0.168],
        ],
        [0.0, 0.079, 0.107, 0.097, 0.103, 0.064],
        14,
        12,
      )
      .oval(coat, [0.269, 0.099, 0.169], [0.113, 0.117, 0.088], [0, 0, -0.298])
      .oval(coat, [0.186, 0.129, 0.217], [0.051, 0.089, 0.048], [0.12, -0.138, 0.685], 12);
    for (const i of [-1, 0, 1]) {
      palm.oval(coat, [0.283 + i * 0.061, 0.187 - 0.022 * Math.abs(i), 0.173], [0.043, 0.078, 0.055], [0, 0, -0.288 - 0.275 * i], 10);
    }
    const arm = palm.join(root, material, 'arm', [s * x, y, z]);
    arm.scale.set(size * s, size, size);
    return arm;
  });
  return (p, t) =>
    arms.forEach((arm, i) => {
      const base = kind === 'grumble' ? -1.217 : kind === 'boom' ? -0.672 : kind === 'mimic' ? -0.073 : i === 0 ? -0.671 : 0.182;
      const sway = 0.105 * Math.sin(t * 2.573 + i * 2.15);
      const lift = p.happy ? 0.637 : p.sing * (kind === 'boom' ? 0.805 : 0.433);
      arm.rotation.z = sides[i] * (p.sleeping ? -1.27 : base + sway + lift);
      arm.rotation.y = -sides[i] * (kind === 'grumble' || kind === 'boom' ? 0.487 : 0.121);
    });
}

export function feet({ kind, root, material, coat }: Rig): Gesture | undefined {
  if (kind === 'bloop' || kind === 'spark' || kind === 'puff') return;
  const big = kind === 'grumble';
  const pads = sides.map((s) => {
    const toe = new Part().oval(coat, [0, 0, 0], [big ? 0.222 : 0.198, 0.149, 0.24], [0, -s * 0.229, 0], 20);
    if (big) {
      for (const i of [-1, 0, 1]) {
        toe.oval(icing, [i * 0.087, -0.012, 0.232 - Math.abs(i) * 0.015], [0.044, 0.038, 0.061], [0, 0, 0], 10);
      }
    }
    return toe.join(root, material, 'foot', [s * (big ? 0.342 : 0.248), -0.736, 0.233]);
  });
  return (p, t) =>
    pads.forEach((foot, i) => {
      const stomp = Math.max(0, Math.sin(t * 13.9) * sides[i]) * p.sing;
      foot.position.y = -0.743 + (big ? 0.046 : 0.08) * stomp;
      foot.position.z = (big ? 0.311 : 0.246) + 0.075 * stomp;
      foot.rotation.x = -0.332 * stomp;
    });
}
