import type { Locator, Page } from '@playwright/test';

export const enum Panel {
  All = 'all',
  Form = 'form',
  Drafts = 'drafts',
  Templates = 'templates',
  Generate = 'ai',
  Configs = 'configs',
}

/** The rail control with this test id, opening the narrow rail's More menu first when the control sits inside it. */
export async function railControl(page: Page, testId: string): Promise<Locator> {
  const control = page.getByTestId(testId);
  if (!(await control.isVisible())) await page.getByTestId('rail-more').click();
  return control;
}

export async function openPanel(page: Page, panel: Panel): Promise<void> {
  await (await railControl(page, `nav-${panel}`)).click();
}
