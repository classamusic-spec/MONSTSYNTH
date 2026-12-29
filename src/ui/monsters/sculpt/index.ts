import { Group, Mesh } from 'three';
import type { Accessory } from '../../../model/monsters';
import type { MonsterKind } from '../../../model/types';
import { Part, sides, sphere, tint, type Dye } from './clay';
import { comb } from './fluff';
import { dress } from './wardrobe';
import { details, hands, feet } from './silhouettes';
import { makeStudio, type Design, type Pose } from './studio';

interface Pattern extends Design {
  // Width, height, depth, centre, roundness and taper.
  body: [number, number, number, number, number, number];
}

const patterns: Record<MonsterKind, Pattern> = {
  bloop: {
    skin: '39efff',
    shade: '025cdb',
    iris: '18cfff',
    gloss: 0.8,
    eye: [0, 0.025, 0.513, 0.335],
    smile: [-0.323, 0.245, 0.157, 0.115],
    blush: [0.38, -0.273],
    body: [0.644, 0.695, 0.544, -0.14, 0.86, 0.11],
  },
  boom: {
    skin: 'ffac2e',
    shade: 'd72002',
    iris: 'ff8b18',
    gloss: 0.125,
    eye: [0.219, 0.044, 0.541, 0.201],
    smile: [-0.18, 0.365, 0.212, 0.119],
    blush: [0.458, -0.179],
    body: [0.69, 0.638, 0.58, -0.113, 0.927, 0.025],
  },
  grumble: {
    skin: 'b1ff49',
    shade: '029844',
    iris: '30d99f',
    gloss: 0.27,
    eye: [0.25, 0.034, 0.553, 0.211],
    smile: [-0.223, 0.361, 0.157, 0.119],
    blush: [0.512, -0.189],
    body: [0.77, 0.674, 0.602, -0.147, 0.775, 0.166],
  },
  spark: {
    skin: 'fff534',
    shade: 'ff7600',
    iris: 'ffad27',
    gloss: 0.58,
    eye: [0.19, 0.058, 0.5, 0.176],
    smile: [-0.142, 0.178, 0.141, 0.099],
    blush: [0.351, -0.142],
    body: [0.635, 0.635, 0.515, -0.038, 1, 0],
  },
  puff: {
    skin: 'e6d8ff',
    shade: '853ccf',
    iris: 'b866ec',
    gloss: 0.065,
    eye: [0.186, 0.014, 0.534, 0.169],
    smile: [-0.153, 0.147, 0.102, 0.089],
    blush: [0.337, -0.153],
    body: [0.625, 0.547, 0.54, -0.034, 0.89, 0],
  },
  mimic: {
    skin: 'ff97c8',
    shade: 'c30668',
    iris: 'fc58a9',
    gloss: 0.34,
    eye: [0.204, -0.005, 0.51, 0.188],
    smile: [-0.218, 0.203, 0.164, 0.153],
    blush: [0.403, -0.206],
    body: [0.612, 0.631, 0.532, -0.149, 0.915, 0.065],
  },
};

const curved = (v: number, power: number) => Math.sign(v) * Math.pow(Math.abs(v), power);

// Blend the cloud banks into one continuous surface. March rays inwards
// from an enclosing sphere once at construction, never during animations.
const billows = [
  [0.345, 0.245, 0.081, 0.286],
  [0.583, 0.066, 0.065, 0.275],
  [0.681, -0.211, 0.075, 0.244],
  [0.394, -0.388, 0.102, 0.266],
  [0.089, -0.433, 0.002, 0.224],
];

function cloud() {
  const softness = 0.068;
  return sphere(84, 48, (p) => {
    let r = 1.07;
    for (let i = 0; i < 14; i++) {
      const x = Math.abs(p.x * r);
      const y = p.y * r;
      const z = p.z * r;
      let d = Math.sqrt(x * x * 1.191 + (y + 0.034) ** 2 + z * z) - 0.539;
      for (const [cx, cy, cz, radius] of billows) {
        const next = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - radius;
        const blend = Math.max(softness - Math.abs(d - next), 0);
        d = Math.min(next, d) - (blend * blend) / (4 * softness);
      }
      r -= d;
      if (Math.abs(d) < 0.00017) break;
    }
    p.multiplyScalar(r);
  });
}

function torso(kind: MonsterKind, pattern: Pattern) {
  if (kind === 'puff') return cloud();
  const [width, height, depth, centre, power, taper] = pattern.body;
  const star = kind === 'spark';
  // Only the lobed skirt and the nine rays need additional longitude slices.
  const cuts = star ? 144 : kind === 'bloop' ? 80 : 48;
  return sphere(cuts, kind === 'bloop' ? 39 : 30, (p) => {
    if (star) {
      // Nine rounded tips grown from one inflated volume.
      const a = Math.atan2(p.x, -p.z);
      const r = Math.hypot(p.x, p.z);
      const wave = Math.cos(a * 9);
      const ray = 1 + r ** 5 * (0.169 + 0.231 * wave - 0.009 * wave * wave);
      p.set(p.x * width * ray, -p.z * height * ray + centre, p.y * depth);
    } else {
      const a = Math.atan2(p.x, p.z);
      const y = curved(p.y, power);
      const r = Math.pow(Math.hypot(p.x, p.z), power) * (1 - y * taper);
      // Spread the jelly skirt out, with a scalloped hem all the way around.
      const hem = kind === 'bloop' ? Math.exp(-(((p.y + 0.88) / 0.347) ** 2)) : 0;
      const flute = Math.cos(a * 10);
      const rim = r * (1 + hem * (0.382 + 0.071 * flute));
      p.set(
        width * rim * Math.sin(a),
        centre + height * y - hem * r * (0.038 + 0.087 * flute) + hem * Math.max(0, -p.y - 0.947) * 1.3,
        depth * rim * Math.cos(a),
      );
    }
  });
}

/**
 * The caller owns this rig and its GPU resources. Meshes within a single rig
 * share the studio lights and the two eyes share geometry. Different monster
 * instances can be retired independently. Joint updates never rebuild meshes.
 */
export function sculpt(kind: MonsterKind, accessory: Accessory = 'none') {
  const root = new Group();
  root.name = kind;
  const d = patterns[kind];
  const coat: Dye = [d.skin, d.shade, d.gloss];
  const studio = makeStudio(kind, d);
  const head = new Mesh(tint(torso(kind, d), coat), studio.face);
  head.name = 'head';
  root.add(head);
  const [x, y, z, r] = d.eye;
  const eye = tint(x ? sphere(26, 16) : sphere(36, 22), coat);
  const eyes: Mesh[] = [];
  for (const s of x ? sides : [0]) {
    const globe = new Mesh(eye, studio.eye);
    globe.position.set(x * s, y, z);
    globe.scale.set(r, r, r * 0.658);
    globe.name = 'eye';
    root.add(globe);
    eyes.push(globe);
  }

  const extras = new Part();
  const rig = {
    kind,
    root,
    coat,
    material: studio.trim,
    wrist: studio.wrist,
    palms: studio.palms,
    d,
    extras,
    accessory,
  };
  const animate = [details(rig), hands(rig), feet(rig), dress(rig, accessory)];
  if (!extras.empty) {
    const markings = extras.join(root, studio.trim, 'markings');
    if (kind === 'boom') comb(markings);
  }
  const pose = (p: Pose) => {
    studio.express(p);
    if (accessory === 'shades') {
      for (const globe of eyes) globe.visible = p.happy || p.sleeping;
    }
    const time = p.reduced || p.sleeping ? 0 : p.time;
    // Preserve the mouth and eyelid cues without bouncing the costume or limbs.
    const movement = p.reduced && p.sing ? { ...p, sing: 0 } : p;
    for (const joint of animate) joint?.(movement, time);
  };
  return { root, pose };
}
