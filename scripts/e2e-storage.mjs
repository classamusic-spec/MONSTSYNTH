// Run with Vite. A fresh, isolated browser context holds only synthetic data.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(process.argv[2] || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__monster?.getState().ready);
  await page.locator('.wake-btn').tap();
  const save = await page.evaluate(async () => {
    // Use the app's own module instances, including Vite hot-reload timestamps.
    window.loadModule = (path) => import(performance.getEntriesByType('resource')
      .find((r) => new URL(r.name).pathname === path)?.name ?? path);
    const { actions, getState } = window.__monster;
    const p = await window.loadModule('/src/store/persistence.ts');
    const { storageWarning } = await window.loadModule('/src/store/idb.ts');
    const proto = IDBObjectStore.prototype;
    const { put } = proto;
    let count = 0;
    const unsubscribe = p.onSaved(() => count++);
    const project = getState().project;
    try {
      proto.put = function (...args) {
        if (this.name === 'projects') throw new DOMException('Full', 'QuotaExceededError');
        return put.apply(this, args);
      };
      p.scheduleSave({ ...project, name: 'Here for now' });
      await p.flushSave();
      actions.setScreen('songs');
      return [count, (await p.loadProject(project.id)).name, !!storageWarning()];
    } finally {
      proto.put = put;
      unsubscribe();
    }
  });
  assert.deepEqual(save, [0, 'Here for now', true]);
  await page.locator('.storage-warning').waitFor({ timeout: 4000 });
  const roundTrip = await page.evaluate(async () => {
    const { actions, getState } = window.__monster;
    const p = await window.loadModule('/src/store/persistence.ts');
    await p.saveProjectNow(getState().project);
    await p.saveSample('test', new Blob(['sample']));
    actions.setOverlay('parent');
    const proto = IDBObjectStore.prototype;
    const { delete: remove, clear } = proto;
    window.restore = () => { proto.delete = remove; proto.clear = clear; };
    proto.delete = () => { throw new Error('delete failed'); };
    proto.clear = function () {
      if (this.name === 'samples') throw new Error('second clear failed');
      return clear.call(this);
    };
    const sample = await p.loadSample('test');
    return [sample.type, await sample.text()];
  });
  assert.deepEqual(roundTrip, ['audio/wav', 'sample']);
  await page.locator('.storage-warning').waitFor({ state: 'detached', timeout: 3000 });
  console.log('PASS  Quota errors keep edits in memory, suppress saved events and warn until a successful write');
  await page.locator('.ps-song button[aria-label^=Delete]').first().tap({ timeout: 4500 });
  await page.getByText('Yes, delete', { exact: true }).tap();
  await page.getByText(/Could not delete this song/).waitFor({ timeout: 3000 });
  const wipe = async () => {
    await page.getByText(/Delete songs and recordings…/).tap();
    await page.getByText('Delete everything', { exact: true }).tap();
  };
  await wipe();
  await page.getByText(/Could not delete songs and recordings/).waitFor({ timeout: 3000 });
  const stored = () => page.evaluate(async () => {
    const { loadProject, loadSample } = await window.loadModule('/src/store/persistence.ts');
    return [!!(await loadProject(window.__monster.getState().project.id)), !!(await loadSample('test'))];
  });
  assert.deepEqual(await stored(), [true, true]);
  await page.evaluate(() => window.restore());
  await wipe();
  await page.getByText(/Songs and recordings deleted/).waitFor({ timeout: 3000 });
  assert.deepEqual(await stored(), [true, false]); // a fresh, blank song
  console.log('PASS  Parent sees failed deletes, interrupted wipe rolls back and retry removes the sample');
  const result = await page.evaluate(async () => {
    const { saveFile } = await import('/src/studio/export.ts');
    let clicked = 0;
    HTMLAnchorElement.prototype.click = () => clicked++;
    Object.defineProperties(navigator, {
      canShare: { value: () => true },
      share: { value: async () => { throw new DOMException('User cancelled', 'AbortError'); } },
    });
    return [await saveFile(new Blob(['test'], { type: 'audio/wav' }), 'test.wav'), clicked];
  });
  assert.deepEqual(result, ['cancelled', 0]);
  assert.deepEqual(errors, []);
  console.log('PASS  Cancelling Share creates no download');
} finally {
  await browser.close();
}
