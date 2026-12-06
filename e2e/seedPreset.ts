import type { Page } from '@playwright/test';
import { kizombaPreset } from '../src/presets/kizomba';
import { toThemed } from '../src/theme/flierTheme';

const FLIERS_KEY = 'flier-studio:fliers';

/** Starts the page with the 4 Kizomba preset fliers when nothing is saved yet, instead of the one video flier. */
export async function seedPreset(page: Page): Promise<void> {
  await page.addInitScript(([key, json]) => { if (localStorage.getItem(key) === null) localStorage.setItem(key, json); }, [FLIERS_KEY, JSON.stringify(kizombaPreset().map((d) => toThemed(d)))] as const);
}
