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
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('.pod[data-monster=boom] .pod-hit').tap();
  assert.equal(await toggle.count(), 0);
  await page.locator('.pod[data-monster=bloop] .pod-hit').tap();
  assert.equal(await keys.count(), 13);
  await page.locator('.moon-hit').dispatchEvent('pointerdown', { bubbles: true });
  await page.waitForFunction(() => document.querySelectorAll('.pod[data-trick]').length === 4);
  await page.waitForFunction(() => !window.__monster.studio.debug().live);
  assert.deepEqual(errors, []);
  console.log('PASS 13 pitches, raised hit targets, chord recording, playback, persistence, drums and ensemble trick');
} finally {
  await browser.close();
}
