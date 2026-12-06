import { expect, type Page } from '@playwright/test';

export const FACE = 'Anton';

export async function rendered(page: Page): Promise<void> {
  await expect(page.getByTestId('preview-grid')).toHaveAttribute('data-render', 'pending').catch(() => undefined);
  await expect(page.getByTestId('preview-grid')).toHaveAttribute('data-render', 'done');
}

export async function outlinesNow(page: Page, testId: string): Promise<number[]> {
  return page.evaluate((id) => {
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`)?.focus();
    return [...document.querySelectorAll('[data-testid^="preview-"]')].map((f) => f.querySelectorAll('.text-outline').length);
  }, testId);
}
