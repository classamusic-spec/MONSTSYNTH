// True pitches and their editor lanes must both survive a whole recording.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const load = async () => {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__monster?.getState().ready);
    await page.locator('.wake-btn').tap();
    await page.waitForFunction(() => window.__monster.studio.debug().state === 'running');
    await page.evaluate(() => {
      window.__monster.actions.updateSettings({ hints: false });
      window.notes = [];
      window.__monster.bus.onNote((n) => window.notes.push(n));
    });
  };
  await load();
  const keys = page.locator('.keys .key');
  const toggle = page.locator('.layout-switch');
  assert.equal(await keys.count(), 8);
  await toggle.tap();
  assert.equal(await keys.count(), 13);
  assert.equal(await page.locator('.keys [data-raised=true]').count(), 5);
  for (let i = 0; i < 13; i++) {
    const r = await keys.nth(i).boundingBox();
    const raised = (await keys.nth(i).getAttribute('data-raised')) === 'true';
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height * (raised ? 0.45 : 0.83));
  }
  assert.deepEqual(
    await page.evaluate(() => window.notes.filter((n) => n.source === 'live').map((n) => n.piano)),
    Array.from({ length: 13 }, (_, i) => i),
  );
  await page.waitForFunction(() => window.__monster.studio.debug().live === 0);
  await page.evaluate(() => window.__monster.studio.toggleRecord());
  await page.keyboard.down('a');
  await page.keyboard.down('w');
  await page.keyboard.down('k');
  await page.waitForTimeout(220);
  for (const k of ['a', 'w', 'k']) await page.keyboard.up(k);
  await page.evaluate(() => window.__monster.studio.stop());
  const pitches = () =>
    page.evaluate(() => window.__monster.getState().project.tracks[0].clips.flatMap((c) => c.notes.map((n) => n.piano)));
  assert.deepEqual(await pitches(), [0, 1, 12]);
  await toggle.tap();
  assert.equal(await keys.count(), 8);
  await toggle.tap();
  await page.waitForTimeout(880);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monster?.getState().ready);
  await page.locator('.wake-btn').tap();
  assert.deepEqual(await pitches(), [0, 1, 12]);
  assert.equal(await keys.count(), 13);
  await page.evaluate(() => {
    const m = window.__monster;
    window.played = [];
    m.bus.onNote((n) => {
      if (n.source === 'loop') window.played.push(n.piano);
    });
    m.studio.play();
  });
  await page.waitForFunction(() => window.played.length >= 3, null, { timeout: 7500 });
  assert.deepEqual(await page.evaluate(() => window.played.slice(0, 3).sort((a, b) => a - b)), [0, 1, 12]);
  await page.evaluate(() => window.__monster.studio.stop());
  // The quick flip on Piano keeps the current instrument. Beats in the global
  // navigation is still the shortcut to Boom's drum grid.
  const flip = page.locator('.surface-flip');
  const roll = page.locator('.step-grid[data-layout="piano"]');
  const head = (pitch) => roll.locator(`.bead-head[data-step="${pitch}"]`);
  const cell = (pitch, col) => roll.locator(`.bead-spot[data-step="${pitch}"][data-col="${col}"]`);
  const selected = (pitch) => roll.locator(`.bead-spot[data-step="${pitch}"][aria-selected="true"]`);
  const range = (label) => page.locator(`.roll-range [data-range="${label}"]`);
  assert.equal(await flip.getAttribute('aria-label'), 'Open piano roll');
  await flip.tap();
  await roll.waitFor();
  assert.equal(await roll.locator('.bead-band').count(), 13);
  assert.equal(await roll.locator('[data-raised="true"]').count(), 5);
  for (const p of [0, 1, 12]) assert.equal(await selected(p).count(), 1);
  await page.evaluate(() => {
    const m = window.__monster;
    m.studio.stop();
    window.rollNotes = [];
    m.bus.onNote((v) => window.rollNotes.push(v));
  });
  for (let pitch = 0; pitch < 13; pitch++) await head(pitch).tap();
  const auditioned = () => page.evaluate(() => window.rollNotes.filter((n) => n.source === 'live').map((n) => n.piano));
  assert.deepEqual(await auditioned(), Array.from({ length: 13 }, (_, i) => i));
  assert.deepEqual(await pitches(), [0, 1, 12]);

  // The return control is visible even on an upright phone. Switching to
  // pads must leave the detailed editor accessible for existing recordings.
  await flip.tap();
  assert.equal(await keys.count(), 13);
  await toggle.tap();
  assert.equal(await keys.count(), 8);
  await flip.tap();
  await roll.waitFor();
  assert.equal(await roll.locator('.bead-band').count(), 13);
  await flip.tap();
  await toggle.tap();
  await flip.tap();
  await roll.waitFor();
  await page.evaluate(() => window.__monster.studio.stop());
  const undo = page.locator('.transport [aria-label="Undo"]:visible').first();
  await selected(1).tap();
  assert.deepEqual(await pitches(), [0, 12]);
  await undo.tap();
  assert.deepEqual(await pitches(), [0, 1, 12]);
  await range('Low').tap();
  assert.equal(await roll.locator('.bead-head').count(), 7);
  // A vertical drag across semitones keeps the note and changes its pitch.
  // Only the touched pitch moves, even when two keys share one legacy pad.
  await cell(0, 4).tap();
  await cell(1, 4).tap();
  assert.deepEqual(await pitches(), [0, 1, 12, 0, 1]);
  const chord = () => page.evaluate(() => window.__monster.getState().project.tracks[0].clips[0].notes.filter((n) => n.beat === 4));
  const before = await chord();
  const start = await cell(1, 4).boundingBox();
  const end = await cell(5, 4).boundingBox();
  const x = start.x + start.width / 2;
  await page.mouse.move(x, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, end.y + end.height / 2, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(120);
  assert.deepEqual((await chord()).map((n) => n.piano), [0, 5]);
  assert.equal((await chord())[1].id, before[1].id);
  assert.equal((await auditioned()).at(-1), 5);
  await undo.tap();
  assert.deepEqual(await chord(), before);
  await range('High').tap();
  await cell(12, 4).tap();
  assert.deepEqual((await chord()).map((n) => n.piano), [0, 1, 12]);
  await page.evaluate(() => { window.rollNotes = []; });
  await roll.locator('.ruler-slot[data-col="4"]').tap();
  assert.deepEqual((await auditioned()).sort((a, b) => a - b), [0, 1, 12]);
  await range('All').tap();
  await cell(4, 3).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  assert.equal(await cell(5, 3).getAttribute('aria-selected'), 'true');
  await undo.tap();
  assert.equal(await cell(5, 3).getAttribute('aria-selected'), 'false');
  await page.evaluate(() => {
    window.rollNotes = [];
    window.__monster.studio.play();
  });
  await page.waitForFunction(() => window.rollNotes.filter((n) => n.source === 'loop').length >= 6, null, { timeout: 7500 });
  const played = await page.evaluate(() => window.rollNotes.filter((n) => n.source === 'loop').map((n) => n.piano).slice(0, 6));
  assert.deepEqual(played.sort((a, b) => a - b), [0, 0, 1, 1, 12, 12]);
  await page.evaluate(() => window.__monster.studio.stop());
  for (const [width, height] of [[320, 568], [568, 320], [667, 375], [844, 390], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(180);
    const checkLayout = () => roll.evaluate((grid) => {
      const box = grid.getBoundingClientRect();
      const cells = Array.from(grid.querySelectorAll('.bead-head,.bead-spot'));
      return {
        fits: cells.every((c) => {
          const r = c.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight && r.left >= box.left - 1 && r.right <= box.right + 1 &&
            c.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }),
        height: Math.min(...cells.map((c) => c.getBoundingClientRect().height)),
      };
    });
    const clear = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('.add-seat,.jam-button,.surface-flip,.roll-range button')).every((button) => {
        const r = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    });
    assert.ok(clear, `every stage and range control reachable at ${width}×${height}`);
    assert.ok((await checkLayout()).fits, `all pitch targets reachable at ${width}×${height}`);
    await range('High').tap();
    const layout = await checkLayout();
    assert.ok(layout.fits && layout.height >= 24, `expanded targets at ${width}×${height}: ${JSON.stringify(layout)}`);
    await range('All').tap();
  }
  await page.locator('.dock-btn[data-screen="beats"]').tap();
  await page.locator('.step-grid[data-lane="drums"]').waitFor();
  assert.equal(await roll.count(), 0);
  await page.locator('.dock-btn[data-screen="lab"]').tap();
  await page.locator('.pod[data-monster=bloop] .pod-hit').tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('.pod[data-monster=boom] .pod-hit').tap();
  assert.equal(await toggle.count(), 0);
  await page.locator('.pod[data-monster=bloop] .pod-hit').tap();
  assert.equal(await keys.count(), 13);
  await page.locator('.moon-hit').dispatchEvent('pointerdown', { bubbles: true });
  await page.waitForFunction(() => document.querySelectorAll('.pod[data-trick]').length === 4);
  await page.waitForFunction(() => !window.__monster.studio.debug().live);
  assert.deepEqual(errors, []);
  console.log('PASS 13 pitches, piano roll touch and keyboard editing, range zoom, chords, undo, recording, playback, persistence, drums and ensemble trick');
} finally {
  await browser.close();
}
