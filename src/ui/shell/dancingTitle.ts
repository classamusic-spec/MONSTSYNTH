import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  ShaderMaterial,
  Shape,
  type Scene,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glyphs, titleLetters, type Letter } from './lettering';

// Only the commands used by our drawing. Keep the same outlines in the
// fallback and the live title without shipping an SVG document loader.
function trace<T extends Path>(path: T, data: string, w: number, h: number) {
  const words = data.split(' ');
  let i = 0;
  const x = () => Number(words[i++]) - w / 2;
  const y = () => h / 2 - Number(words[i++]);
  while (i < words.length) {
    switch (words[i++]) {
      case 'M':
        path.moveTo(x(), y());
        break;
      case 'L':
        path.lineTo(x(), y());
        break;
      case 'Q':
        path.quadraticCurveTo(x(), y(), x(), y());
        break;
      case 'C':
        path.bezierCurveTo(x(), y(), x(), y(), x(), y());
        break;
      case 'Z':
        path.closePath();
        break;
    }
  }
  return path;
}

function solid(char: Letter) {
  const [width, outer, counter] = glyphs[char];
  const height = char === 'note' ? 78 : 100;
  const face = trace(new Shape(), outer, width, height);
  if (counter) face.holes.push(trace(new Path(), counter, width, height));
  // Two shells, one draw. The purple rim is wider and falls below the face.
  const parts = [0, 1].map((rim) => {
    const bevel = char === 'note' ? 2 : 4.3;
    const g = new ExtrudeGeometry(face, {
      depth: rim ? 5 : 11,
      curveSegments: 10,
      bevelSegments: rim ? 2 : 5,
      bevelThickness: rim ? 4 : 7,
      bevelSize: bevel + rim * 5.8,
    });
    g.translate(0, rim ? -8 : 0, rim ? -17 : 0);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    const rounded = mergeVertices(g, 0.001);
    rounded.computeVertexNormals();
    const result = rounded.toNonIndexed();
    g.dispose();
    rounded.dispose();
    return result;
  });
  const count = parts[0].attributes.position.count + parts[1].attributes.position.count;
  const g = new BufferGeometry();
  for (const name of ['position', 'normal']) {
    const a = new Float32Array(count * 3);
    a.set(parts[0].attributes[name].array);
    a.set(parts[1].attributes[name].array, parts[0].attributes[name].array.length);
    g.setAttribute(name, new BufferAttribute(a, 3));
  }
  g.setAttribute('rim', new BufferAttribute(new Float32Array(count).fill(1, parts[0].attributes.position.count), 1));
  parts.forEach((part) => part.dispose());
  return g;
}

// Tapered ivory horns and little teeth belong to the end letters. The
// changing centreline and oval cross sections catch the light as they roll.
function horn(fang: boolean) {
  const positions = [],
    stripes = [],
    indices = [];
  const rings = 20,
    sides = 16;
  for (let i = 0; i <= rings; ++i) {
    const t = i / rings;
    const radius = (fang ? 14 : 22) * (1 - Math.pow(t, 1.45)) + 0.35;
    const bend = fang ? 4 * t * t : -19 * Math.sin(t * Math.PI) + 10 * t * t;
    for (let j = 0; j < sides; ++j) {
      const a = (j / sides) * 2 * Math.PI;
      positions.push(bend + radius * Math.cos(a), t * (fang ? -37 : 64), 0.85 * radius * Math.sin(a));
      stripes.push(t);
      if (i === rings) continue;
      const k = i * sides + j,
        n = i * sides + ((j + 1) % sides);
      if (fang) indices.push(k, n, k + sides, n, n + sides, k + sides);
      else indices.push(k, k + sides, n, n, k + sides, n + sides);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('rim', new BufferAttribute(new Float32Array(stripes), 1));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function candy(flavour: number, spots = 0) {
  return new ShaderMaterial({
    uniforms: { flavour: { value: flavour }, spots: { value: spots } },
    vertexShader: `
      attribute float rim;
      varying vec3 N, P;
      varying float edge;
      void main() {
        N = normalMatrix * normal;
        P = position;
        edge = rim;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 N, P;
      varying float edge;
      uniform float flavour, spots;
      float dotAt(vec2 pt, float r) { return 1.-smoothstep(r-.7,r+.7,length(pt)); }
      void main() {
        vec3 n = normalize(N);
        float light = max(0.,dot(n, normalize(vec3(-.60,.73,.59))));
        vec3 c;
        if (flavour > 2.5) {
          float band = flavour > 3.5 ? 0. : smoothstep(.03,.16,sin(17.*edge));
          c = mix(vec3(1.,.945,.78),vec3(.96,.717,.657),.66*band);
          c *= mix(vec3(.41,.18,.37),vec3(1.15),smoothstep(-.18,.93,light+.32*n.z));
          c += vec3(.67,.87,1.) * pow(1.-abs(n.z), 3.) * .5;
        } else if (edge > .5) {
          c = mix(vec3(.107,.019,.20),vec3(.278,.041,.375),light);
          c += vec3(.12,.023,.19)*max(0.,n.y);
        } else {
          float t = smoothstep(-52.,59.,P.y - .06*P.x);
          vec3 lo = flavour < .5 ? vec3(.006,.57,.095) : flavour<1.5 ? vec3(1.,.114,.017) : vec3(.01,.61,.92);
          vec3 hi = flavour < .5 ? vec3(.81,1.,.023) : flavour<1.5 ? vec3(1.,.958,.016) : vec3(.23,1.,.97);
          c = mix(lo,hi,t);
          c.g += .116*sin(3.14159*t);
          float front = smoothstep(4.,18.,P.z);
          vec3 dome = normalize(n + vec3(.003*P.x, .004*P.y, .085));
          float polish = max(0.,dot(dome, normalize(vec3(-.22,.49,.86))));
          c *= mix(vec3(.37,.075,.48),vec3(1.),.48*front+.4*n.z+.22*light);
          c += vec3(.27,.19,.17) * pow(light,6.);
          c += vec3(.86,.92,1.)*(.68*pow(polish,64.)+.11*pow(polish,14.));
          float shine = smoothstep(.28,.41,dome.y)*(1.-smoothstep(.47,.57,dome.y));
          c += vec3(.48,.54,.59)*shine*smoothstep(-.17,.35,-dome.x+.13)*front;
          c += vec3(.18,.13,.47)*smoothstep(.71,1.,n.x);
          c += vec3(.62,.34,.13) * max(0.,-n.y) * front*.46;
          vec2 f = P.xy - vec2(spots, -25.);
          float freckles = dotAt(f,4.2)+dotAt(f-vec2(6.,8.),2.8)+dotAt(f-vec2(8.,-3.),1.85);
          if (spots != 0.) c *= 1. - .34*freckles*front;
        }
        gl_FragColor = vec4(c,1.);
      }`,
  });
}

export function dancingTitle(host: HTMLElement, scene: Scene) {
  const box = host.querySelector<HTMLElement>('.logo-word')!;
  const title = new Group();
  const shapes = new Map<Letter, BufferGeometry>();
  const ivory = [horn(false), horn(true)];
  const materials = [candy(0), candy(1), candy(2), candy(3), candy(4)];
  const dots = [-39, 27, 0, 0, 0, 19, 0, 19, 0, 24, 0, 25, 0, 0];
  const letters = titleLetters.map(([char], i) => {
    const row = i < 7 ? 0 : i < 12 ? 1 : 2;
    if (!shapes.has(char)) shapes.set(char, solid(char));
    const material = dots[i] ? candy(row, dots[i]) : materials[row];
    if (dots[i]) materials.push(material);
    const mesh = new Mesh(shapes.get(char)!, material);
    if (i === 0 || i === 6 || i === 7 || i === 11) {
      const tooth = row === 1;
      const side = i === 0 || i === 7 ? 1 : -1;
      const extra = new Mesh(ivory[row], materials[3 + row]);
      extra.scale.x = side;
      extra.position.set(tooth ? -side * 6 : -side * 21, tooth ? -38 : 35, -12);
      mesh.add(extra);
    }
    title.add(mesh);
    return mesh;
  });
  scene.add(title);
  let accent = -Infinity;
  const greet = () => {
    accent = performance.now();
  };
  const choices = host.parentElement?.querySelector('.world-choices');
  choices?.addEventListener('click', greet);

  return {
    pose(bounds: DOMRect, now: number, reduced: boolean) {
      const r = box.getBoundingClientRect();
      const scale = Math.min(r.width / 700, r.height / 350);
      title.position.set(r.left - bounds.left + r.width / 2, bounds.bottom - r.top - r.height / 2, 1300);
      title.scale.setScalar(scale);
      const phase = now * 0.001 * Math.PI * 1.88;
      const pickup = Math.max(0, 1 - (now - accent) / 940);
      letters.forEach((mesh, i) => {
        const [, x, y, roll, size] = titleLetters[i];
        const beat = phase + (i < 7 ? -i * 0.67 : (i - 7) * 0.85 + 1.2);
        const kick = reduced ? 0 : Math.pow(Math.max(0, Math.sin(beat)), 3);
        const sway = reduced ? 0 : Math.cos(beat);
        const jump = kick * (i < 12 ? 11 + pickup * 12 : 16);
        mesh.position.set(x - 350 + sway * 1.45, 175 - y + jump, (i % 2) * 4 + (i < 7 ? 0 : 9) + jump * 0.51);
        mesh.rotation.set(-0.117 + sway * 0.083, 0.152 * sway + (350 - x) * 0.00029, (-roll * Math.PI) / 180 + sway * 0.063);
        mesh.scale.set(size * (1 - 0.03 * kick), size * (1 + 0.056 * kick), size);
      });
    },
    dispose() {
      choices?.removeEventListener('click', greet);
      title.removeFromParent();
      for (const g of [...shapes.values(), ...ivory]) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
