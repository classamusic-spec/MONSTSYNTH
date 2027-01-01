import { describe, expect, it } from 'vitest';
import postcss from 'postcss';
import { tabletCss } from '../scripts/tabletCss';

const transform = (css: string) => postcss([tabletCss]).process(css, { from: undefined }).css;

describe('Safari 15 styles', () => {
  it('keeps the original rules and overrides unsupported values in the same media context', () => {
    const original = '.key { width: min(32cqw, 9.5cqh); left: -1.5cqmin; display: block; }';
    const output = transform('@media (orientation: portrait) { ' + original + ' .key { left: 0; } }');
    expect(output).toContain(original);
    expect(output).toContain('min(calc(32 * var(--ms-cqw, 1vw)), calc(9.5 * var(--ms-cqh, 1vh)))');
    expect(output).toContain('calc(-1.5 * var(--ms-cqmin, 1vmin))');
    expect(output.indexOf('@supports not (container-type')).toBeGreaterThan(output.indexOf(original));
    expect(output.indexOf('left: 0')).toBeGreaterThan(output.indexOf('--ms-cqmin'));
    expect(output.match(/display: block/g)).toHaveLength(1);
  });

  it('preserves palette variables and transparent stops without computed color mixing', () => {
    const output = transform(`.key {
      --ink: color-mix(in srgb, var(--k) 28%, #09072c);
      background: linear-gradient(color-mix(in srgb, white 25%, var(--k)), color-mix(in srgb, var(--k) 0%, transparent));
      color: color-mix(in srgb, var(--glow, #ffd84d) 60%, transparent);
    }`);
    const overrides = output.split('@supports not (color: color-mix(in srgb, red, blue))')[1];
    expect(overrides).toContain('--ink: #09072c');
    expect(overrides).toContain('linear-gradient(var(--k), transparent)');
    expect(overrides).toContain('color: var(--glow, #ffd84d)');
  });

  it('leaves native container queries and keyframe syntax intact', () => {
    const source = '@container (max-width: 40px) { .key { top: 15cqh } } @keyframes beat { to { color: color-mix(in srgb, var(--k) 65%, white) } }';
    expect(transform(source)).toBe(source);
  });
});
