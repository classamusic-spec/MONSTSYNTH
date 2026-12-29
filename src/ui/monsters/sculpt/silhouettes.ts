import { Vector3, type Vector4, type Group, type ShaderMaterial } from 'three';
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
  palms: Vector4;
  wrist: () => { paint: ShaderMaterial; turn: (angle: number) => void };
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
      if (!p.motion) {
        tip.scale.setScalar(1);
        return;
      }
      const m = p.motion;
      // Diffuse the spring down the two stalks with a little phase lag.
      const wiggle = m.solo * Math.sin(16 * m.progress + i * .92) + (p.happy ? .84 * Math.sin(t * 18 + i) : 0);
      tip.rotation.z += s * (.414 * wiggle + .262 * m.attack * (2 * m.pitch - 1)) - .208 * m.beat - .112 * p.x;
      tip.rotation.x += .29 * wiggle;
      tip.scale.setScalar(1 + .076 * wiggle + .079 * m.attack);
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
    if (p.motion) {
      const m = p.motion;
      hair.rotation.z += .32 * m.solo * Math.cos(8 * Math.PI * m.progress) + .23 * (m.attack * m.side + m.beat);
    }
  };
}

function grumble({ extras, root, material }: Rig): Gesture {
  const ridge = new Part();
  const lime: Dye = ['74ffb0', '018658', 0.33];
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.482;
    const high = 0.298 - 0.035 * Math.abs(i);
    ridge.oval(lime, [0.674 * Math.sin(angle), 0.666 * Math.cos(angle) - 0.132, -0.014], [0.166, high, 0.147], [0, 0, -angle], 18);
  }
  for (const s of sides) {
    extras.oval(['368b3e', '0c693c', 0.0], [s * 0.069, -0.177, 0.606], [0.023, 0.038, 0.014], [0, 0, -s * 0.298]);
  }
  const spines = ridge.join(root, material, 'spines');
  return (p, t) => {
    const m = p.motion;
    const perk = m ? .124*m.attack + .174*m.solo + .092*Math.abs(m.beat) : 0;
    spines.scale.y = 1 + perk;
    spines.rotation.z = m ? -.14*m.beat + .16*m.attack*m.side + .17*m.solo*Math.sin(9*m.progress)
      + (p.happy ? .156*Math.sin(t*18) : .025*Math.sin(t*1.6)) : 0;
  };
}

function spark({ root, material }: Rig): Gesture {
  const glints = sides.map((s) => {
    const twinkle = new Part();
    for (const a of [0, Math.PI / 2]) {
      twinkle.oval(gold, [0, 0, 0], [0.024, 0.108, 0.044], [0, 0, a]);
    }
    const at: XYZ = s === 1 ? [0.784, 0.529, 0.193] : [-0.72, -0.539, 0.072];
    twinkle.ball(icing, [s * 0.084, 0.14, 0.02], 0.037);
    return { glint: twinkle.join(root, material, 'glint', at), at };
  });
  return (p, t) =>
    glints.forEach(({ glint:g, at }, i) => {
      g.rotation.z = 0.326 * Math.sin(t * 3 + i);
      g.scale.setScalar(0.85 + 0.153 * Math.cos(t * 3 + i) + 0.49 * p.sing);
      g.position.set(...at);
      if (!p.motion) return;
      const m = p.motion;
      const orbit = -.72*m.solo*Math.sin(m.progress*6.28) + .39*m.side*m.attack + .197*m.beat
        + (p.happy ? .31*Math.sin(t*14) : 0);
      const c = Math.cos(orbit), s = Math.sin(orbit);
      g.position.set(at[0]*c-at[1]*s, at[0]*s+at[1]*c, at[2] + .31 * Math.abs(orbit));
      g.rotation.z += 2.8 * orbit;
    });
}

function puff({ root, material }: Rig): Gesture {
  const cloud = new Part();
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
    const m = p.motion;
    const breeze = m ? m.solo*Math.cos(6.28*m.progress) + .62*m.beat + .75*m.side*m.attack + (p.happy ? .7*Math.sin(t*11) : 0) : 0;
    tuft.rotation.z += .284*breeze;
    tuft.scale.y = 1 + .159*breeze;
  };
}

function mimic({ root, extras, material, coat, accessory }: Rig): Gesture {
  const inner: Dye = ['ffd6ea', 'ec306b', 0.226];
  const ears = sides.map((s) => {
    const ear = new Part();
    ear
      .oval(coat, [s * 0.19, 0.137, 0], [0.321, 0.391, 0.212], [0, 0, -s * 0.59], 24)
      .oval(inner, [s * 0.191, 0.131, 0.118], [0.255, 0.32, 0.11], [0, 0, -s * 0.59], 24)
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
    // Darken the basin below the raised shell, fading toward the inner curl.
    const shell = ear.join(root, material, 'ear', [s * 0.426, 0.248, -0.039]);
    const { lightDye, darkDye, position } = shell.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (lightDye.getY(i) < 0.8) continue;
      const shade = Math.max(0, 0.221 - position.getZ(i));
      for (const dye of [lightDye, darkDye]) {
        dye.setY(i, dye.getY(i) * (1 - shade * 3.43));
        dye.setZ(i, dye.getZ(i) * (1 - shade * 2.14));
      }
    }
    return shell;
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
      const side = sides[i];
      ear.rotation.z = side * (0.058 * Math.sin(3.4 * t + i) + p.sing * 0.292);
      const m = p.motion;
      // One ear cups the incoming sound and the other flaps in reply.
      const flap = m ? m.solo*Math.sin(12.56*m.progress + i*Math.PI) + .48*side*m.beat
        + .73*m.attack*side*m.side + (p.happy ? .8*Math.sin(t*19+i) : 0) : 0;
      ear.rotation.z += side * (.317 * flap + .333 * (m?.answer ?? 0));
      ear.rotation.y = side * (.511 * flap - .338 * (m?.answer ?? 0));
      ear.scale.y = 1 + .115 * flap;
    });
}

export function details(rig: Rig): Gesture | undefined {
  switch (rig.kind) {
    case 'bloop':
      return antennae(rig);
    case 'boom':
      return boom(rig);
    case 'grumble':
      return grumble(rig);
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
  puff: [0.468, -0.234, 0.264],
  mimic: [0.501, -0.25, 0.096],
};

export function hands({ kind, root, wrist, palms, coat }: Rig): Gesture | undefined {
  if (kind === 'spark') return;
  const [x, y, z] = shoulders[kind];
  const size = kind === 'puff' ? 0.789 : kind === 'grumble' ? 0.858 : 0.896;
  const center = new Vector3();
  const arms = sides.map((s) => {
    const { paint, turn } = wrist();
    const palm = new Part();
    palm
      .sweep(
        coat,
        [
          [-0.075, 0, -0.039],
          [0.032, 0, 0.019],
          [0.131, -0.035, 0.085],
          [0.224, 0.029, 0.147],
          [0.259, 0.102, 0.168],
        ],
        [0.0, 0.079, 0.105, 0.094, 0.089, 0.064],
        14,
        12,
      )
      .oval(coat, [0.255, 0.099, 0.169], [0.114, 0.117, 0.082], [0, 0, -0.236])
      .oval(coat, [0.164, 0.125, 0.196], [0.052, 0.085, 0.049], [0.1, -0.14, 0.768], 12);
    for (const i of [-1, 0, 1]) {
      const h = (i === 0 ? 0.217 : 0.191) - i * 0.008;
      palm.oval(coat, [0.265 + i * 0.073, h, 0.169], [0.046, 0.084, 0.054], [0.077, 0, -0.136 - 0.336 * i], 10);
    }
    if (kind === 'mimic' || kind === 'boom') {
      const pad: Dye = kind === 'mimic' ? ['ffcbda', 'ff68aa', 0.212] : ['ffe0aa', 'f78b32', 0.138];
      palm.oval(pad, [0.25, 0.101, 0.233], [0.069, 0.059, 0.027], [0, 0, 0], 10);
    }
    const arm = palm.join(root, paint, 'arm', [s * x, y, z]);
    arm.scale.set(size * s, size, size);
    arm.rotation.order = 'ZXY';
    return { arm, turn };
  });
  return (p, t) =>
    arms.forEach(({ arm, turn }, i) => {
      const s = sides[i];
      const sleepy = kind === 'grumble';
      const drummer = kind === 'boom';
      const high = i === 1 && !drummer && !sleepy;
      const base = sleepy ? -1.269 : drummer ? -1.017 : high ? 0.393 : -1.133;
      const sway = Math.sin(t * 2.573 + i * 2.15);
      const accent = Math.sin(t * (drummer ? 13.9 : 8.78) + i * Math.PI);
      const beat = p.sing * (1 + 0.18 * accent);
      const rise = p.happy ? (high ? 0.594 : 1.348) : beat * (sleepy ? 0.648 : drummer ? 1.399 : high ? 0.305 : 1.202);
      const wave = high && !p.reduced ? Math.sin(t * 8.73) * Math.max(0, Math.cos(1.59 * t)) ** 2 : 0;
      let angle = p.sleeping ? -1.584 : base + 0.095 * sway + rise + wave * 0.14;
      let wrist = 0;
      arm.rotation.y = -s * (p.sleeping ? 0.467 : sleepy ? 0.319 : 0.057 + 0.086 * sway);
      arm.rotation.x = p.sleeping ? 0 : 0.1 * sway + (drummer ? 0.318 : 0.113) * p.sing * accent;
      if (p.motion) {
        const m = p.motion;
        const beat = m.beat * s;
        const strike = m.attack * m.side * s;
        const phase = m.progress * 2 * Math.PI;
        const flutter = p.happy ? Math.sin(t * 19 + 2*i) : 0;
        switch (kind) {
          case 'bloop':
            angle += m.solo * (high ? .26 : .927) + .36*beat + .23*strike + .24*flutter;
            wrist = .54*m.solo*Math.sin(phase*3+s) + .31*flutter;
            break;
          case 'boom': {
            // Alternate a downward strike and an opposite backswing.
            const drum = m.solo*Math.sin(phase*4)*s + .83*strike + .45*beat + .51*flutter;
            angle += .63*m.solo - .987*drum;
            arm.rotation.x += .585*drum;
            wrist = -.355*drum;
            break;
          }
          case 'grumble':
            angle += 1.514*m.solo + .54*beat + .357*m.attack + .14*flutter;
            wrist = -.379*m.solo + .34*beat;
            break;
          case 'puff':
            angle += m.solo*((high ? -.187 : .666) + .65*Math.sin(phase+s)) + .416*beat + .285*strike;
            wrist = .477*m.solo*Math.cos(phase+s) + .337*flutter;
            break;
          case 'mimic':
            angle += m.solo*(.416-.59*Math.sin(phase*2)*s) + .457*beat + .446*m.answer;
            wrist = .579*m.answer + .29*flutter + .273*strike;
            break;
        }
      }
      angle = Math.max(-1.75, Math.min(1.33, angle));
      arm.rotation.z = s * angle;
      center.set(0.243, 0.087, 0.16).multiply(arm.scale).applyQuaternion(arm.quaternion).add(arm.position);
      palms.setComponent(i * 2, center.x).setComponent(i * 2 + 1, center.y);
      const relaxed = !high && !drummer && !sleepy && !p.happy ? 0.504 * (1 - p.sing) : 0;
      turn(p.sleeping ? -0.652 : -angle * 0.43 + 0.096 * sway + wave * 0.372 - beat * 0.106 - relaxed + wrist);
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
    } else {
      const toepad: Dye = kind === 'mimic' ? ['ffbee3', 'd22a8b', 0.29] : ['ffc546', 'dc4006', 0.117];
      for (const i of [-1, 0, 1]) {
        toe.oval(toepad, [i * 0.091, 0.027, 0.191 - 0.021 * Math.abs(i)], [0.061, 0.067, 0.058], [0, 0, -i * 0.12], 10);
      }
    }
    return toe.join(root, material, 'foot', [s * (big ? 0.342 : 0.248), -0.736, 0.233]);
  });
  return (p, t) =>
    pads.forEach((foot, i) => {
      const stomp = Math.max(0, Math.sin(t * (big ? 7.2 : 13.9)) * sides[i]) * p.sing;
      const m = p.motion;
      const steps = m ? .84 * Math.max(0, sides[i] * m.beat) + m.solo * Math.max(0, sides[i] * Math.cos((kind === 'boom' ? 8 : 2)*Math.PI*m.progress)) : 0;
      const kick = p.happy && !p.reduced ? 0.5 + 0.5 * Math.sin(t * 9.2 + i * Math.PI) : Math.max(stomp, Math.min(1, steps));
      foot.position.y = -0.743 + (big ? 0.046 : 0.08) * kick;
      foot.position.z = (big ? 0.311 : 0.246) + 0.075 * kick;
      foot.rotation.x = -0.332 * kick;
      foot.rotation.z = -sides[i] * 0.215 * kick;
    });
}
