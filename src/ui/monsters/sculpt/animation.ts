import type { Group } from 'three';
import type { MonsterKind } from '../../../model/types';
import type { NoteVisual } from '../../../studio/visualBus';
import type { Pose } from './studio';

/** The current musical gesture, shared by the face, joints and body. */
export interface Motion {
  attack: number;
  pitch: number;
  side: number;
  /** Signed, alternating left and right on successive beats. */
  beat: number;
  /** 0..1 time and eased weight of a single character's trick. */
  progress: number;
  solo: number;
  /** A friend's note, delayed for Mimic. */
  answer: number;
  /** Shape of the lips, from a grin to a rounded vowel. */
  round: number;
}

const tau = 2 * Math.PI;
const clamp = (a: number) => Math.min(1, Math.max(0, a));
const ease = (a: number) => a * a * (3 - 2 * a);
const arc = (a: number) => a <= 0 || a >= 1 ? 0 : Math.sin(Math.PI * a);
const blink = (time: number) => clamp(1 - Math.abs(time) * 9);

/**
 * One clock per performer. Only the note envelope is a singing cue. A
 * neighbouring instrument can look over and dance without falsely singing.
 * All timelines are sampled directly, including after a tab resumes.
 */
export function animate(kind: MonsterKind, index: number, title: boolean, initialTrick?: string) {
  const phase = index * 1.46;
  const motion: Motion = { attack: 0, pitch: 0, side: 1, beat: 0, progress: 0, solo: 0, answer: 0, round: 0 };
  const pose: Pose = { time: 0, sing: 0, blink: 0, happy: false, sleeping: false, reduced: false, x: 0, y: 0 };
  let last = -Infinity;
  let start = -Infinity;
  let end = -Infinity;
  let velocity = 1;
  let heard = -Infinity;
  let friend = 0;
  let trick = initialTrick;
  let hovered = false;
  let soloStart = -Infinity;
  let requested = false;
  let pending = false;
  let afterLaugh = -Infinity;
  // Welcome in a staggered procession. In the Lab wait for an actual rest.
  let idleAt = performance.now() + (title ? 525 + index * 970 : 1730 + index * 1190);

  function play(n: NoteVisual, now: number) {
    if (now - start > 55) motion.side *= -1;
    start = now;
    end = now + Math.max(235, Math.min(1650, n.dur * 1000 + 100));
    velocity = .58 + .42 * clamp(n.vel);
    motion.pitch = clamp(n.step / 7);
  }

  function listen(now: number, direction: number) {
    // A cluster of chord notes is one event. Let an ear finish perking up.
    if (now - heard < 385) return;
    heard = now;
    friend = Math.sign(direction);
  }

  function update(root: Group, now: number, beat: number, turn: number, x: number, y: number, hover: boolean, token?: string) {
    const p = pose;
    const still = p.sleeping || p.reduced;
    const dt = now - last;
    last = now;
    p.time = now * .001 + phase;
    const age = now - start;
    p.sing = p.sleeping ? 0 : clamp(Math.min(age / 55, (end - now) / 130));
    const trigger = (hover && !hovered) || (token !== trick && Number(token) > 0);
    trick = token;
    hovered = hover;
    if (still) {
      if (p.sleeping) start = end = -Infinity;
      heard = soloStart = afterLaugh = -Infinity;
      pending = false;
      p.blink = p.x = p.y = 0;
      p.motion = undefined;
      root.position.set(0, 0, 0);
      root.scale.setScalar(1);
      root.rotation.set(.02, turn, 0);
      return;
    }

    const span = kind === 'grumble' || kind === 'puff' ? 1470 : 1240;
    if (trigger) pending = true;
    // Don't restart a somersault halfway through. At most one encore waits.
    if (now - soloStart >= span && (pending || now >= idleAt)) {
      if (pending || (!p.happy && beat < 0 && now > end + 770 && now > heard + 950)) {
        soloStart = now;
        requested = pending;
        pending = false;
        idleAt = now + (title ? 7470 : 8740 + index * 287);
      } else idleAt = now + 1400 + index * 267;
    }
    const u = clamp((now - soloStart) / span);
    const solo = ease(clamp(u * 4.8)) * ease(clamp((1 - u) * 3.4)) * (requested || title ? 1 : .72);
    const since = now - heard;
    const echo = arc((since - (kind === 'mimic' ? 164 : 32)) / 382);
    const look = ease(clamp(since / 160)) * ease(clamp((880 - since) / 515));
    const pulse = beat >= 0 ? arc((beat % 1) / .71) * (Math.floor(beat) % 2 ? -1 : 1) : echo * friend;
    motion.beat = pulse * (1 - .64 * p.sing);
    motion.attack = velocity * arc(age / (kind === 'grumble' ? 438 : kind === 'puff' ? 582 : 296));
    motion.progress = u;
    motion.solo = solo;
    motion.answer = echo * (1 - p.sing);
    motion.round = 0;
    p.motion = motion;

    const t = p.time;
    const sway = Math.sin(t * 1.68);
    const jab = motion.attack;
    const smile = p.happy ? 1 : 0;
    const giggle = smile * Math.sin(t * 21);
    const groove = motion.beat;
    const bounce = Math.abs(groove);
    const side = motion.side;
    const swing = solo * Math.sin(u * tau);
    let yaw = .048 * sway;
    let pitch = 0;
    let tilt = .024 * sway;
    let shift = 0;
    let lift = 0;
    let stretch = 0;
    let size = 1;
    let glance = look * friend * (kind === 'mimic' ? .95 : .61);
    let gazeY = .16 * look;
    const cycle = t % (3.35 + phase * .26);
    p.blink = p.sing ? 0 : blink(cycle - .88);
    if (p.happy) afterLaugh = now;
    else if (now - afterLaugh < 475) {
      const calm = (now - afterLaugh) / 1000;
      p.blink = Math.max(p.blink, blink(calm - .08), blink(calm - .34));
    }

    switch (kind) {
      case 'bloop': {
        // Jelly: crouch, spring, land soft, then a much smaller second hop.
        const jump = arc((u - .13) / .44) + .57 * arc((u - .6) / .3);
        const squash = arc(u / .16) + .76 * arc((u - .49) / .17) + .42 * arc((u - .83) / .17);
        stretch = solo * (.098 * jump - .16 * squash) + .042 * groove + .054 * giggle;
        lift = .026 * (1 + sway) + .187 * solo * jump + .086 * jab + .046 * bounce;
        tilt += .164 * swing + .1 * groove + .081 * side * jab;
        yaw += .215 * swing;
        gazeY += solo * .74 * jump + p.sing * (motion.pitch - .43);
        motion.round = Math.max(.85 * solo * jump, .62 * jab * (1 - motion.pitch));
        break;
      }
      case 'boom': {
        // The drummer changes hands on every hit, then does a drum roll.
        const roll = solo * Math.sin(tau * 4 * u);
        const hit = side * jab + .63 * groove;
        tilt += -.126 * roll - .126 * hit + .061 * giggle;
        yaw += .184 * hit + .123 * roll;
        pitch += .113 * Math.abs(roll) + .091 * jab;
        stretch = -.084 * Math.abs(roll) - .058 * bounce;
        lift = .067 * Math.abs(roll) + .05 * jab;
        shift = .086 * roll + .057 * hit;
        glance += .634 * roll;
        break;
      }
      case 'grumble': {
        // A big sleepy stretch opens into a yawn, then a slow bass sway.
        const yawn = solo * arc((u - .06) / .77);
        p.blink = Math.max(p.blink, yawn * (1 - p.sing));
        motion.round = Math.max(yawn, .293 * jab);
        stretch = .113 * yawn - .081 * jab - .086 * bounce + giggle * .051;
        yaw += .172 * groove + .175 * side * jab;
        tilt += .126 * groove + .174 * swing + .07 * giggle;
        pitch += -.19 * yawn + .104 * bounce;
        shift = .09 * groove + .073 * swing;
        break;
      }
      case 'spark': {
        // Wind up before the cartwheel and tuck the nine points in mid-air.
        const spin = ease(clamp((u - .16) / .62));
        const full = requested || title;
        tilt += full ? tau * spin - .28 * arc(u / .22) + .176 * arc((u - .74) / .26) : .54 * swing;
        tilt += .154 * groove + .219 * side * jab + .142 * giggle;
        lift = .042 * (1 + Math.sin(t * 2.71)) + .153 * solo + .064 * bounce + .077 * jab;
        size = 1 - .118 * solo;
        p.blink = Math.max(p.blink, arc((u - .34) / .225));
        break;
      }
      case 'puff': {
        // Inhale, drift across the stage and exhale through a little O.
        const breath = Math.max(solo, jab);
        size = 1 + .064 * breath;
        lift = .058 * (1 + Math.sin(t * 1.37)) + .172 * breath + .049 * bounce;
        shift = .066 * Math.sin(t * 1.14) + .112 * swing;
        tilt += .172 * swing + .12 * groove + .13 * side * jab;
        stretch = .073 * swing + .038 * giggle;
        pitch -= .135 * breath;
        gazeY += .6 * breath;
        motion.round = Math.max(solo * ease(clamp((u - .27) * 4)), .72 * p.sing);
        break;
      }
      case 'mimic': {
        // Listen with one ear, then answer a beat later with the other.
        const echo = motion.answer;
        tilt += -.254 * swing - .169 * side * jab - .191 * friend * echo + .09 * groove + .062 * giggle;
        yaw += .17 * swing + .118 * friend * echo;
        glance += .765 * swing;
        stretch = .071 * Math.abs(swing) - .049 * echo;
        shift = .103 * swing + .066 * side * jab;
        lift = .09 * Math.abs(swing) + .065 * echo + .057 * jab;
        motion.round = .78 * Math.max(echo, solo * arc((u - .51) / .46));
        break;
      }
    }
    // Direction of a finger wins over a gesture or another performer.
    const follow = 1 - clamp(Math.hypot(x, y) * 1.5);
    const speed = 1 - Math.exp(-dt / 68);
    p.x += (x + glance * follow - p.x) * speed;
    p.y += (y + gazeY * follow - p.y) * speed;
    if (title || requested) p.sing = Math.max(p.sing, solo * .76);
    root.rotation.set(.02 + pitch - p.y * .067 - p.sing * .04, turn + yaw + p.x * .105, tilt);
    root.scale.set(size * (1 - stretch * .55), size * (1 + stretch), size);
    root.position.set(shift, lift + stretch * .76, 0);
  }
  return { pose, play, listen, update };
}
