// A download from one browser profile must restore in a fresh one. Works on
// production too. No test hooks, existing profiles or real recordings needed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
const errors = [];
const capture = async (p, label) => {
  if (!process.env.SHOTS) return;
  await p.waitForTimeout(300);
  await p.screenshot({ path: process.env.SHOTS + '/' + label + '.png' });
};
const page = async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto(url, { waitUntil: 'networkidle', timeout: 40000 });
  await p.locator('.wake-btn').tap();
  return p;
};
const parent = async (p) => {
  await p.locator('.corner-tr').click();
  const [a, b] = (await p.locator('.quiz label').textContent()).match(/\d+/g).map(Number);
  await p.locator('#quiz-answer').fill(String(a * b));
  await p.locator('.quiz button[type=submit]').tap();
  await p.locator('.ps-head select').selectOption('ps-backup');
  await p.waitForTimeout(260);
};
const action = (p, label) => p.locator('.song-backup').getByRole('button', { name: label, exact: true }).tap();
const choose = async (p, buffer) => {
  const load = p.waitForEvent('filechooser');
  await action(p, 'Restore file');
  await (await load).setFiles({ name: 'music.monster.json', mimeType: 'application/json', buffer });
};
const count = (p) => p.locator('.ps-song').count();
const download = async (p) => {
  await action(p, 'Back up');
  const ready = p.waitForEvent('download');
  await p.locator('.song-backup a[download]').tap();
  const file = await ready;
  assert.match(file.suggestedFilename(), /\.monster\.json$/);
  const bytes = await readFile(await file.path());
  await action(p, 'Done');
  return bytes;
};
try {
  const a = await page();
  await a.locator('.jam-button').tap();
  await a.locator('.t-play[data-playing=true]').tap();
  await parent(a);
  await capture(a, 'backups-phone');
  await a.locator('.ps-song').first().getByText('Copy', { exact: true }).tap();
  await a.locator('.ps-song').nth(1).waitFor();
  await a.locator('.ps-head select').selectOption('ps-backup');
  const backup = await download(a);
  const json = JSON.parse(backup);
  assert.equal(json.data.songs.length, 2);
  assert.ok(json.data.songs.every((p) => p.tracks.some((t) => t.clips[0]?.notes.length)));
  assert.equal(json.data.settings, undefined);
  await a.locator('.backup-field select').selectOption({ index: 1 });
  assert.equal(JSON.parse(await download(a)).data.songs.length, 1);
  await a.close();
  console.log('PASS  Downloaded one editable song and a two-song library with notes');

  const b = await page();
  await parent(b);
  assert.equal(await count(b), 1);
  const bad = JSON.parse(backup);
  bad.data.songs[0].name = 'Damaged';
  await choose(b, Buffer.from(JSON.stringify(bad)));
  assert.match(await b.locator('.song-backup [role=alert]').innerText(), /damaged/);
  assert.equal(await count(b), 1);
  await choose(b, backup);
  await b.locator('.backup-list').waitFor();
  assert.equal(await b.locator('.backup-list li').count(), 2);
  await b.locator('.backup-field select').selectOption({ index: 1 });
  assert.equal(await b.locator('.backup-list li').count(), 1);
  await action(b, 'Cancel');
  assert.equal(await count(b), 1);
  console.log('PASS  A damaged file and a cancelled preview leave the shelf unchanged');

  await choose(b, backup);
  await b.locator('.backup-list').waitFor();
  await capture(b, 'restore-phone');
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [1280, 800],
    [390, 844],
  ]) {
    await b.setViewportSize({ width, height });
    await b.locator('.ps-head select').selectOption('ps-backup');
    await b.waitForTimeout(110);
    const result = await b.locator('.ps-scrim').evaluate((el) => ({
      fit: el.scrollWidth <= el.clientWidth + 1,
      tall: [...el.querySelectorAll('.song-backup button')].every((x) => x.getBoundingClientRect().height >= 44),
    }));
    assert.deepEqual(result, { fit: true, tall: true }, width + 'px ' + JSON.stringify(result));
    if (width === 1280) await capture(b, 'restore-tablet');
  }
  await b.evaluate(() => {
    const real = IDBObjectStore.prototype.add;
    let writes = 0;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === 'projects' && ++writes === 2) {
        IDBObjectStore.prototype.add = real;
        throw new DOMException('Full', 'QuotaExceededError');
      }
      return real.apply(this, args);
    };
  });
  await action(b, 'Restore 2 songs');
  assert.match(await b.locator('.song-backup [role=alert]').innerText(), /unchanged/);
  assert.equal(await count(b), 1);
  await action(b, 'Restore 2 songs');
  await b.locator('.song-backup .backup-summary[role=status]').waitFor();
  assert.equal(await count(b), 3);
  await action(b, 'Done');
  await choose(b, backup);
  await b.locator('.backup-field select').selectOption({ index: 1 });
  await action(b, 'Restore 1 song');
  await b.locator('.song-backup .backup-summary[role=status]').waitFor();
  assert.equal(await count(b), 4);
  assert.match(await b.locator('.ps-song input').first().inputValue(), /restored/);
  await action(b, 'Open song');
  await b.locator('.ps-scrim').waitFor({ state: 'detached' });
  await b.locator('.t-play').tap();
  await b.locator('.t-play[data-playing=true]').tap();
  await b.waitForTimeout(720);
  await b.reload({ waitUntil: 'networkidle', timeout: 30000 });
  await b.locator('.wake-btn').tap();
  await parent(b);
  assert.equal(await count(b), 4);
  assert.equal(await b.locator('.ps-song[data-current=true] input').inputValue(), json.data.songs[0].name + ' (restored)');
  const restored = JSON.parse(await download(b)).data.songs;
  const source = json.data.songs[0];
  const target = restored.find((song) => song.name === source.name + ' (restored)');
  assert.deepEqual(
    target.tracks.map((t) => t.clips),
    source.tracks.map((t) => t.clips),
  );
  assert.notEqual(target.id, source.id);
  assert.deepEqual(errors, []);
  console.log('PASS  Failed batch rolls back, retry and repeated import keep existing music, clips play and survive reload');
} finally {
  await browser.close();
}
