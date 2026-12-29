import type { MonsterKind } from '../../model/types';
import { isReducedMotion } from '../hooks/useCaps';

// The token is an edge, not a persistent state. Never store a gesture in a
// song, or synthesize a note just to play an animation.
const phrases: Record<MonsterKind, string[]> = {
  bloop: ['none', 'scale(1.12,.83)', 'translateY(-12%) scale(.9,1.14)', 'scale(1.06,.95)', 'none'],
  boom: ['none', 'rotate(-10deg)', 'rotate(11deg)', 'rotate(-9deg)', 'scale(1.12,.85)', 'none'],
  grumble: ['none', 'translateY(3%) scale(1.07,.9)', 'scale(.97,1.08) rotate(7deg)', 'rotate(-5deg)', 'none'],
  spark: ['rotate(0deg)', 'translateY(-7%) rotate(175deg)', 'rotate(360deg)'],
  puff: ['none', 'translateY(-7%) scale(1.09)', 'translateY(-6%) rotate(7deg)', 'rotate(-4deg)', 'none'],
  mimic: ['none', 'rotate(14deg)', 'rotate(-12deg)', 'rotate(8deg)', 'rotate(-5deg)', 'none'],
};

export function trick(actor: HTMLElement | null) {
  if (!actor || actor.dataset.sleeping === 'true' || isReducedMotion()) return;
  actor.dataset.trick = String(1 + Number(actor.dataset.trick ?? 0));
  if (actor.closest('[data-live]')) return;
  const pose = actor.querySelector<SVGGElement>('.portrait-poses');
  const kind = (actor.dataset.monster || actor.dataset.kind) as MonsterKind;
  if (!pose || !phrases[kind] || pose.getAnimations().some((a) => a.id === 'encore')) return;
  pose.animate(
    { transform: phrases[kind] },
    { duration: kind === 'grumble' ? 1380 : 970, easing: 'ease-in-out', id: 'encore' },
  );
}

export function wave(stage: HTMLElement) {
  stage.querySelectorAll<HTMLElement>('.pod,.performer').forEach((el, i) => {
    setTimeout(() => {
      if (el.isConnected) trick(el);
    }, i * 95);
  });
}
