import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { laneForY, PAINT_LANES, RAINBOW_CYCLE, yForLane } from '../../magic/painting';
import { addStroke, eraseStrokes, newStrokeId } from '../../model/edits';
import { MONSTERS } from '../../model/monsters';
import type { MonsterKind, PaintBrush, Stroke } from '../../model/types';
import { setPaintBrush, setPaintTool } from '../../store/actions';
import { commit, getState, useApp, type PaintTool } from '../../store/store';
import { studio } from '../../studio/studio';
import { onFrame, onNote } from '../../studio/visualBus';
import { lightweightGraphics } from '../hooks/graphics';
import { isReducedMotion } from '../hooks/useCaps';
import { useKeyNames } from '../hooks/useKeyNames';
import { Icon, type IconName } from '../icons/Icon';
import { DRUM_COLORS, NoteText } from '../lab/glyphs';
import { MonsterArt } from '../monsters/MonsterArt';
import { PaintGuide } from './PaintGuide';
import { star5 } from '../monsters/shapes';

// ─────────────────────────────────────────────────────────────────────────────
// SOUND PAINTING — draw your music. Colours are monsters, height is pitch,
// left-to-right is time. Every stroke sings while you draw it, and the whole
// painting plays as a loop in time with the band.
// ─────────────────────────────────────────────────────────────────────────────

const PALETTE: PaintBrush[] = ['mimic', 'boom', 'spark', 'grumble', 'bloop', 'puff', 'rainbow'];
const TOOLS: { tool: PaintTool; icon: IconName; label: string }[] = [
  { tool: 'brush', icon: 'brush', label: 'Brush' },
  { tool: 'stars', icon: 'stars', label: 'Magic' },
  { tool: 'eraser', icon: 'eraser', label: 'Erase' },
];

function colorOf(m: MonsterKind): string {
  return MONSTERS[m].color;
}

function strokeColor(brush: PaintBrush, i: number): string {
  if (brush === 'rainbow') return `hsl(${(i * 9) % 360} 95% 62%)`;
  return colorOf(brush);
}

/** Which monster actually sings this brush right now. */
function brushMonster(brush: PaintBrush, n: number): MonsterKind {
  return brush === 'rainbow' ? RAINBOW_CYCLE[n % RAINBOW_CYCLE.length] : brush;
}

/**
 * The band of the canvas each lane really covers. laneForY rounds, so the top
 * and bottom lanes are half as tall as the others; the guides follow the sound.
 */
const LANE_BANDS = Array.from({ length: PAINT_LANES }, (_, lane) => {
  const half = 0.5 / (PAINT_LANES - 1);
  const top = Math.max(0, yForLane(lane) - half);
  const bottom = Math.min(1, yForLane(lane) + half);
  return { lane, top: top * 100, height: (bottom - top) * 100, centre: ((top + bottom) / 2) * 100 };
});
/** Lane boundaries: where laneForY switches from one lane to the next. */
const LANE_LINES = Array.from({ length: PAINT_LANES - 1 }, (_, k) => ((k + 0.5) / (PAINT_LANES - 1)) * 100);

interface Burst {
  x: number;
  y: number;
  color: string;
  t0: number;
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number) {
  const pts = s.points;
  const base = Math.max(6, h * 0.02) * (0.7 + s.weight * 0.6);
  if (s.kind === 'stars') {
    for (let i = 0; i + 1 < pts.length; i += 2) {
      const x = pts[i] * w;
      const y = pts[i + 1] * h;
      const color = strokeColor(s.brush, i);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.fill(new Path2D(star5(x, y, base * 2.4)));
      ctx.globalAlpha = 1;
      ctx.fill(new Path2D(star5(x, y, base * 1.5)));
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(x - base * 0.3, y - base * 0.3, base * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    return;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length <= 2 || (pts.length === 4 && pts[0] === pts[2] && pts[1] === pts[3])) {
    const color = strokeColor(s.brush, 0);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(pts[0] * w, pts[1] * h, base * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(pts[0] * w, pts[1] * h, base * 0.9, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // One continuous path keeps the translucent edge smooth at every join.
  // The rainbow follows time, independent of how many move events a pen sends.
  let ink: string | CanvasGradient = strokeColor(s.brush, 0);
  if (s.brush === 'rainbow') {
    ink = ctx.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 16; i++) ink.addColorStop(i / 16, strokeColor('rainbow', i * 5));
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0] * w, pts[1] * h);
  for (let i = 2; i + 1 < pts.length; i += 2) ctx.lineTo(pts[i] * w, pts[i + 1] * h);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = base * 2.4;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = base * 1.22;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = base * 0.26;
  ctx.stroke();
  ctx.restore();
}

function distanceToStroke(s: Stroke, x: number, y: number, aspect: number): number {
  let best = Infinity;
  const p = s.points;
  if (p.length <= 2 || s.kind === 'stars') {
    for (let i = 0; i + 1 < p.length; i += 2) best = Math.min(best, Math.hypot((p[i] - x) * aspect, p[i + 1] - y));
    return best;
  }
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i] * aspect;
    const ay = p[i + 1];
    const bx = p[i + 2] * aspect;
    const by = p[i + 3];
    const px = x * aspect;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (y - ay) * dy) / len2));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}

let greeted = false;

export function PaintScreen() {
  const painting = useApp((s) => s.project.painting);
  const tracks = useApp((s) => s.project.tracks);
  const tool = useApp((s) => s.paint.tool);
  const brush = useApp((s) => s.paint.brush);
  const loopBeats = useApp((s) => s.project.loopBeats);
  const beatsPerBar = useApp((s) => s.project.beatsPerBar);
  const { names, style } = useKeyNames(PAINT_LANES);
  // Letters only where height means pitch: not for Boom's drum lanes, nor for a
  // recorded Mimic voice (it plays at the child's own pitch).
  const recordedMimic = tracks.some((t) => t.monster === 'mimic' && t.sampleId !== null);
  const laneNames = style !== 'off' && brush !== 'boom' && !(brush === 'mimic' && recordedMimic);
  const wrapRef = useRef<HTMLDivElement>(null);
  const beatsRef = useRef<HTMLDivElement>(null);
  const ribbonRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLCanvasElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const live = useRef<{ pointerId: number; stroke: Stroke; lastLane: number; lastX: number; lastNoteAt: number; notes: number } | null>(null);
  const erasing = useRef<{ pointerId: number; ids: Set<string> } | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const bursts = useRef<Burst[]>([]);
  const size = useRef({ w: 1, h: 1 });

  useEffect(() => {
    if (greeted || !getState().settings.hints || getState().project.painting.strokes.length > 0) return;
    greeted = true;
    studio.chirp('bloop', 'huh');
  }, []);

  // Resize canvases to the element and the screen's pixel density.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const fit = () => {
      const r = { width: wrap.clientWidth, height: wrap.clientHeight };
      // Paint uses three full-size surfaces. Limit their backing stores on
      // older Retina iPads while keeping strokes in the original coordinates.
      const dpr = Math.min(lightweightGraphics ? 1.25 : 2, window.devicePixelRatio || 1);
      size.current = { w: r.width, h: r.height };
      for (const c of [canvasRef.current, draftRef.current, fxRef.current]) {
        if (!c) continue;
        c.width = Math.round(r.width * dpr);
        c.height = Math.round(r.height * dpr);
        c.style.width = `${r.width}px`;
        c.style.height = `${r.height}px`;
        c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      redraw();
      drawDraft();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    fit();
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const redraw = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const { w, h } = size.current;
    ctx.clearRect(0, 0, w, h);
    const strokes = getState().project.painting.strokes;
    for (const s of strokes) if (!hiddenRef.current.has(s.id)) drawStroke(ctx, s, w, h);
  };

  // A long drawing stays on the lower canvas. Only the newest line needs
  // repainting under a moving finger, even with hundreds of previous marks.
  const drawDraft = () => {
    const ctx = draftRef.current?.getContext('2d');
    if (!ctx) return;
    const { w, h } = size.current;
    ctx.clearRect(0, 0, w, h);
    if (live.current) drawStroke(ctx, live.current.stroke, w, h);
  };

  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;

  /** The ribbon segment of a lane lights up whenever that lane sounds. */
  const flashLane = (lane: number) => {
    if (isReducedMotion()) return;
    const seg = ribbonRef.current?.querySelector<HTMLElement>(`[data-lane="${lane}"]`);
    seg?.animate?.(
      [
        { opacity: 1, transform: 'scaleX(1.7)', filter: 'brightness(1.3)' },
        { opacity: 0.75, transform: 'scaleX(1)', filter: 'brightness(1)' },
      ],
      { duration: 220, easing: 'ease-out' },
    );
  };
  const flashRef = useRef(flashLane);
  flashRef.current = flashLane;
  useEffect(redraw, [painting, hidden]); // eslint-disable-line react-hooks/exhaustive-deps

  // Playhead + note bursts on the effects layer.
  useEffect(() => {
    let playing = false;
    let beatFrac = 0;
    let dirty = false;
    let lit: HTMLElement | null = null;
    const offFrame = onFrame((p) => {
      playing = p.playing;
      beatFrac = p.playing && p.beat >= 0 ? (p.beat % p.loopBeats) / p.loopBeats : 0;
      if (!playing && bursts.current.length === 0 && !dirty) return;
      const next = playing && p.beat >= 0
        ? beatsRef.current?.children.item(Math.floor(p.beat % p.loopBeats)) as HTMLElement | null
        : null;
      if (next !== lit) {
        lit?.removeAttribute('data-now');
        if (next) next.dataset.now = 'true';
        lit = next;
      }
      dirty = playing || bursts.current.length > 0;
      const c = fxRef.current;
      const ctx = c?.getContext('2d');
      if (!c || !ctx) return;
      const { w, h } = size.current;
      ctx.clearRect(0, 0, w, h);
      if (playing) {
        const x = beatFrac * w;
        const g = ctx.createLinearGradient(x - 40, 0, x, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(255,255,255,0.18)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 40, 0, 40, h);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(x - 1.5, 0, 3, h);
      }
      const now = performance.now();
      bursts.current = bursts.current.filter((b) => now - b.t0 < 500);
      for (const b of bursts.current) {
        const k = (now - b.t0) / 500;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x * w, b.y * h, 8 + k * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    const offNote = onNote((v) => {
      if (v.source !== 'paint' || isReducedMotion()) return;
      // A ring pops where the note sits: x at the playhead, y at its pitch lane.
      bursts.current.push({ x: beatFrac, y: yForLane(v.step), color: colorOf(v.monster), t0: performance.now() });
      flashRef.current(v.step);
    });
    return () => {
      offFrame();
      offNote();
    };
  }, []);

  const norm = (e: ReactPointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };

  const singAt = (picked: PaintBrush, y: number, n: number, weight: number) => {
    flashLane(laneForY(y));
    const monster = brushMonster(picked, n);
    const track = tracks.find((t) => t.monster === monster);
    if (track) studio.hit(track.id, laneForY(y), { vel: 0.55 + weight * 0.4 }, { record: false });
    else studio.hitMonster(monster, laneForY(y), 0.55 + weight * 0.4);
  };

  const showTip = (x: number, y: number) => {
    const tip = tipRef.current;
    if (!tip) return;
    tip.hidden = false;
    tip.style.transform = `translate(${x * size.current.w}px, ${y * size.current.h}px)`;
    // Retain the true stroke position, while showing the quantised pitch row.
    const guide = bandRef.current;
    if (guide && live.current) {
      const band = LANE_BANDS[laneForY(y)];
      guide.hidden = false;
      guide.style.top = `${band.top}%`;
      guide.style.height = `${band.height}%`;
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (live.current || erasing.current) return;
    wrapRef.current?.setPointerCapture?.(e.pointerId);
    const { x, y } = norm(e);
    if (tool === 'eraser') {
      showTip(x, y);
      erasing.current = { pointerId: e.pointerId, ids: new Set() };
      eraseAt(x, y);
      return;
    }
    wrapRef.current?.setAttribute('data-drawing', 'true');
    const weight = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.6;
    live.current = {
      pointerId: e.pointerId,
      stroke: { id: newStrokeId(), brush, kind: tool === 'stars' ? 'stars' : 'line', points: [x, y], weight },
      lastLane: laneForY(y),
      lastX: e.clientX,
      lastNoteAt: performance.now(),
      notes: 1,
    };
    showTip(x, y);
    singAt(brush, y, 0, weight);
    drawDraft();
  };

  const eraseAt = (x: number, y: number) => {
    const set = erasing.current?.ids;
    if (!set) return;
    const { w, h } = size.current;
    const aspect = w / Math.max(1, h);
    let changed = false;
    for (const s of getState().project.painting.strokes) {
      if (!set.has(s.id) && distanceToStroke(s, x, y, aspect) < 0.05) {
        set.add(s.id);
        changed = true;
      }
    }
    if (changed) setHidden(new Set(set));
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (erasing.current) {
      if (e.pointerId !== erasing.current.pointerId) return;
      const { x, y } = norm(e);
      showTip(x, y);
      eraseAt(x, y);
      return;
    }
    const l = live.current;
    if (!l || l.pointerId !== e.pointerId) return;
    const { x, y } = norm(e);
    showTip(x, y);
    const pts = l.stroke.points;
    const { w, h } = size.current;
    const dx = (x - pts[pts.length - 2]) * w;
    const dy = (y - pts[pts.length - 1]) * h;
    const minStep = l.stroke.kind === 'stars' ? 34 : 4;
    if (Math.hypot(dx, dy) < minStep) return;
    pts.push(x, y);
    const lane = laneForY(y);
    const now = performance.now();
    const moved = Math.abs(e.clientX - l.lastX);
    if ((lane !== l.lastLane || moved > w / 16 || l.stroke.kind === 'stars') && now - l.lastNoteAt > 90) {
      singAt(l.stroke.brush, y, l.notes, l.stroke.weight);
      l.notes++;
      l.lastLane = lane;
      l.lastX = e.clientX;
      l.lastNoteAt = now;
    }
    drawDraft();
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (erasing.current) {
      if (e.pointerId !== erasing.current.pointerId) return;
      if (tipRef.current) tipRef.current.hidden = true;
      const ids = [...erasing.current.ids];
      erasing.current = null;
      if (e.type === 'pointerup' && ids.length) commit((p) => eraseStrokes(p, ids));
      setHidden(new Set());
      return;
    }
    const l = live.current;
    if (!l || l.pointerId !== e.pointerId) return;
    live.current = null;
    drawDraft();
    if (tipRef.current) tipRef.current.hidden = true;
    if (bandRef.current) bandRef.current.hidden = true;
    wrapRef.current?.removeAttribute('data-drawing');
    const stroke = l.stroke;
    if (stroke.points.length === 2 && stroke.kind === 'line') stroke.points.push(stroke.points[0], stroke.points[1]);
    commit((p) => addStroke(p, stroke));
  };

  return (
    <section
      className="paint"
      aria-label="Sound Painting"
      style={{ '--paint-color': colorOf(brushMonster(brush, 0)) } as CSSProperties}
    >
      <div
        ref={wrapRef}
        className="paint-canvas"
        data-tool={tool}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
        role="img"
        aria-label={`Painting with ${painting.strokes.length} marks. Draw to make music: higher is higher notes, left to right is time.`}
      >
        <div className="paint-lanes" aria-hidden>
          {LANE_LINES.map((top) => (
            <span key={top} style={{ top: `${top}%` }} />
          ))}
        </div>
        <div className="paint-beats" ref={beatsRef} aria-hidden>
          {Array.from({ length: loopBeats }, (_, i) => (
            <span key={i} data-bar={(i + 1) % beatsPerBar === 0}><b>{i + 1}</b></span>
          ))}
        </div>
        {/* Higher on the canvas = higher note: the keys' colours (and names) down the left
            edge, lane for lane. Boom's lanes are its drum pads, so they wear the pads' colours. */}
        <div className="paint-ribbon" ref={ribbonRef} aria-hidden>
          {LANE_BANDS.map((b) => (
            <i
              key={b.lane}
              data-lane={b.lane}
              style={
                {
                  top: `max(6px, ${b.top}%)`,
                  bottom: `max(6px, ${100 - b.top - b.height}%)`,
                  '--k': `var(--key-${brush === 'boom' ? DRUM_COLORS[b.lane] : b.lane})`,
                } as CSSProperties
              }
            />
          ))}
        </div>
        {laneNames && (
          <div className="paint-lane-names" aria-hidden>
            {LANE_BANDS.map((b) => (
              <span key={b.lane} className="paint-lane-name" style={{ top: `${b.centre}%` }}>
                <NoteText name={names[b.lane]} style={style} />
              </span>
            ))}
          </div>
        )}
        <div className="paint-highlight" ref={bandRef} hidden aria-hidden />
        <canvas ref={canvasRef} />
        <canvas ref={draftRef} className="paint-draft" />
        <canvas ref={fxRef} className="paint-fx" />
        <div className="paint-tip" ref={tipRef} hidden aria-hidden />
        {painting.strokes.length === 0 && <PaintGuide painter={brushMonster(brush, 0)} tool={tool} />}
      </div>

      <div className="paint-bar">
        <div className="paint-tools" role="radiogroup" aria-label="Tools">
          {TOOLS.map((t) => (
            <button
              key={t.tool}
              className="paint-tool"
              role="radio"
              aria-label={t.label}
              aria-checked={tool === t.tool}
              data-on={tool === t.tool}
              onClick={() => setPaintTool(t.tool)}
            >
              <Icon name={t.icon} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
        <div className="palette" role="radiogroup" aria-label="Which monster paints">
          {PALETTE.map((b) => (
            <button
              key={b}
              className="swatch"
              role="radio"
              aria-checked={brush === b && tool !== 'eraser'}
              aria-label={b === 'rainbow' ? 'Rainbow: many monsters' : `${MONSTERS[b].name} paints`}
              data-on={brush === b && tool !== 'eraser'}
              data-brush={b}
              onClick={() => {
                setPaintBrush(b);
                // The state update renders after this handler, so use the button's own brush.
                singAt(b, 0.4, 0, 0.6);
              }}
            >
              <span className="paint-pot" aria-hidden>
                {b !== 'rainbow' ? <MonsterArt kind={b} /> : <Icon name="stars" />}
              </span>
              {brush === b && tool !== 'eraser' && <span className="pot-check" aria-hidden><Icon name="check" /></span>}
              <span className="paint-brush-name" aria-hidden>{b === 'rainbow' ? 'Rainbow' : MONSTERS[b].name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
