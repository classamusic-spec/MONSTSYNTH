// Browsers with native container units do no extra work. Older iPads get
// the same measurements from the content box when a control mounts, resizes
// or rotates. Never read layout in a pointer, animation or audio callback.
const containers = [
  '.stage .pod-hit', '.pod .monster-wrap', '.lab .key',
  '.lesson-shelf', '.song-shelf', '.song-new-art', '.portrait', '.song-demo .album-stage',
  '.stone', '.bead-spot', '.row-key', '.row-head', '.block', '.blocks-empty',
  '.paint', '.paint-canvas', '.ear-staff',
].join(',');

export function installTabletLayout(root: HTMLElement) {
  if (CSS.supports('container-type', 'inline-size') || typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(entries => {
    for (const { target, contentRect: { width, height } } of entries) {
      if (!(target instanceof HTMLElement) || !width || !height) continue;
      const { style } = target;
      style.setProperty('--ms-cqw', width / 100 + 'px');
      style.setProperty('--ms-cqh', height / 100 + 'px');
      style.setProperty('--ms-cqmin', Math.min(width, height) / 100 + 'px');
      if (target.matches('.key')) {
        target.toggleAttribute('data-short', height <= (target.dataset.raised === 'true' ? 64 : 152));
      } else if (target.matches('.row-head')) {
        target.toggleAttribute('data-short', height <= 79 || width <= 66);
      } else if (target.matches('.stone')) {
        target.toggleAttribute('data-short', height <= 54);
      }
    }
  });

  function visit(node: Node, added: boolean) {
    if (!(node instanceof HTMLElement)) return;
    const watch = (el: Element) => added ? observer.observe(el) : observer.unobserve(el);
    // Once detached, a control may no longer match a scoped selector.
    if (!added || node.matches(containers)) watch(node);
    if (node.childElementCount) node.querySelectorAll(added ? containers : '[style*="--ms-cqw"]').forEach(watch);
  }

  const mounts = new MutationObserver(records => {
    for (const record of records) {
      record.removedNodes.forEach(node => visit(node, false));
      record.addedNodes.forEach(node => visit(node, true));
    }
  });
  mounts.observe(root, { childList: true, subtree: true });
  if (import.meta.hot) import.meta.hot.dispose(() => {
    observer.disconnect();
    mounts.disconnect();
  });
}
