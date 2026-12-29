import { Group, Mesh, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { Accessory } from '../../model/monsters';
import { ALL_MONSTERS } from '../../model/monsters';
import type { MonsterKind } from '../../model/types';
import { onNote } from '../../studio/visualBus';
import { isReducedMotion } from '../hooks/useCaps';
import { sculpt } from './sculpt';

function actor(svg: SVGSVGElement, kind: MonsterKind, costume: Accessory) {
  const model = sculpt(kind, costume);
  const slot = new Group();
  slot.matrixAutoUpdate = false;
  slot.add(model.root);
  const phase = ALL_MONSTERS.indexOf(kind) * 1.46;
  return {
    ...model, slot, svg, kind, costume, phase,
    body: svg.querySelector<SVGGElement>('.m-body')!,
    performer: svg.closest<HTMLElement>('.performer'),
    pod: svg.closest<HTMLElement>('.pod'),
    hat: costume === 'none' ? null : model.root.getObjectByName(costume),
    entry: performance.now(), x: 0, y: 0, noteStart: -Infinity, noteEnd: -Infinity,
  };
}
type Actor = ReturnType<typeof actor>;

function retire(a: Actor) {
  a.slot.removeFromParent();
  const resources = new Set<{dispose: () => void}>();
  a.root.traverse((mesh) => {
    if (mesh instanceof Mesh) {
      resources.add(mesh.geometry);
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => resources.add(m));
      else resources.add(mesh.material);
    }
  });
  resources.forEach((r) => r.dispose());
}

// Express each instrument's animated SVG coordinates in a single orthographic
// camera. A drag, pinch, giggle, bounce or layout change consequently moves
// its actual 3D rig, the shadow, the hit surface and the note sprites together.
type Habitat = 'valley' | 'reef' | 'canyon';
function place(a: Actor, bounds: DOMRect, now: number, reduced: boolean, world: Habitat, title: boolean) {
  const m = a.body.getScreenCTM();
  if (!m) return;
  const cx = m.e + 100 * (m.a + m.c) - bounds.left;
  const cy = bounds.bottom - m.f - 100 * (m.b + m.d);
  const sleeping = a.pod?.dataset.sleeping === 'true';
  const greeting = title && !reduced && a.performer?.matches(':hover');
  const happy = a.pod?.dataset.tickle !== undefined || (!a.pod && a.svg.dataset.giggling === 'true');
  const time = now * .001 + a.phase;
  const moving = !reduced && !sleeping;
  const wave = moving ? Math.sin(time * 1.72) : 0;
  const above = a.kind === 'bloop' ? 4 : a.kind === 'mimic' || a.kind === 'puff' ? 0 : 2;
  const scale = 97;
  a.slot.matrix.set(
    scale*m.a, -scale*m.c, 0, cx,
    -scale*m.b, scale*m.d, 0, cy,
    0, 0, scale*Math.hypot(m.a,m.b), above*260,
    0, 0, 0, 1,
  );
  a.slot.matrixWorldNeedsUpdate = true;
  const sing = sleeping ? 0 : Math.max(0, Math.min(1, (now - a.noteStart) / 55, (a.noteEnd - now) / 130));
  // A soft travelling wave of greetings across the title cast. A hovered
  // performer leans in, but the Lab always follows the actual notes.
  const welcome = title && moving ? Math.max(0, 1 - Math.abs((now * .001 + 7 - a.phase * .46) % 7 - 1) * 2) : 0;
  const expression = greeting ? .9 : Math.max(sing, welcome * .75);
  const cycle = time % (3.35 + a.phase * .26);
  const blink = moving && !expression ? Math.max(0, 1 - Math.abs(cycle - .88) * 9) : 0;
  const gaze = a.svg.style;
  a.x += ((moving ? Number(gaze.getPropertyValue('--look-x')) / 6 : 0) - a.x) * .27;
  a.y += ((moving ? -Number(gaze.getPropertyValue('--look-y')) / 5 : 0) - a.y) * .27;
  const turn = (.5 - cx / bounds.width) * (a.pod ? .18 : .38);
  a.root.rotation.set(.02 - a.y*.067 - sing*.04, turn + wave*.056 + a.x*.105, wave*.024 + (greeting ? .065 : 0));
  a.root.position.y = moving ? (a.kind === 'puff' || a.kind === 'spark' ? .058 : .015) * (wave+1) : 0;
  if (title) a.root.position.y += welcome * .09 + (greeting ? .055 : 0);
  a.pose({ time, x: a.x, y: a.y, blink, sing: expression, sleeping, happy, reduced, world });
  if (a.hat && moving) {
    const elapsed = Math.min(1, (now - a.entry) / 370);
    a.hat.position.y += .27 * (1 - elapsed) ** 2;
  }
}

export function mountBand(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, title: boolean) {
  const host = canvas.parentElement!;
  const app = host.closest<HTMLElement>('.app');
  const teacher = host.classList.contains('lesson-teacher');
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, .1, 6000);
  camera.position.z = 3200;
  let actors: Actor[] = [];
  let raf = 0;
  let last = -Infinity;
  let lost = false;
  let dirty = true;

  function sync() {
    const cast = host.querySelectorAll<SVGSVGElement>(title ? '.performer .monster-svg' : teacher ? '.monster-svg' : '.pod .squish > .monster-svg');
    const next = Array.from(cast, (svg) => {
      const kind = svg.dataset.kind as MonsterKind;
      const costume = (svg.querySelector<SVGGElement>('.m-accessory')?.dataset.accessory ?? 'none') as Accessory;
      const old = actors.find((a) => a.svg === svg && a.kind === kind && a.costume === costume);
      if (old) return old;
      const a = actor(svg, kind, costume);
      scene.add(a.slot);
      return a;
    });
    for (const a of actors) if (!next.includes(a)) retire(a);
    actors = next;
    dirty = false;
  }

  const change = new MutationObserver((records) => {
    if (records.some((r) => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some((n) =>
      n instanceof Element && (n.matches('.pod, .m-accessory') || n.querySelector('.monster-svg'))))) dirty = true;
  });
  change.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-kind','data-accessory'] });
  const stop = onNote((n) => {
    const a = actors.find((a) => teacher ? a.kind === n.monster : a.pod?.dataset.track === n.trackId);
    if (!a) return;
    const now = performance.now();
    a.noteStart = now;
    a.noteEnd = now + Math.max(235, Math.min(1650, n.dur*1000+100));
  });

  function draw(now: number) {
    if (lost) return;
    const reduced = isReducedMotion();
    if (now - last >= (reduced ? 64 : 1000 / 60 - 1)) {
      last = now;
      if (dirty) sync();
      const bounds = canvas.getBoundingClientRect();
      const { width, height } = bounds;
      if (width && height) {
        // An animated CSS transform on the teacher changes the camera's
        // framing but should never reallocate the GPU buffer every frame.
        const pixelWidth = canvas.clientWidth;
        const pixelHeight = canvas.clientHeight;
        const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(2_500_000 / (pixelWidth * pixelHeight)));
        if (camera.right !== width || camera.top !== height) {
          camera.right = width;
          camera.top = height;
          camera.updateProjectionMatrix();
        }
        if (canvas.width !== Math.floor(pixelWidth * ratio) || canvas.height !== Math.floor(pixelHeight * ratio)) {
          renderer.setDrawingBufferSize(pixelWidth, pixelHeight, ratio);
        }
        const world = (app?.dataset.world ?? 'valley') as Habitat;
        for (const a of actors) place(a, bounds, now, reduced, world, title);
        renderer.render(scene, camera);
        if (!host.hasAttribute('data-live')) host.dataset.live = 'true';
        if (import.meta.env.DEV) {
          const { calls, triangles } = renderer.info.render;
          Object.assign(window, { __sculptStats: { calls, triangles, ...renderer.info.memory, ratio, actors: actors.length } });
        }
      }
    }
    raf = requestAnimationFrame(draw);
  }

  const pause = () => {
    cancelAnimationFrame(raf);
    lost = true;
    delete host.dataset.live;
  };
  const resume = () => {
    lost = false;
    raf = requestAnimationFrame(draw);
  };
  canvas.addEventListener('webglcontextlost', pause);
  canvas.addEventListener('webglcontextrestored', resume);
  resume();
  return () => {
    pause();
    stop();
    change.disconnect();
    canvas.removeEventListener('webglcontextlost', pause);
    canvas.removeEventListener('webglcontextrestored', resume);
    actors.forEach(retire);
    renderer.dispose();
  };
}
