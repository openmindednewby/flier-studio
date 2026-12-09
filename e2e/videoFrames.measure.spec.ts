import { expect, test } from '@playwright/test';

const OUT = process.env.VIDEO_OUT ?? 'video-out';
const RECORD_MS = 300_000;
const POLL_MS = 10_000;

test('download the video flier for frame analysis', async ({ page }) => {
  test.setTimeout(RECORD_MS);
  page.on('console', (m) => { console.log(`[console] ${m.type()} ${m.text()}`); });
  page.on('pageerror', (e) => { console.log(`[pageerror] ${e.message}`); });
  await page.goto('/');
  const choices = { 'video-length': process.env.VIDEO_SECONDS ?? '15', 'video-format': process.env.VIDEO_FORMAT ?? 'mp4', 'video-quality': process.env.VIDEO_QUALITY ?? 'high' };
  for (const [id, value] of Object.entries(choices)) {
    await page.getByTestId(id).selectOption(value);
    await expect(page.getByTestId(id)).toHaveValue(value);
  }
  await expect(page.getByTestId('preview-grid')).toHaveAttribute('data-render', 'done');
  const button = page.getByTestId('download-video-1');
  const download = page.waitForEvent('download', { timeout: RECORD_MS });
  await button.click();
  const poll = setInterval(() => { void button.textContent().then((t) => console.log(`[button] ${t ?? ''}`)); }, POLL_MS);
  const file = await download;
  clearInterval(poll);
  await file.saveAs(`${OUT}/${test.info().project.name}-${file.suggestedFilename()}`);
});
