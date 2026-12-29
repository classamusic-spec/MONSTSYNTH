import { Group, Mesh, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { Accessory } from '../../model/monsters';
import { ALL_MONSTERS } from '../../model/monsters';
import type { MonsterKind } from '../../model/types';
import { onFrame, onNote } from '../../studio/visualBus';
import { isReducedMotion } from '../hooks/useCaps';
import { sculpt } from './sculpt';
import { animate } from './sculpt/animation';
import { dancingTitle } from '../shell/dancingTitle';

function actor(svg: SVGSVGElement, kind: MonsterKind, costume: Accessory, title: boolean) {
  const model = sculpt(kind, costume);
  const slot = new Group();
  slot.matrixAutoUpdate = false;
  slot.add(model.root);
  const performer = svg.closest<HTMLElement>('.performer');
  const pod = svg.closest<HTMLElement>('.pod');
  const dance = animate(kind, ALL_MONSTERS.indexOf(kind), title, (pod ?? performer)?.dataset.trick);
  return {
    ...model, slot, svg, kind, costume, dance, performer, pod,
    body: svg.querySelector<SVGGElement>('.m-body')!,
    hat: costume === 'none' ? null : model.root.getObjectByName(costume),
    entry: performance.now(),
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

// Upper silhouette in rig space. On short stages, a high note stretches
// the SVG at the same time as a jump. Spend lift first, then compress the
// landing with the feet planted. No per-frame mesh bounds traversal.
const heights = { bloop: 1.012, boom: .907, grumble: 1.006, spark: 1.082, puff: .86, mimic: .947 };
function headroom(a: Actor, ceiling: number) {
  const { position, scale, rotation } = a.root;
  const lean = a.kind === 'spark' ? 0 : Math.abs(Math.sin(rotation.z)) * .54;
  const top = Math.max(heights[a.kind] + lean, a.hat ? a.hat.position.y + .456 : 0);
  let excess = top * scale.y + position.y - ceiling;
  if (excess <= 0) return;
  const drop = Math.min(excess, Math.max(0,position.y));
  position.y -= drop;
  excess -= drop;
  const squash = Math.min(scale.y * .35, excess / (top + .86));
  scale.y -= squash;
  position.y -= squash * .86;
}

// Express each instrument's animated SVG coordinates in a single orthographic
// camera. A drag, pinch, giggle, bounce or layout change consequently moves
// its actual 3D rig, the shadow, the hit surface and the note sprites together.
type Habitat = 'valley' | 'reef' | 'canyon';
function place(a: Actor, bounds: DOMRect, now: number, reduced: boolean, world: Habitat, beat: number) {
  const m = a.body.getScreenCTM();
  if (!m) return;
  const cx = m.e + 100 * (m.a + m.c) - bounds.left;
  const cy = bounds.bottom - m.f - 100 * (m.b + m.d);
  const p = a.dance.pose;
  p.sleeping = a.pod?.dataset.sleeping === 'true';
  p.happy = !p.sleeping && (a.pod?.dataset.tickle !== undefined || (!a.pod && a.svg.dataset.giggling === 'true'));
  p.reduced = reduced;
  p.world = world;
  const above = a.kind === 'bloop' ? 4 : a.kind === 'mimic' || a.kind === 'puff' ? 0 : 2;
  const scale = 97;
  a.slot.matrix.set(
    scale*m.a, -scale*m.c, 0, cx,
    -scale*m.b, scale*m.d, 0, cy,
    0, 0, scale*Math.hypot(m.a,m.b), above*260,
    0, 0, 0, 1,
  );
  a.slot.matrixWorldNeedsUpdate = true;
  const gaze = a.svg.style;
  const turn = (.5 - cx / bounds.width) * (a.pod ? .18 : .38);
  a.dance.update(a.root, now, beat, turn, Number(gaze.getPropertyValue('--look-x')) / 6,
    -Number(gaze.getPropertyValue('--look-y')) / 5, !!a.performer?.matches(':hover'), (a.pod ?? a.performer)?.dataset.trick);
  a.pose(p);
  if (a.hat && !reduced && !p.sleeping) {
    const elapsed = Math.min(1, (now - a.entry) / 370);
    a.hat.position.y += .27 * (1 - elapsed) ** 2;
  }
  if (a.pod) headroom(a, (bounds.height-cy-2)/(scale*Math.hypot(m.b,m.d)));
}

export function mountBand(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, title: boolean) {
  const host = canvas.parentElement!;
  const app = host.closest<HTMLElement>('.app');
  const teacher = host.classList.contains('lesson-teacher');
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true });
  const scene = new Scene();
  const logo = title ? dancingTitle(host, scene) : null;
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
      const a = actor(svg, kind, costume, title);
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
  let beat = -1;
  const unbeat = onFrame((position) => {
    beat = position.playing && !teacher && !title ? position.beat : -1;
  });
  const stop = onNote((n) => {
    if (title || n.source === 'sky' || n.source === 'laugh') return;
    const lead = actors.find((a) => teacher ? a.kind === n.monster : a.pod?.dataset.track === n.trackId);
    if (!lead || lead.pod?.dataset.sleeping === 'true') return;
    const now = performance.now();
    lead.dance.play(n, now);
    // Look toward the sounding track in stage space, including after a
    // reorder. No extra layout reads or DOM events during a busy passage.
    for (const a of actors) if (a !== lead) {
      a.dance.listen(now, lead.slot.matrix.elements[12] - a.slot.matrix.elements[12]);
    }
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
        for (const a of actors) place(a, bounds, now, reduced, world, beat);
        logo?.pose(bounds, now, reduced);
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
    unbeat();
    change.disconnect();
    canvas.removeEventListener('webglcontextlost', pause);
    canvas.removeEventListener('webglcontextrestored', resume);
    actors.forEach(retire);
    logo?.dispose();
    renderer.dispose();
  };
}
