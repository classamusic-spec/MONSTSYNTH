import { ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import type { MonsterKind } from '../../../model/types';
import type { Motion } from './animation';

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
  world?: 'valley' | 'reef' | 'canyon';
  motion?: Motion;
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
  #ifdef WRIST
    uniform vec2 swivel;
  #elif defined(FACE)
    uniform int kind;
    uniform float pulse, motion;
  #endif
  void main() {
    P = position;
    vec3 n = normal;
    #ifdef WRIST
      // Bend the fingers and palm as a group, tapering the rotation through
      // the wrist into the forearm to avoid a seam or an extra draw.
      vec2 q = position.xy-vec2(.231,.039);
      float weight = smoothstep(-.094,.037,(q.x+q.y)*.707);
      mat2 turn = mat2(swivel.x,swivel.y,-swivel.y,swivel.x);
      P.xy += weight*(turn*q-q);
      n.xy = mix(n.xy,turn*n.xy,weight);
    #elif defined(FACE)
      if (kind == 0) {
        // Bloop's skirt ripples from the bottom independently of the gaze.
        float w = smoothstep(.49,.892,-P.y);
        float wave = .043*sin(pulse*3.4 + P.x*9. + P.z*4.);
        P.y += w*(wave + .053*motion);
        P.xz *= 1.+w*(.062*motion-wave);
      } else if (kind == 3) {
        float r = smoothstep(.41,.872,length(P.xy));
        P.xy *= 1.+r*(.017*sin(3.1*pulse+P.x*5.)+.063*motion);
      }
    #endif
    N = normalMatrix * n;
    bright = lightDye;
    shadow = darkDye;
    gloss = polish;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(P,1.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 bright, shadow, N, P;
  varying float gloss;
  uniform vec4 eye, smile, palms;
  uniform vec3 iris, sky, bounce;
  uniform vec2 blush, look;
  uniform float note, lid, laugh, sleep, vowel;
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
    c += bounce * .31 * max(0., -n.y) * facing;
    float rim = max(0.,dot(n, vec3(.85,.52,-.09)));
    float rim2 = max(0.,dot(n, vec3(-.96,-.19,-.08)));
    c += sky*pow(rim,4.) + bounce*pow(rim2,6.);
    c += mix(sky,bounce,.6)*.75*edge*edge*edge;
    c += (.096 + bounce*.34) * pow(max(0., dot(n,vec3(.15,-.93,.33))), 9.);
    vec3 highlight = normalize(vec3(-.46,.62,.64));
    float glint = max(0.,dot(n,highlight));
    float box = max(0.,dot(n,normalize(vec3(.64,.18,.77))));
    c += gloss*(vec3(.56,.62,.73)*pow(glint,58.) + vec3(.32,.38,.59)*pow(box,72.));
    c += mix(vec3(.091,.079,.049),vec3(.038,.11,.16),gloss)*pow(glint,12.);
    c += gloss * .52 * (smoothstep(.992,.997,glint)+.6*smoothstep(.991,.996,box));
    return c;
  }
  #ifdef SCLERA
    // Dark limbus, refracted iris fibres, deep pupil, then speculars on the
    // moving cornea. Filter the filaments at a distance to avoid shimmer.
    vec3 lens(vec2 p, float r, vec3 ink) {
      float angle = atan(p.y,p.x+.00001);
      float lit = clamp(.46-.76*p.y+.14*p.x,.0,1.);
      float width = fwidth(r);
      float frequency = sin(29.*angle + 1.72*sin(13.*angle) + 2.*r);
      float fine = sin(73.*angle + 2.27*frequency);
      float fibre = (.049*frequency + .035*fine)*(1.-smoothstep(.034,.16,width));
      float pupil = .634+.041*note;
      float corona = smoothstep(pupil-.02,pupil+.073,r+.15*fibre);
      float edge = 1.-smoothstep(.838,.983,r);
      vec3 pigment = mix(iris, min(vec3(1.),iris*1.3 + vec3(.105,.166,.038)),lit);
      vec3 body = mix(ink, pigment, (.093+.661*lit+fibre)*edge*corona);
      body += iris*.19*lit*corona*(1.-smoothstep(.0,.09,abs(r-pupil-.056)));
      body += vec3(.106,.128,.168)*lit*edge*smoothstep(.775,.85,r);
      body += vec3(.061,.044,.117)*smoothstep(-.08,.29,p.y);
      return body;
    }
    vec3 glass(vec3 skin) {
      vec2 uv = P.xy;
      float doze = kind == GRUMBLE ? .823*(1.-note) : 0.;
      vec2 dir = look * .212/max(length(look),1.);
      dir.y -= .014 + doze*.104;
      vec2 p = uv - dir;
      float edge = smoothstep(.43,1.,length(uv));
      vec3 white = mix(vec3(1.,1.,.989),vec3(.735,.672,.789),edge*(.631-.13*uv.y));
      white += bounce * .085 * smoothstep(.884,1.,length(uv));
      vec3 ink = vec3(.05,.023,.092);
      float irisSize = kind == BLOOP ? .765 : .795;
      float r = length(p) / irisSize;
      vec3 c = mix(white, lens(p,r,ink), fill(r-1.));
      // Reflections travel a little more slowly than the pupil underneath.
      vec2 glassUV = p + dir*.194;
      vec2 softbox = (glassUV-vec2(.015,.333))/vec2(.557,.275);
      c += (vec3(.068,.054,.109)+sky*.168)*(1.-smoothstep(.69,1.04,length(softbox)))*fill(r-.986);
      c += bounce*.585*(1.-smoothstep(.012,.083,abs(r-.875)))*smoothstep(.037,.52,-p.y)*smoothstep(-.35,.12,p.x);
      vec2 gleam = glassUV-vec2(-.241,.237-doze*.207);
      float catchlight = kind == SPARK ? fill(length(gleam)-.206-.061*cos(4.*atan(gleam.y,gleam.x+.0001))) : circle(gleam,.203);
      c += .176*(1.-smoothstep(.0,.32,length(gleam)));
      c = mix(c,vec3(1.),catchlight);
      c = mix(c,vec3(.97,.98,1.),circle(glassUV-vec2(.206,.128-doze*.166),.086));
      c += vec3(.73,.81,.87)*circle(glassUV-vec2(.242,-.342),.061);
      c += vec3(.55,.66,.79)*circle(glassUV-vec2(.359,-.263),.026);
      // The upper lid rolls down. A sleepy monster opens its eyes on the beat.
      float shut = max(laugh,sleep);
      float blink = max(lid,shut);
      float arc = uv.x*uv.x;
      float seam = mix(-.21+.5*arc,.24-.58*arc,laugh);
      float top = mix(1.184-doze-.21*arc,seam,blink);
      float bottom = mix(-1.1+.1*arc,seam,blink);
      float cover = max(uv.y-top,bottom-uv.y);
      c *= 1.-.24*smoothstep(-.24,.0,cover);
      c = mix(c,skin,max(fill(-cover),smoothstep(.99,1.,blink)));
      float line = length(vec2(max(0.,abs(uv.x)-mix(.99,.675,blink)),uv.y-top))
                 -mix(.059,.086,blink)*(1.-.61*arc);
      c += .078*(1.-smoothstep(.01,.073,abs(uv.y-top-.121)))*(1.-blink);
      c = mix(c, ink, fill(line));
      return c;
    }
  #endif

  #ifdef FACE
    vec3 mouth(vec3 skin) {
      float open = max(note,laugh);
      float w = smile.y * (1. - .12*note + .08*laugh) * (1.-.51*vowel);
      float h = (smile.z + smile.w*max(open,.876*vowel))*(1.-sleep);
      float x = abs(P.x)/w;
      float y = smile.x - P.y;
      float bend = min(.054,w*.186)*(1.-x*x);
      // A small crooked grin and dimples lift the corner above a full jaw.
      if (kind == MIMIC || kind == BLOOP) bend += .019*P.x/w;
      bend -= .027*note*max(0.,1.-x*x);
      float curve = sqrt(max(.0,1.-x*x));
      float top = mix(bend,.026+.48*h*(1.-curve),vowel);
      float bottom = top + h*curve;
      if (sleep > .5) {
        return mix(skin,vec3(.135,.066,.151),fill(length(vec2(max(0.,abs(P.x)-w),y-bend-.038))-.011));
      }
      float edge = max(max(top-y,y-bottom),abs(P.x)-w);
      edge += .006*smoothstep(.84,1.,x);
      vec3 lip = skin*mix(.65,1.,smoothstep(-.005,.029,edge));
      lip += vec3(.16,.11,.09)*(1.-smoothstep(.003,.035,abs(y-bottom-.023)))*fill(x-.9);
      // Mouth interior with inset tongue and soft contact shadows under teeth.
      vec3 c = mix(vec3(.083,.009,.084),vec3(.614,.04,.178),smoothstep(.019,h+.03,y));
      float ty = smile.x-P.y-min(.054,w*.186)-h;
      vec2 tongue = vec2((P.x-.018)/w,ty);
      float d = length(tongue / vec2(.691,.46*h+.009));
      d += .062*(1.-smoothstep(.0,.141,abs(tongue.x)));
      vec3 pink = mix(vec3(.88,.16,.31),vec3(1.,.59,.64),smoothstep(.35,1.,d));
      pink += .186 * oval(tongue-vec2(-.227,-.313*h),vec2(.142,.045*h));
      pink *= 1.-.281*smoothstep(.482,.69,abs(tongue.x));
      c = mix(c,pink,fill(d-1.));
      float tooth = 1.;
      if (kind == BLOOP || kind == BOOM || kind == MIMIC) {
        float fang = kind == BOOM ? .104 : .062;
        float cx = kind == BLOOP ? .58 : .61;
        float t = y-top;
        tooth = roundBox(vec2((x-cx)*w, t),vec2(w*.169-.27*t,fang),.021);
      } else if (kind == GRUMBLE) {
        tooth = roundBox(vec2((abs(x-.375)-.19)*w,y-top),vec2(.048,.076),.022);
      }
      vec3 enamel = mix(vec3(.73,.66,.8),vec3(1.,1.,.97),smoothstep(-.009,.027,y-top));
      float visible = 1.-smoothstep(.31,.76,vowel);
      c *= 1.-.23*visible*(1.-smoothstep(.0,.022,tooth));
      c = mix(c,enamel,fill(tooth)*visible);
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
    // Markings are measured in the model's surface coordinates, so they
    // follow the volume as it turns. No texture atlas or transparent layers.
    float bubble(vec2 p,float radius) {
      vec2 b = p/radius;
      float r = length(b);
      float skirt = smoothstep(.42,.97,r);
      return fill(r-1.)*(.089+.455*skirt*max(-b.y,.25)+.692*circle(b-vec2(-.23,.41),.191));
    }
    float star(vec2 p, float size) {
      vec2 q = abs(p)/size;
      return fill(q.x+q.y+4.7*q.x*q.y-1.);
    }
    vec3 markings(vec3 c, vec2 p) {
      float beat = max(laugh,note);
      if (kind == BLOOP) {
        vec2 q = p-vec2(.502,-.382);
        float foam = bubble(q,.069)+bubble(q-vec2(-.113,-.104),.032)
                   + bubble(q-vec2(.04,.138),.026)+bubble(q-vec2(-.056,-.207),.051)
                   + bubble(p-vec2(.375,.232),.029);
        c += vec3(.66,1.,1.)*foam;
        float hem = p.y+.679-.044*cos(p.x*15.);
        c += vec3(.045,.25,.183)*(1.-smoothstep(.0,.112,abs(hem)))*(.56+beat*.44);
      } else if (kind == BOOM) {
        // A butter-coloured muzzle, bands of copper fur and whisker dots.
        float bib = length((p-vec2(.104,-.308))/vec2(.373,.267));
        float nap = fuzz(p);
        c = mix(c, vec3(1.,.869,.456),.53*(1.-smoothstep(.798,1.099,bib+nap*.17)));
        float stripe = abs(.035+p.y-(p.x-.51)*.57);
        c = mix(c, shadow,.364*fill(stripe-.374*(p.x-.419)+nap*.038));
        c += .123*nap;
        float d = length((p-vec2(.0,-.14))/vec2(.52,.591));
        c *= 1.-.216*smoothstep(.818,1.127,d);
        c *= 1.-.219*(circle(p-vec2(.435,-.242),.019)+circle(p-vec2(.473,-.198),.014));
      } else if (kind == GRUMBLE) {
        vec2 q = p-vec2(.584,-.376);
        float patches = oval(q,vec2(.072,.061))+circle(q-vec2(-.095,-.094),.037)
                   + circle(q-vec2(.067,.103),.033)+circle(q-vec2(.013,-.129),.021)
                   + circle(p-vec2(.495,.203),.048)+circle(p-vec2(.408,.284),.032);
        c = mix(c,c*vec3(.372,.832,.871),patches);
        c += .284*oval(q-vec2(-.019,.028),vec2(.027,.011));
        float bib = length((p-vec2(0.,-.577))/vec2(.388,.305));
        c = mix(c,vec3(1.,.97,.523),.364*(1.-smoothstep(.7,1.04,bib)));
        // Shallow, staggered scales around the crest and cheeks.
        vec2 tile = p * vec2(12.,17.);
        vec2 scale = fract(tile+vec2(.5*mod(floor(tile.y),2.),.0))-.5;
        float d = length(scale);
        float mask = smoothstep(.39,.583,length(p*vec2(1.,1.39)))*smoothstep(-.63,-.27,p.y);
        float light = clamp(-scale.x+scale.y,-.46,.46);
        c += .103*light*fill(d-.437)*mask*(1.-smoothstep(.31,.71,fwidth(tile.x)));
      } else if (kind == MIMIC) {
        // Heart-shaped spots echo the curl in each ear.
        vec2 q = (p-vec2(.421,-.386))/.081;
        q.y -= .722*abs(q.x);
        float heart = fill(length(q*vec2(.915,1.26))-1.);
        c = mix(c,vec3(1.,.885,.927),.684*(heart+circle(p-vec2(.344,-.49),.031)));
        float muzzle = length((p-vec2(.041,-.368))/vec2(.268,.226));
        c += vec3(.132,.159,.104)*(1.-smoothstep(.71,1.16,muzzle));
      } else if (kind == SPARK) {
        float gleam = star(P.xy-vec2(.0,.393),.092)+star(P.xy-vec2(.306,-.338),.09)
                    + star(P.xy-vec2(-.509,.019),.073)+star(P.xy-vec2(-.283,-.376),.049);
        c += vec3(.339,.31,.718)*gleam*(.875+.224*beat);
        float d = length(p);
        float ray = atan(p.x,p.y+.038)*9.;
        c += vec3(.145,.148,.086)*smoothstep(.357,.709,d)*max(.0,cos(ray))*(.68+beat*.69);
      } else if (kind == PUFF) {
        vec2 q = p-vec2(.284,-.313);
        c += vec3(.274,.34,.38)*(star(q,.072)+circle(q-vec2(.086,.047),.022));
        float fluff = fuzz(vec2(P.x+P.y,-P.y+.17*P.x)*1.55) + fuzz(p.yx*1.21);
        c += vec3(.073,.064,.096)*fluff;
        c += vec3(.011,.133,.142)*smoothstep(.0,.67,-p.y);
      }
      return c;
    }
    vec3 face(vec3 skin) {
      vec2 p = vec2(abs(P.x), P.y);
      vec2 cheek = p-blush;
      float warmth = max(laugh*.848, kind == SPARK || kind == PUFF || kind == MIMIC ? .796 : .34);
      float rouge = length(cheek/vec2(.114,.072));
      vec3 c = mix(markings(skin,p),vec3(1.,.38,.55),warmth*(1.-smoothstep(.36,1.4,rouge)));
      if (kind == BLOOP) {
        c += vec3(.44,.4,.31)*oval((P.xy-vec2(-.31,.315))*mat2(.694,.72,-.72,.694),vec2(.075,.025));
      }
      c += vec3(.44,.32,.25)*circle(cheek-vec2(.029,.013),.013);
      c += vec3(.44,.32,.25)*circle(cheek-vec2(-.012,.018),.009);
      // Project a soft contact shadow just behind the animated wrist.
      if (kind != SPARK) {
        vec2 palm = P.x < 0. ? palms.xy : palms.zw;
        float d = length(P.xy-palm+vec2(.0,.053));
        c *= mix(vec3(.711,.583,.781),vec3(1.),smoothstep(.042,.228,d));
      }
      // Ambient contact between a protruding eye and the head.
      float socket = length((p-eye.xy+vec2(0.,.019))/eye.w);
      c *= mix(vec3(.527,.334,.511),vec3(1.),smoothstep(.89,1.25,socket));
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

// Sky rim and reflected floor light from each stage. The key stays neutral
// to keep the instrument colours legible in every world.
const lighting = {
  valley: [new Vector3(0.46, 0.669, 0.767), new Vector3(0.344, 0.271, 0.55)],
  reef: [new Vector3(0.143, 0.828, 0.899), new Vector3(0.052, 0.54, 0.766)],
  canyon: [new Vector3(0.935, 0.525, 0.212), new Vector3(0.685, 0.233, 0.58)],
};

export function makeStudio(kind: MonsterKind, design: Design) {
  const uniforms = {
    kind: { value: ['bloop', 'boom', 'grumble', 'spark', 'puff', 'mimic'].indexOf(kind) },
    sky: { value: new Vector3() },
    bounce: { value: new Vector3() },
    eye: { value: new Vector4(...design.eye) },
    smile: { value: new Vector4(...design.smile) },
    iris: { value: new Vector3(...rgb(design.iris)) },
    blush: { value: new Vector2(...design.blush) },
    look: { value: new Vector2() },
    palms: { value: new Vector4() },
    note: { value: 0 },
    lid: { value: 0 },
    pulse: { value: 0 },
    motion: { value: 0 },
    vowel: { value: 0 },
    sleep: { value: 0 },
    laugh: { value: 0 },
  };
  const material = (defines: Record<string, number>) => new ShaderMaterial({ uniforms, defines, vertexShader, fragmentShader });
  return {
    face: material({ FACE: 1 }),
    eye: material({ SCLERA: 1 }),
    trim: material({}),
    palms: uniforms.palms.value,
    wrist() {
      const swivel = new Vector2(1, 0);
      const paint = new ShaderMaterial({
        uniforms: { ...uniforms, swivel: { value: swivel } },
        defines: { WRIST: 1 },
        vertexShader,
        fragmentShader,
      });
      return { paint, turn: (a: number) => swivel.set(Math.cos(a), Math.sin(a)) };
    },
    express(p: Pose) {
      const [sky, bounce] = lighting[p.world ?? 'valley'];
      uniforms.sky.value = sky;
      uniforms.bounce.value = bounce;
      uniforms.look.value.set(p.x, p.y);
      uniforms.pulse.value = p.reduced || p.sleeping ? 0 : p.time;
      uniforms.motion.value = p.reduced ? 0 : p.sing;
      uniforms.vowel.value = p.happy ? 0 : p.motion?.round ?? 0;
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
