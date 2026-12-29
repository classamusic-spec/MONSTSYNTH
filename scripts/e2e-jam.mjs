// Run against the Vite dev server. This context uses its own storage and a synthetic microphone.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1160, height: 820 }, hasTouch: true, permissions: ['microphone'] });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const ready = () => page.waitForFunction(() => window.__monster?.getState().ready);
  const state = () =>
    page.evaluate(() => {
      const { getState, studio } = window.__monster;
      const s = getState();
      const tracks = s.project.tracks;
      return {
        tracks,
        lead: tracks.find((t) => t.id === s.selectedTrackId).monster,
        loops: tracks.filter((t) => t.clips.find((c) => c.id === t.activeClipId)?.notes.length).map((t) => t.monster),
        rows: Object.values(s.project.arrangement.rows).filter((row) => row.some(Boolean)).length,
        history: s.past.length,
        playing: s.transport.playing,
        beat: studio.debug().beat,
      };
    });
  await page.goto(process.argv[2] || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await ready();
  await page.locator('.wake').tap();
  await page.waitForFunction(() => window.__monster.getState().awake);

  // The idle frame loop must wake for a live note even without pressing Play.
  const quiet = () => [...document.querySelector('.level-display polyline').points].every((pt) => Math.abs(pt.y - 20) < 0.35);
  await page.waitForTimeout(1200);
  await page.waitForFunction(quiet, null, { timeout: 8000 });
  await page.keyboard.down('a');
  await page.waitForFunction(() => [...document.querySelector('.level-display polyline').points].some((pt) => Math.abs(pt.y - 20) > 1));
  await page.keyboard.up('a');
  await page.waitForFunction(quiet, null, { timeout: 8000 });
  assert.equal((await state()).playing, false);
  console.log('PASS  Live keys wake the meter and its trace returns to silence');

  const record = page.locator('.t-rec');
  const jam = page.locator('.jam-button');
  await record.tap();
  assert.ok(await jam.isDisabled());
  assert.equal(await page.evaluate(() => window.__monster.studio.jam()), null);
  await record.tap();
  await jam.tap();
  await page.waitForFunction(() => window.__monster.studio.debug().level > 0.001);
  const band = await state();
  assert.equal(band.playing, true);
  assert.equal(band.lead, 'bloop');
  assert.deepEqual(band.loops, ['boom', 'grumble']);
  assert.equal(band.rows, 2);
  assert.equal(band.history, 1);
  assert.match(await page.locator('.bubble').innerText(), /Boom & Grumble/);
  await page.waitForTimeout(350);
  const beat = (await state()).beat;
  await jam.tap();
  const again = await state();
  assert.deepEqual(again.tracks, band.tracks);
  assert.equal(again.history, 1);
  assert.ok(again.beat >= beat);
  console.log('PASS  Jam is audible and repeat taps preserve the groove and the clock');

  await record.tap();
  assert.ok(await jam.isDisabled());
  await page.keyboard.press('a');
  assert.equal(await page.evaluate(() => window.__monster.studio.jam()), null);
  await record.tap();
  assert.deepEqual((await state()).loops, ['bloop', 'boom', 'grumble']);
  await page.evaluate(() => window.__monster.studio.undo());
  assert.deepEqual((await state()).tracks, band.tracks);
  await page.evaluate(() => window.__monster.studio.undo());
  const empty = await state();
  assert.deepEqual(empty.loops, []);
  assert.equal(empty.rows, 0);
  assert.equal(empty.playing, false);
  await page.evaluate(() => window.__monster.studio.redo());
  await jam.tap();
  assert.equal((await state()).playing, true);
  assert.deepEqual((await state()).tracks, band.tracks);
  console.log('PASS  A live take and its backing are independent undo steps');

  const mic = await page.evaluate(async () => {
    const { studio, actions } = window.__monster;
    studio.stop();
    actions.updateSettings({ micAllowed: true });
    const opening = studio.startVoiceRecording();
    const blocked = studio.jam() === null;
    return blocked && (await opening) && studio.micBusy;
  });
  assert.ok(mic);
  await jam.tap();
  assert.equal((await state()).playing, false);
  await page.evaluate(() => window.__monster.studio.cancelVoiceRecording());
  await page.waitForTimeout(750);
  await page.reload({ waitUntil: 'networkidle' });
  await ready();
  assert.deepEqual((await state()).tracks, band.tracks);
  console.log('PASS  Jam protects Mimic recordings and survives an autosave and reload');

  // A failed write can coexist with successful reads of the old value.
  const fallback = await page.evaluate(async () => {
    const db = await import('/src/store/idb.ts');
    const keys = async () => (await db.idbKeys('kv')).filter((key) => key.startsWith('test-')).sort();
    await db.idbPut('kv', 'test-song', 1);
    const proto = IDBObjectStore.prototype;
    const { put, delete: remove } = proto;
    const fail = () => { throw new DOMException('Test quota', 'QuotaExceededError'); };
    const result = {};
    try {
      proto.put = proto.delete = fail;
      await db.idbPut('kv', 'test-song', 2);
      await db.idbPut('kv', 'test-new', 1);
      result.updated = await db.idbGet('kv', 'test-song');
      result.all = await keys();
      await db.idbDelete('kv', 'test-song');
      result.removed = (await db.idbGet('kv', 'test-song')) === undefined;
      result.remaining = await keys();
      result.safeToClean = db.storageReliable();
    } finally {
      proto.put = put;
      proto.delete = remove;
    }
    await db.idbPut('kv', 'test-song', 3);
    await db.idbDelete('kv', 'test-new');
    result.recovered = await db.idbGet('kv', 'test-song');
    result.saved = await keys();
    return result;
  });
  assert.deepEqual(fallback, {
    updated: 2, all: ['test-new', 'test-song'], removed: true, remaining: ['test-new'],
    safeToClean: false, recovered: 3, saved: ['test-song'],
  });
  console.log('PASS  Storage fallback preserves the latest song version and shelf until writes recover');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
