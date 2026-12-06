import { expect, test, type Page } from '@playwright/test';
import { FACE, outlinesNow, rendered } from './fontRolesShared';
import { Panel, openPanel } from './panel';
import { seedPreset } from './seedPreset';

const STEPS = 6;

async function drawnPx(page: Page, host: string): Promise<number> {
  return parseInt((await page.getByTestId(host).getByTestId('style-drawn').textContent()) ?? '0', 10);
}

test.describe('Width per text (AC-46)', () => {
  test.beforeEach(async ({ page }) => {
    await seedPreset(page);
    await page.goto('/');
    await rendered(page);
    await openPanel(page, Panel.All);
  });

  test('D44: widening the venue never draws its set size smaller', async ({ page }) => {
    await page.getByTestId('role-venue').click();
    const editor = page.getByTestId('role-editor');
    for (let i = 0; i < STEPS; i += 1) await editor.getByTestId('style-larger').click();
    await rendered(page);
    const capped = await drawnPx(page, 'role-editor');

    for (let i = 0; i < STEPS; i += 1) await editor.getByTestId('style-wider').click();
    await rendered(page);

    expect(await drawnPx(page, 'role-editor')).toBeGreaterThanOrEqual(capped);
  });

  test('AC-46: the flier Style panel has a width step and Reset restores the theme width', async ({ page }) => {
    await openPanel(page, Panel.Form);
    await page.getByTestId('style-venue').click();
    const panel = page.getByTestId('style-panel');
    await panel.getByTestId('style-wider').click();
    await expect(panel.getByTestId('style-width')).toHaveValue('105');

    await panel.getByTestId('style-reset').click();

    await expect(panel.getByTestId('style-width')).toHaveValue('100');
  });

  test('AC-45: right after a reload with a saved role style, hovering and focusing a role outlines it', async ({ page, isMobile }) => {
    await page.getByTestId('role-title').click();
    await page.getByTestId('role-editor').getByTestId('style-font').selectOption(FACE);
    await rendered(page);
    await page.reload();
    await rendered(page);
    await openPanel(page, Panel.All);

    const shown = await outlinesNow(page, 'role-prices');

    expect(shown[0]).toBeGreaterThan(0);
    test.skip(isMobile, 'hover needs a pointer');
    await page.getByTestId('pick-theme').hover();
    await page.getByTestId('role-title').hover();
    await expect(page.locator('[data-testid="preview-1"] .text-outline').first()).toBeVisible();
  });

  test('AC-46: Larger alone never draws the venue smaller', async ({ page }) => {
    await page.getByTestId('role-venue').click();
    const before = await drawnPx(page, 'role-editor');

    await page.getByTestId('role-editor').getByTestId('style-larger').click();
    await rendered(page);

    expect(await drawnPx(page, 'role-editor')).toBeGreaterThanOrEqual(before);
  });
});
