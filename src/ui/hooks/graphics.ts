// Safari 15 on the iPad mini 4 can advertise WebGL 2 despite its limited GPU.
// Tie the portrait path to the same capability the stage effects depend on.
export const lightweightGraphics = typeof CSS === 'undefined' || !CSS.supports?.('container-type', 'inline-size');

// A short fixed travel distance on older WebKit avoids measuring the stage
// during a burst of notes. Newer browsers scale with the monster's drawing.
export function monsterDistance(amount: number) {
  return amount.toFixed(1) + (lightweightGraphics ? 'px' : 'cqmin');
}
