import { atRule, type Plugin, type Rule } from 'postcss';

// Safari 15 accepts a declaration containing var(), then discards it at
// computed-value time if a function or unit is unknown. A preceding fallback
// is lost in that case. Generate a guarded override next to the original so
// later media queries, specificity and custom-property inheritance still win.
const unit = /(-?(?:\d*\.)?\d+)cq(w|h|min)\b/g;
const mix = /color-mix\(in srgb,\s*(var\([^)]+\)|white)\s*(?:(\d+)%|var\(--tint\))?,\s*(var\([^)]+\)|#[0-9a-f]+|white|black|transparent)(?:\s+(\d+)%)?\)/gi;

function palette(value: string) {
  // Keep the dominant palette stop for plastic, outlines and foregrounds.
  // Subtle translucent glows must remain translucent on the dark stage.
  return value.replace(mix, (_, a, left, b, right) => {
    const weight = left != null ? Number(left) : right != null ? 100 - Number(right) : 7;
    if (b === 'transparent' && weight < 50) {
      return weight ? 'rgba(190,180,255,' + weight / 100 + ')' : 'transparent';
    }
    return weight >= 50 ? a : b;
  });
}

function lengths(value: string) {
  return value.replace(unit, 'calc($1 * var(--ms-cq$2, 1v$2))');
}

function override(rule: Rule, test: string, transform: (value: string) => string) {
  const copy = rule.clone({ nodes: [] });
  for (const child of rule.nodes) {
    if (child.type !== 'decl') continue;
    const value = transform(child.value);
    if (value !== child.value) copy.append(child.clone({ value }));
  }
  if (copy.nodes.length) {
    rule.after(atRule({ name: 'supports', params: 'not (' + test + ')' }).append(copy));
  }
}

export const tabletCss: Plugin = {
  postcssPlugin: 'monster-tablet-css',
  Once(root) {
    const rules: Rule[] = [];
    root.walkRules((rule) => {
      // Size-specific alternatives live in tablet.css. Decorative keyframes
      // can drop their shadow independently without dropping the motion.
      const parent = rule.parent;
      if (parent?.type === 'atrule' && /container|keyframes/.test(parent.name)) return;
      rules.push(rule);
    });
    for (const rule of rules) {
      override(rule, 'container-type: inline-size', lengths);
      override(rule, 'color: color-mix(in srgb, red, blue)', palette);
    }
  },
};
