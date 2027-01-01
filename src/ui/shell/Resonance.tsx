import { memo, useEffect, useRef } from 'react';
import { getState } from '../../store/store';
import { onFrame, onNote } from '../../studio/visualBus';
import { lightweightGraphics } from '../hooks/graphics';
import { useReducedMotion } from '../hooks/useCaps';
import type { locations } from './World';

type Place = (typeof locations)[number]['id'];
const colours = {
  bloop: '#42efff',
  boom: '#ff9b47',
  grumble: '#aaff59',
  spark: '#ffe96e',
  puff: '#cf98ff',
  mimic: '#ff89bd',
};
const palette = {
  valley: ['#32ffd8', '#70acff', '#eb85ff'],
  reef: ['#65fcff', '#6fbaff', '#76ffb8'],
  canyon: ['#ff8ec2', '#ffda67', '#cb91ff'],
};
const tau = Math.PI * 2;
// Keep music-reactive lights on older tablets, with fewer overlapping
// gradients and a smaller backing store even on a Retina display.
const budget = lightweightGraphics
  ? { width: 640, height: 480, bands: 12, curtains: 1, sparks: 8, particles: 3, interval: 47 }
  : { width: 1320, height: 880, bands: 20, curtains: 3, sparks: 24, particles: 5, interval: 31 };
type Flare = { x: number; y: number; born: number; colour: string; power: number; length: number; wave: boolean };

// A single bounded light layer behind the performers. Its input is the same
// audible note queue as the faces: live notes, recordings, paint and lessons.
// It sleeps between sounds. No microphone permission or second audio clock.
export const Resonance = memo(function Resonance({ world }: { world: Place }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const layer = canvas.current;
    const ctx = layer?.getContext('2d');
    if (!layer || !ctx || reduced) return;
    const app = layer.closest<HTMLElement>('.app')!;
    const hues = palette[world];
    const sparks: Flare[] = [];
    const bands = new Float32Array(budget.bands);
    const visitors = [...app.querySelectorAll<HTMLElement>('.flutter, .shoal, .comet, .fireflies i')];
    let width = 0,
      height = 0,
      size = 1,
      raf = 0,
      last = 0,
      stopAt = 0;
    let level = 0,
      kick = 0,
      bass = 0,
      beat = -1,
      bar = -1,
      glow = 0,
      accent = -Infinity,
      mostRecent = -Infinity;
    let lastTouch = -Infinity,
      lastPoint: Flare | undefined;
    const bounds = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      width = r.width;
      height = r.height;
      size = Math.min(width, height);
      const scale = Math.min(devicePixelRatio, 1.5, budget.width / Math.max(1, width), budget.height / Math.max(1, height));
      layer.width = Math.round(width * scale);
      layer.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    });
    bounds.observe(layer);

    function draw(now: number) {
      raf = 0;
      if (now < stopAt) raf = requestAnimationFrame(draw);
      if (now - last < budget.interval && raf) return;
      const dt = Math.min(120, now - last);
      last = now;
      ctx!.clearRect(0, 0, width, height);
      if (!raf || !width || !height || document.hidden || getState().resting) return;
      const t = now * 0.001;
      const g = ctx!;
      const tail = Math.min(1, (stopAt - now) / 530);
      const intensity = Math.min(1, 0.12 + level * 1.8 + kick * 0.42 + bass * 0.33 + glow * 0.74);
      const horizon = height * 0.78;
      const pulse = Math.max(0, 1 - (now - accent) / 460);
      g.globalCompositeOperation = 'lighter';
      // The whole skyline breathes with measured output. Pitch chooses a
      // column. Kicks move the surface, bass lifts the columns from below.
      const sky = g.createLinearGradient(0, 0, width, 0);
      hues.forEach((c, i) => sky.addColorStop(i / 2, c));
      const yOf = (i: number) => {
        const lane = bands[i];
        return (
          height *
          (0.31 +
            0.055 * Math.sin(i * 0.67 + t * 1.33) +
            0.033 * Math.cos(i * 0.22 - t * 2.41) -
            lane * 0.088 -
            bass * 0.041 -
            pulse * 0.034)
        );
      };
      if (world !== 'canyon') {
        for (let j = 0; j < budget.curtains; j++) {
          const reef = world === 'reef';
          const base = height * (reef ? 0.02 + 0.056 * j : 0.05 * j);
          g.beginPath();
          g.moveTo(-1, 0);
          g.lineTo(-1, base + yOf(0));
          for (let i = 1; i < bands.length; i++) {
            const x = (width * (i - 0.5)) / (bands.length - 1);
            g.bezierCurveTo(x, base + yOf(i - 1), x, base + yOf(i), (width * i) / (bands.length - 1), base + yOf(i));
          }
          g.lineTo(width, -1);
          g.closePath();
          const curtain = g.createLinearGradient(0, 0, 0, height * 0.42);
          curtain.addColorStop(0, hues[j] + '00');
          curtain.addColorStop(0.65, hues[j] + '88');
          curtain.addColorStop(1, hues[j]);
          g.fillStyle = curtain;
          g.globalAlpha = tail * intensity * (reef ? 0.09 : 0.19);
          g.fill();
          g.strokeStyle = sky;
          g.globalAlpha = tail * intensity * (reef ? 0.23 : 0.34);
          g.lineWidth = 1.3;
          g.stroke();
        }
      }
      for (let i = 0; i < bands.length; i++) {
        const x = (width * i) / (bands.length - 1),
          w = width / (bands.length + 2);
        const energy = bands[i];
        const rise = Math.min(0.91, 0.22 + 0.11 * Math.sin(i * 1.76 + t * 0.5) + energy * 0.39 + 0.24 * bass + 0.14 * level);
        const y = horizon - rise * height;
        const colour = hues[(i + 1) % 3];
        const beam = g.createLinearGradient(0, y, 0, horizon);
        beam.addColorStop(0, colour);
        beam.addColorStop(1, colour + '00');
        g.fillStyle = beam;
        g.globalAlpha = (0.1 * intensity + energy * 0.37 + kick * 0.042) * tail;
        if (world === 'canyon') {
          const tilt = (x - width / 2) * 0.08;
          g.beginPath();
          g.moveTo(x - w * 0.68, horizon);
          g.lineTo(x - w * 0.53 + tilt, y + size * 0.09);
          g.lineTo(x + tilt, y);
          g.lineTo(x + w * 0.58 + tilt, y + size * 0.105);
          g.lineTo(x + w * 0.66, horizon);
          g.fill();
          g.beginPath();
          g.moveTo(x + tilt, y);
          g.lineTo(x - w * 0.53 + tilt, y + size * 0.09);
          g.lineTo(x + tilt, y + size * 0.14);
          g.lineTo(x + w * 0.58 + tilt, y + size * 0.105);
          g.fill();
          g.lineTo(x, horizon);
          g.strokeStyle = colour;
          g.lineWidth = 1;
          g.stroke();
        } else {
          const peak = world === 'reef' ? x * 1.5 - width * 0.28 : x + Math.sin(i * 0.45 + t) * size * 0.08;
          g.beginPath();
          g.moveTo(peak, y);
          g.lineTo(peak + w * 0.56, y);
          g.lineTo(x + w * 0.85, horizon);
          g.lineTo(x, horizon);
          g.fill();
        }
        bands[i] *= Math.exp(-dt / 425);
      }
      // A line of notes follows finger sweeps. Drum hits make broad ripples,
      // melody notes shed stars, bubbles or facets in the player's colour.
      for (let i = sparks.length - 1; i >= 0; i--) {
        // The animation timestamp can predate the note emitted in this
        // frame. A negative age would make the ellipse radius invalid.
        const s = sparks[i],
          f = Math.max(0, (now - s.born) / s.length);
        if (f >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        const x = s.x * width,
          y = s.y * height,
          r = (0.018 + f * 0.25) * size * s.power;
        g.strokeStyle = s.colour;
        g.lineWidth = 1.5;
        g.globalAlpha = (1 - f) * (1 - f) * 0.7;
        g.beginPath();
        g.ellipse(x, y, r, s.wave ? r * 0.27 : r, 0, 0, tau);
        g.stroke();
        if (s.wave) continue;
        for (let k = 0; k < budget.particles; k++) {
          const a = k * 2.4 + s.x * 4;
          const u = x + Math.cos(a) * r * 0.72,
            v = y + Math.sin(a) * r * 0.6 - f * size * 0.16;
          const d = (1.35 + size * 0.011) * (0.62 + 0.5 * Math.cos(a) ** 2) * (1 - f * 0.62);
          g.fillStyle = s.colour;
          g.globalAlpha = (1 - f) * 0.88;
          g.beginPath();
          if (world === 'reef') {
            g.arc(u, v, d, 0, tau);
            g.stroke();
            g.beginPath();
            g.arc(u - d * 0.28, v - d * 0.44, d * 0.26, 0, tau);
          } else if (world === 'canyon') {
            g.moveTo(u, v - d * 1.75);
            g.lineTo(u + d * 0.65, v);
            g.lineTo(u, v + d);
            g.lineTo(u - d * 0.65, v);
          } else {
            g.moveTo(u, v - d * 1.4);
            g.quadraticCurveTo(u, v, u + d, v);
            g.quadraticCurveTo(u, v, u, v + d * 1.4);
            g.quadraticCurveTo(u, v, u - d, v);
            g.quadraticCurveTo(u, v, u, v - d * 1.4);
          }
          g.fill();
        }
      }
      g.globalAlpha = 1;
      kick *= Math.exp(-dt / 195);
      bass *= Math.exp(-dt / 340);
      glow *= Math.exp(-dt / 340);
      level *= Math.exp(-dt / 135);
    }
    function start(now: number) {
      stopAt = now + 1280;
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function flare(s: Flare) {
      if (sparks.length >= budget.sparks) sparks.shift();
      sparks.push(s);
      start(s.born);
    }
    function light(x: number, strength: number) {
      const i = Math.round(x * (bands.length - 1));
      for (let k = -2; k <= 2; k++)
        if (i + k >= 0 && i + k < bands.length) {
          bands[i + k] = Math.max(bands[i + k], strength * (1 - Math.abs(k) * 0.33));
        }
    }
    const notes = onNote((n) => {
      if (document.hidden || getState().resting) return;
      const now = performance.now();
      const pitch = n.piano !== undefined ? n.piano / 12 : (((n.step % 8) + 8) % 8) / 7;
      const x = 0.065 + 0.87 * pitch;
      const drum = n.monster === 'boom',
        low = n.monster === 'grumble';
      if (drum) kick = Math.max(kick, n.vel);
      if (low) bass = Math.max(bass, n.vel);
      glow = Math.max(glow, n.vel);
      light(x, n.vel);
      if (n.source !== 'sky' && (now - mostRecent > 33 || n.source === 'live' || drum)) {
        mostRecent = now;
        flare({
          x: drum ? 0.5 : x,
          y: drum || low ? 0.79 : 0.42 - 0.13 * x,
          born: now,
          colour: colours[n.monster],
          power: 0.69 + n.vel * 0.42,
          length: drum ? 630 : 1020,
          wave: drum || low,
        });
      }
      start(now);
    });
    const frames = onFrame((p) => {
      const now = performance.now();
      if (document.hidden || getState().resting) return;
      level = Math.min(1, Math.sqrt(p.level) * 1.48);
      if (level > 0.026) start(now);
      const b = p.playing ? Math.floor(p.beat) : -1;
      if (b === beat) return;
      beat = b;
      if (b < 0) return;
      accent = now;
      const measure = Math.floor(b / getState().project.beatsPerBar);
      if (measure !== bar || b === 0) {
        bar = measure;
        // Larger animals answer the downbeat and a different constellation
        // of fireflies answers the following beats.
        for (const v of visitors.slice(0, 3)) {
          v.animate([{ translate: '0 0' }, { translate: '0 -1.7vh', offset: 0.28 }, { translate: '0 0' }], {
            duration: 460,
          });
        }
      }
      for (let j = 3 + (b % 4); j < visitors.length; j += 4) {
        visitors[j].animate([{ scale: '1' }, { scale: '2.6', offset: 0.2 }, { scale: '1' }], { duration: 500 });
      }
    });
    const touch = (e: PointerEvent) => {
      const target = e.target as Element;
      const moon = target.closest('.moon-hit');
      if (!moon && !target.closest('.stage-sky,.performer,.pod-hit,.world-choice,.wake')) return;
      const now = performance.now();
      if (e.type === 'pointermove' && (!e.buttons || now - lastTouch < 55)) return;
      const r = layer.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = (e.clientX - r.left) / r.width,
        y = (e.clientY - r.top) / r.height;
      if (e.type === 'pointermove' && lastPoint && Math.hypot((lastPoint.x - x) * width, (lastPoint.y - y) * height) < 12)
        return;
      lastTouch = now;
      light(x, 1);
      if (moon || target.closest('.world-choice')) bands.fill(0.98);
      glow = 1;
      lastPoint = {
        x,
        y,
        born: now,
        colour: moon ? '#ffe975' : hues[Math.min(2, Math.max(0, Math.floor(x * 3)))],
        power: moon ? 1.65 : 1,
        length: 1100,
        wave: false,
      };
      flare(lastPoint);
      if (!moon && e.type === 'pointermove') return;
      visitors.slice(0, 3).forEach((v, i) => {
        if (v.getAnimations().some((a) => a.id === 'follow')) return;
        const b = v.getBoundingClientRect();
        if (b.right < 0 || b.left > width) return;
        const dx = (e.clientX - b.left - b.width * 0.5) * 0.7,
          dy = (e.clientY - b.top) * 0.75;
        v.animate(
          [{ translate: '0 0' }, { translate: dx + 'px ' + (dy + i * 8) + 'px', offset: 0.48 }, { translate: '0 0' }],
          { duration: 1330, easing: 'ease-in-out', id: 'follow' },
        );
      });
    };
    app.addEventListener('pointerdown', touch, true);
    app.addEventListener('pointermove', touch, true);
    return () => {
      notes();
      frames();
      bounds.disconnect();
      cancelAnimationFrame(raf);
      app.removeEventListener('pointerdown', touch, true);
      app.removeEventListener('pointermove', touch, true);
      ctx.clearRect(0, 0, width, height);
    };
  }, [world, reduced]);
  return <canvas ref={canvas} className="resonance" aria-hidden="true" />;
});
