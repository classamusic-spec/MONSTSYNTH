import { ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import type { MonsterKind } from '../../../model/types';

export interface Pose {
  /** Elapsed seconds. Sing and blink are independent envelopes in [0, 1]. */
  time: number;
  sing: number;
  blink: number;
  happy: boolean;
  sleeping: boolean;
  /** Gaze in [-1, 1] in model space (positive is right and up). */
  x: number;
  y: number;
  reduced: boolean;
}

export interface Design {
  skin: string;
  shade: string;
  iris: string;
  gloss: number;
  // Distance from centre, height, depth, radius.
  eye: [number, number, number, number];
  // Height of the lip, half width, idle opening, jaw travel.
  smile: [number, number, number, number];
  blush: [number, number];
}

// A shared studio light rig in view space. The key is high left, the cool
// bounce comes from below and two soft boxes catch the edges of a silhouette.
// Work in display colours for deliberate hue shifts through the penumbra.
const vertexShader = /* glsl */ `
  attribute vec3 lightDye;
  attribute vec3 darkDye;
  attribute float polish;
  varying vec3 bright, shadow, N, P;
  varying float gloss;
  void main() {
    N = normalMatrix * normal;
    P = position;
    bright = lightDye;
    shadow = darkDye;
    gloss = polish;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 bright, shadow, N, P;
  varying float gloss;
  uniform vec4 eye, smile;
  uniform vec3 iris;
  uniform vec2 blush, look;
  uniform float note, lid, laugh, sleep;
  uniform int kind;
  const int BLOOP=0, BOOM=1, GRUMBLE=2, SPARK=3, PUFF=4, MIMIC=5;

  // Distance fields keep face details legible even at thumbnail sizes.
  float fill(float d) {
    float aa = max(fwidth(d) * .6, .0006);
    return 1.0 - smoothstep(-aa,aa,d);
  }
  float circle(vec2 p, float r) { return fill(length(p)-r); }
  float oval(vec2 p, vec2 r) { return fill(length(p/r)-1.); }
  float roundBox(vec2 p, vec2 b, float r) {
    vec2 d = abs(p)-b+r;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
  }
  vec3 studioLight(vec3 n) {
    float key = dot(n,vec3(-.44,.74,.51));
    float softness = smoothstep(-.59,1.25,key);
    vec3 dye = mix(shadow,bright,softness);
    float facing = max(0., n.z);
    float edge = 1.-facing;
    vec3 c = dye * (.69 + .23*softness + .12*facing);
    c += vec3(.18,.1,.057)*max(0., n.y-n.x*.27)*facing * (1.-gloss);
    c += vec3(.09,.07,.16) * max(0., -n.y) * max(.0, n.z);
    float rim = max(0.,dot(n, vec3(.85,.52,-.09)));
    float rim2 = max(0.,dot(n, vec3(-.96,-.19,-.08)));
    c += vec3(.39,.66,.74)*pow(rim,4.) + vec3(.14,.3,.48)*pow(rim2,6.);
    c += vec3(.24,.31,.48)*edge*edge*edge;
    c += vec3(.24,.18,.23) * pow(max(0., dot(n,vec3(.15,-.93,.33))), 9.);
    vec3 highlight = normalize(vec3(-.46,.62,.64));
    float glint = max(0.,dot(n,highlight));
    float box = max(0.,dot(n,normalize(vec3(.64,.18,.77))));
    c += gloss*(vec3(.56,.62,.73)*pow(glint,58.) + vec3(.32,.38,.59)*pow(box,72.));
    c += mix(vec3(.091,.079,.049),vec3(.038,.11,.16),gloss)*pow(glint,12.);
    c += gloss * .52 * (smoothstep(.992,.997,glint)+.6*smoothstep(.991,.996,box));
    return c;
  }
  #ifdef SCLERA
    vec3 glass(vec3 skin) {
      vec2 uv = P.xy;
      vec2 dir = look * .26;
      dir.y -= .031;
      vec2 p = uv - dir;
      float r = length(p);
      float edge = smoothstep(.49,1.,length(uv));
      vec3 white = mix(vec3(1.,1.,.995),vec3(.72,.68,.77),edge*(.534-.173*uv.y));
      vec3 ink = vec3(.057,.032,.119);
      float irisSize = kind == BLOOP ? .736 : .76;
      float size = r / irisSize;
      float sparkle = max(0., -p.y*1.2 + .25);
      float fibers = .025*cos(33.*atan(p.y,p.x));
      vec3 ring = mix(ink,iris,smoothstep(.5,.92,size) * (.12+.88*sparkle + fibers));
      ring = mix(ring, ink, smoothstep(.85,1.,size));
      vec3 c = mix(white, ring, fill(size-1.));
      c += vec3(.097,.099,.14) * smoothstep(.0,.52,p.y)*fill(size-.97);
      c += vec3(.174,.187,.16)*(1.-smoothstep(.2,.8,abs(size-.73)*8.))*smoothstep(.0,.59,-p.y);
      c += vec3(.113,.079,.197)*(1.-smoothstep(.79,1.,length((p-vec2(.033,.312))/vec2(.404,.283))));
      vec2 gleam = p-vec2(-.234,.23);
      float catchlight = kind == SPARK ? fill(length(gleam)-.194-.059*cos(4.*atan(gleam.y,gleam.x))) : circle(gleam,.19);
      c = mix(c,vec3(1.),catchlight);
      c = mix(c,vec3(.97,.98,1.),circle(p-vec2(.223,.12),.078));
      c += vec3(.42,.51,.61)*circle(p-vec2(.218,-.355),.053);
      // The upper lid rolls down. A sleepy monster opens its eyes on the beat.
      float doze = kind == GRUMBLE ? .856*(1.-note) : 0.;
      float shut = max(laugh,sleep);
      float blink = max(lid,shut);
      float arc = uv.x*uv.x;
      float seam = mix(-.21+.5*arc,.24-.58*arc,laugh);
      float top = mix(1.15-doze-.17*arc,seam,blink);
      float bottom = mix(-1.1+.1*arc,seam,blink);
      float cover = max(uv.y-top,bottom-uv.y);
      c *= 1.-.24*smoothstep(-.24,.0,cover);
      c = mix(c,skin,max(fill(-cover),smoothstep(.99,1.,blink)));
      float line = abs(uv.y-top)-.071;
      c = mix(c, ink, fill(line)*fill(abs(uv.x)-mix(.99,.68,blink)));
      return c;
    }
  #endif

  #ifdef FACE
    vec3 mouth(vec3 skin) {
      float open = max(note,laugh);
      float w = smile.y * (1. - .12*note + .08*laugh);
      float h = (smile.z + smile.w*open)*(1.-sleep);
      float x = abs(P.x)/w;
      float y = smile.x - P.y;
      float bend = min(.054,w*.186)*(1.-x*x);
      float top = bend;
      float bottom = bend + h*sqrt(max(.0,1.-x*x));
      if (sleep > .5) {
        return mix(skin,vec3(.135,.066,.151),fill(length(vec2(max(0.,abs(P.x)-w),y-bend))-.011));
      }
      float edge = max(max(top-y,y-bottom),abs(P.x)-w);
      edge += .006*smoothstep(.84,1.,x);
      vec3 lip = skin*mix(.65,1.,smoothstep(-.005,.029,edge));
      lip += vec3(.16,.11,.09)*(1.-smoothstep(.003,.035,abs(y-bottom-.023)))*fill(x-.9);
      // Mouth interior with inset tongue and soft contact shadows under teeth.
      vec3 c = mix(vec3(.154,.023,.118),vec3(.41,.035,.19),smoothstep(.008,h+.059,y));
      float ty = smile.x-P.y-min(.054,w*.186)-h;
      vec2 tongue = vec2((P.x-.018)/w,ty);
      float d = length(tongue / vec2(.7,.44*h+.008));
      vec3 pink = mix(vec3(.88,.16,.31),vec3(1.,.59,.64),smoothstep(.35,1.,d));
      c = mix(c,pink,fill(d-1.));
      float tooth = 1.;
      if (kind == BLOOP || kind == BOOM || kind == MIMIC) {
        float fang = kind == BOOM ? .134 : .077;
        float cx = kind == BLOOP ? .58 : .61;
        tooth = roundBox(vec2((x-cx)*w, y-.018),vec2(w*.143-.32*(y-.03),fang-.022),.021);
      } else if (kind == GRUMBLE) {
        tooth = roundBox(vec2((abs(x-.375)-.19)*w,y-top),vec2(.048,.076),.022);
      }
      vec3 enamel = mix(vec3(.73,.66,.8),vec3(1.,1.,.97),smoothstep(-.009,.027,y-top));
      c = mix(c,enamel,fill(tooth));
      c = mix(c,vec3(.17,.035,.13),.75*smoothstep(-.013,.0,edge));
      return mix(lip,c,fill(edge-.008));
    }
    // Tiny staggered, tapered tufts complement the geometric locks on Boom.
    float fuzz(vec2 p) {
      vec2 grid = vec2(p.x-.17*abs(p.y),p.y)*vec2(44.,22.);
      float aa = max(fwidth(grid.x),fwidth(grid.y));
      float seed = fract(52.982*fract(dot(floor(grid),vec2(.06711,.005837))));
      vec2 q = fract(grid)-vec2(.52,.46);
      q.x += (seed-.5)*.27;
      float w = (q.y+.5)*.23;
      float tuft = smoothstep(.0,.15,.4-abs(q.y))*(1.-smoothstep(.0,.084+aa,abs(q.x)-w));
      return (seed-.5)*tuft*(1.-smoothstep(.48,1.25,aa));
    }
    vec3 face(vec3 skin) {
      vec2 p = vec2(abs(P.x), P.y);
      vec2 cheek = p-blush;
      float warmth = max(laugh, kind == SPARK || kind == PUFF || kind == MIMIC ? .88 : .36);
      float rouge = length(cheek/vec2(.114,.072));
      vec3 c = mix(skin,vec3(1.,.38,.55),warmth*(1.-smoothstep(.36,1.4,rouge)));
      if (kind == BLOOP) {
        c += vec3(.44,.4,.31)*oval((P.xy-vec2(-.31,.315))*mat2(.694,.72,-.72,.694),vec2(.075,.025));
      }
      c += vec3(.44,.32,.25)*circle(cheek-vec2(.029,.013),.013);
      c += vec3(.44,.32,.25)*circle(cheek-vec2(-.012,.018),.009);
      // Ambient contact between a protruding eye and the head.
      float socket = length((p-eye.xy+vec2(0.,.019))/eye.w);
      c *= mix(vec3(.505,.267,.487),vec3(1.),smoothstep(.89,1.25,socket));
      if (kind == BOOM || kind == GRUMBLE) {
        vec2 belly = P.xy-vec2(0.,-.45);
        float bib = length(belly/vec2(.475,.315));
        c = mix(c, vec3(1.,.95,.69), .279*(1.-smoothstep(.69,1.11,bib)));
      }
      if (kind == BLOOP || kind == GRUMBLE || kind == MIMIC) {
        vec2 spot = p - vec2(kind == GRUMBLE ? .62 : kind == MIMIC ? .475 : .53, -.407);
        float dots = circle(spot,.058) + circle(spot-vec2(-.083,-.085),.032)
                   + circle(spot-vec2(.03,.148),.033) + circle(spot-vec2(-.15,-.183),.037);
        c = mix(c,kind == GRUMBLE ? shadow*.76 : vec3(.89,1.,1.),.48*dots);
      }
      if (kind == BOOM) {
        c += .071*fuzz(p);
        float d = length((p-vec2(.0,-.14))/vec2(.52,.591));
        c *= 1.-.23*smoothstep(.782,1.127,d);
      }
      if (kind == BOOM || kind == GRUMBLE || kind == MIMIC) {
        vec2 sole = vec2(kind == GRUMBLE ? .356 : .274,-.776);
        c *= .65+.35*smoothstep(.41,1.17,length((p-sole)/vec2(.311,.243)));
      }
      if (kind == BOOM || kind == PUFF) {
        vec2 forehead = vec2(0.,.55);
        c *= .789+.211*smoothstep(.17,1.,length((p-forehead)/vec2(.517,.279)));
      }
      return mouth(c);
    }
  #endif
  void main() {
    vec3 skin = studioLight(normalize(N));
    #ifdef FACE
      if (P.z > .0) skin = face(skin);
    #endif
    #ifdef SCLERA
      skin = glass(skin);
    #endif
    gl_FragColor = vec4(skin,1.);
  }
`;

export function makeStudio(kind: MonsterKind, design: Design) {
  const uniforms = {
    kind: { value: ['bloop', 'boom', 'grumble', 'spark', 'puff', 'mimic'].indexOf(kind) },
    eye: { value: new Vector4(...design.eye) },
    smile: { value: new Vector4(...design.smile) },
    iris: { value: new Vector3(...rgb(design.iris)) },
    blush: { value: new Vector2(...design.blush) },
    look: { value: new Vector2() },
    note: { value: 0 },
    lid: { value: 0 },
    sleep: { value: 0 },
    laugh: { value: 0 },
  };
  const material = (defines: Record<string, number>) => new ShaderMaterial({ uniforms, defines, vertexShader, fragmentShader });
  return {
    face: material({ FACE: 1 }),
    eye: material({ SCLERA: 1 }),
    trim: material({}),
    express(p: Pose) {
      uniforms.look.value.set(p.x, p.y);
      uniforms.note.value = p.sing;
      uniforms.lid.value = p.blink;
      uniforms.sleep.value = Number(p.sleeping);
      uniforms.laugh.value = Number(p.happy && !p.sleeping);
    },
  };
}

export function rgb(hex: string) {
  const n = parseInt(hex, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
