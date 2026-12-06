import { expect, test } from '@playwright/test';
import { Panel, openPanel } from './panel';
import { seedPreset } from './seedPreset';

test.beforeEach(async ({ page }) => { await seedPreset(page); });

const SAVE_MS = 1000;
const KEEP = 50;
const TITLE = 'Draft check title';

test.describe('drafts on this device (AC-21, AC-22, AC-23)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await openPanel(page, Panel.Drafts);
    await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(1);
  });

  test('a change saves a new draft within 1 s, a reload keeps it, and Restore brings an older one back', async ({ page }) => {
    const original = await page.getByTestId('field-title').inputValue();
    const rows = page.getByTestId('drafts-list').getByRole('listitem');

    await openPanel(page, Panel.Form);
    await page.getByTestId('field-title').fill(TITLE);
    await openPanel(page, Panel.Drafts);

    await expect(rows).toHaveCount(2, { timeout: SAVE_MS });
    await expect(rows.first().getByRole('img')).toBeVisible();
    await expect(rows.first()).toContainText('4 fliers');
    await page.reload();
    await expect(page.getByTestId('field-title')).toHaveValue(TITLE);
    await openPanel(page, Panel.Drafts);
    await page.getByTestId('draft-restore-2').click();
    await expect(page.getByTestId('field-title')).toHaveValue(original);
  });

  test('a field edit, a theme change, another field and three quick edits each save a draft listed under All', async ({ page }) => {
    const theme = page.getByTestId('pick-theme');
    const otherTheme = await theme.locator('option:not(:checked)').first().getAttribute('value');
    const all = page.getByTestId('drafts-all');

    await openPanel(page, Panel.Form);
    await page.getByTestId('field-title').fill(TITLE);
    await expect(all).toHaveText('All (2)', { timeout: SAVE_MS });
    await openPanel(page, Panel.All);
    await theme.selectOption(otherTheme ?? '');
    await expect(all).toHaveText('All (3)', { timeout: SAVE_MS });
    await openPanel(page, Panel.Form);
    await page.getByTestId('field-footer').fill(TITLE);
    await expect(all).toHaveText('All (4)', { timeout: SAVE_MS });
    for (const n of [1, 2, 3]) {
      await page.getByTestId('field-title').fill(`${TITLE} ${String(n)}`);
      await expect(all).toHaveText(`All (${String(4 + n)})`, { timeout: SAVE_MS });
    }

    await page.reload();
    await openPanel(page, Panel.Drafts);

    await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(7);
  });

  test('a starred draft shows under Favourites and stays starred after a reload', async ({ page }) => {
    await openPanel(page, Panel.Form);
    await page.getByTestId('field-title').fill(TITLE);
    await openPanel(page, Panel.Drafts);
    await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(2, { timeout: SAVE_MS });

    await page.getByTestId('draft-star-2').click();

    await expect(page.getByTestId('draft-star-2')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('drafts-favourites').click();
    await expect(page.getByTestId('drafts-favourites')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(1);
    await page.reload();
    await expect(page.getByTestId('drafts-favourites')).toHaveText('Favourites (1)');
  });

  test('unstarred drafts stop at the last 50 and a starred one is never pruned', async ({ page }) => {
    test.setTimeout(120_000);
    await page.getByTestId('draft-star-1').click();
    await openPanel(page, Panel.Form);
    for (let i = 1; i <= KEEP + 2; i++) {
      await page.getByTestId('field-title').fill(`${TITLE} ${String(i)}`);
      await expect(page.getByTestId('drafts-all')).toHaveText(`All (${String(Math.min(i, KEEP) + 1)})`, { timeout: 2 * SAVE_MS });
    }
    await openPanel(page, Panel.Drafts);

    await page.getByTestId('drafts-favourites').click();

    await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(1);
  });
});

test('when storage is full the change is kept and the page says the draft was not saved', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.add = function full(): IDBRequest {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto('/');
  await expect(page.getByTestId('preview-grid')).toHaveAttribute('data-render', 'done');

  await page.getByTestId('field-title').fill(TITLE);

  await expect(page.getByTestId('status')).toContainText('Storage on this device is full');
  await page.reload();
  await expect(page.getByTestId('field-title')).toHaveValue(TITLE);
});

test('without IndexedDB the app still renders and edits the fliers, with no drafts', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: null, configurable: true });
  });
  await page.goto('/');
  await expect(page.getByTestId('preview-grid')).toHaveAttribute('data-render', 'done');

  await page.getByTestId('field-title').fill(TITLE);

  await expect(page.getByTestId('field-title')).toHaveValue(TITLE);
  await openPanel(page, Panel.Drafts);
  await expect(page.getByTestId('drafts-empty')).toBeVisible();
});

test('when a star cannot be saved the page says so', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function broken(): IDBRequest {
      throw new DOMException('broken', 'InvalidStateError');
    };
  });
  await page.goto('/');
  await openPanel(page, Panel.Drafts);
  await expect(page.getByTestId('drafts-list').getByRole('listitem')).toHaveCount(1);

  await page.getByTestId('draft-star-1').click();

  await expect(page.getByTestId('status')).toContainText('The star could not be saved');
});
