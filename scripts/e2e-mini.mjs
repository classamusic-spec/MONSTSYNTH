// Run against a production preview. Exercise the no-container-query path
// on both engines. This simulates missing CSS features, not A8 hardware.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await (process.env.CHROMIUM ? chromium : webkit).launch();
const landscape = { width: 1024, height: 768 };
const portrait = { width: 768, height: 1024 };
try {
  const page = await browser.newPage({
    viewport: landscape, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block',
  });
  const errors = [];
  const $ = (selector) => page.locator(selector);
  // Glissando and swipe surfaces handle gestures on the shared parent.
  const tapCentre = async locator => {
    await locator.waitFor();
    const r = await locator.boundingBox();
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  };
  const dock = (screen) => $('.dock-btn[data-screen=' + screen + ']').tap();
  const snap = async (name) => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(400);
    await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', scale: 'css' });
  };
  page.setDefaultTimeout(9500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400 || /\/renderBand-/.test(r.url())) errors.push(r.url());
  });
  await page.addInitScript(() => {
    const supports = CSS.supports.bind(CSS);
    CSS.supports = (...args) => !/container-type|color-mix|cq(w|h|min)/.test(args.join(' ')) && supports(...args);
  });
  await page.route('**/*.css*', async route => {
    const response = await route.fetch();
    const body = (await response.text())
      .replaceAll('container-type', 'unused-container')
      .replaceAll('color-mix(', 'unused-mix(')
      .replace(/@container\b/g, '@unused-container')
      .replace(/(\d)cq(w|h|min)\b/g, '$1unused$2');
    await route.fulfill({ response, body, contentType: 'text/css' });
  });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
  await $('.wake-btn').waitFor();
  assert.equal(await $('.performer .portrait-idle').count(), 6);
  assert.equal(await $('.live-band').count(), 0);
  await snap('splash');
  await $('.wake-btn').tap();
  await $('.keys .key').first().waitFor();
  await snap('lab');
  await tapCentre($('.keys .key').first());
  await $('.patch-open').tap();
  await $('.sound-card').first().waitFor();
  await snap('instruments');
  await $('.sound-done').tap();
  await $('.layout-switch').tap();
  await $('.keys[data-layout=piano]').waitFor();
  for (const viewport of [landscape, { width: 1024, height: 650 }, portrait, { width: 768, height: 920 }]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(() => {
      const key = document.querySelector('.keys .key');
      return key && Math.abs(parseFloat(key.style.getPropertyValue('--ms-cqh')) * 100 - key.clientHeight) < 2;
    });
    const keys = await $('.keys .key').evaluateAll(nodes => nodes.map(el => {
      const style = getComputedStyle(el);
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, raised: el.dataset.raised === 'true', painted: style.backgroundImage !== 'none' && style.boxShadow !== 'none' };
    }));
    assert.equal(keys.length, 13);
    for (const k of keys) {
      assert.ok(k.width >= 36 && k.height >= 44 && k.x >= 0 && k.x + k.width <= viewport.width && k.y + k.height <= viewport.height && k.painted, JSON.stringify(k));
    }
    await snap('piano-' + viewport.height);
    const labels = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B', 'C'];
    for (const [i, k] of keys.entries()) {
      await page.touchscreen.tap(k.x + k.width / 2, k.y + k.height * (k.raised ? 0.45 : 0.83));
      await page.waitForFunction(label => document.querySelector('.note-readout')?.textContent === label, labels[i]);
    }
    console.log('PASS keyboard and touch', viewport);
  }
  await $('.surface-flip[aria-label="Open piano roll"]').tap();
  await $('[data-grid-row][data-piano]').first().waitFor();
  assert.equal(await $('[data-grid-row][data-piano]').count(), 13);
  const note = $('.bead-spot[data-step="1"][data-col="0"]');
  await note.tap();
  assert.equal(await note.getAttribute('aria-selected'), 'true');
  await snap('roll');
  await $('.t-play[data-playing=true]').tap();
  await dock('blocks');
  const active = $('.block[data-on=true]');
  await active.first().waitFor();
  const before = await active.count();
  await tapCentre(active.first());
  assert.equal(await active.count(), before - 1);
  await snap('blocks');
  await dock('paint');
  await $('.paint-canvas').tap();
  await snap('paint');
  assert.equal(await $('.paint-canvas canvas').evaluateAll(nodes =>
    nodes.length === 3 && nodes.every(el => el.width <= Math.ceil(el.clientWidth * 1.25))), true);
  await dock('learn');
  await $('.lesson-card').first().waitFor();
  await snap('learn');
  await $('.ear-launch').tap();
  await $('.ear-game[data-phase=answer]').waitFor();
  await $('.ear-controls [aria-pressed]').tap();
  await snap('ear-game');
  assert.ok((await $('.ear-pitch').first().boundingBox()).width > 32);
  await page.getByRole('button', { name: 'Other songs' }).tap();
  await $('.lesson-card').filter({ hasText: 'Robo Bounce' }).tap();
  await $('.lesson').waitFor();
  await snap('lesson');
  await page.getByRole('button', { name: 'Other songs' }).tap();
  await dock('songs');
  await $('.song-demo').first().waitFor();
  assert.equal(await $('.song-demo').count(), 9);
  await $('.song-demo').last().scrollIntoViewIfNeeded();
  await snap('albums');
  await page.setViewportSize({ width: 1024, height: 650 });
  await $('.song-beat').tap();
  const drum = $('.step-grid .stone[data-pad="0"][data-col="0"]');
  await tapCentre(drum);
  await $('.t-play[data-playing=true]').waitFor();
  assert.equal(await drum.getAttribute('data-state'), 'one');
  await snap('beat');
  await $('.t-play[data-playing=true]').tap();
  assert.deepEqual(errors, []);
  console.log('PASS lightweight splash, piano roll, playback, blocks, paint, Learn, albums and beat');
} finally {
  await browser.close();
}
