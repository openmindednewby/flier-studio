// Captures the Flier panel at 360x640 (Galaxy S5) and 1280x800 / 1536x864 and writes measured checks.
// usage: node capture-form-density.cjs <baseUrl> <outDir> <label>
const { chromium, devices } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const [base, out, label] = process.argv.slice(2);
const VIEWS = [
  { name: 'mobile-360x640', use: devices['Galaxy S5'] },
  { name: 'desktop-1280x800', use: { viewport: { width: 1280, height: 800 } } },
  { name: 'desktop-1536x864', use: { viewport: { width: 1536, height: 864 } } },
];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const result = { label, base, views: {} };
  for (const v of VIEWS) {
    const ctx = await browser.newContext({ ...v.use, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('canvas').first().waitFor();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(out, `${label}-${v.name}.png`) });
    await page.getByTestId('flier-form').screenshot({ path: path.join(out, `${label}-${v.name}-form.png`) });
    result.views[v.name] = await page.evaluate(() => {
      const form = document.querySelector('[data-testid="flier-form"]');
      const fr = form.getBoundingClientRect();
      const rail = document.querySelector('.rail')?.getBoundingClientRect();
      const ctrls = [...form.querySelectorAll('button, select, input:not([type=file]), textarea, label.file')].filter((e) => e.getClientRects().length > 0);
      const small = ctrls.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map((e) => e.outerHTML.slice(0, 70));
      const idx = document.querySelector('.section-index');
      const idxLinks = idx && idx.getClientRects().length ? [...idx.querySelectorAll('a')].map((a) => ({ text: a.textContent, h: Math.round(a.getBoundingClientRect().height), w: Math.round(a.getBoundingClientRect().width) })) : [];
      const clipped = [...document.querySelectorAll('button, label, h1, h2, h3, p, .section-index a')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 40));
      const rows = [...form.querySelectorAll('.row')].filter((r) => r.children.length > 1 && r.getClientRects().length).map((r) => {
        const cs = [...r.querySelectorAll('select, input:not([type=file]):not([type=checkbox]), textarea, label.file, button')].filter((c) => c.getClientRects().length);
        const tops = cs.map((c) => Math.round(c.getBoundingClientRect().top)); const hs = cs.map((c) => Math.round(c.getBoundingClientRect().height));
        const sameLine = new Set(tops).size;
        return { field: r.getAttribute('data-field') || r.className, aligned: cs.length < 2 || (Math.max(...tops) - Math.min(...tops) <= 1 && Math.max(...hs) - Math.min(...hs) <= 1) || sameLine === cs.length };
      });
      return {
        formHeight: Math.round(form.scrollHeight), formTop: Math.round(fr.top), formLeft: Math.round(fr.left), formWidth: Math.round(fr.width),
        gapRailToForm: rail ? Math.round(fr.left - (idx && idx.getClientRects().length ? idx.getBoundingClientRect().right : rail.right)) : null,
        controlsVisible: ctrls.length, testIds: [...form.querySelectorAll('[data-testid]')].length,
        tapUnder44: small, clippedText: clipped, rows, indexLinks: idxLinks,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, `checks-${label}.json`), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(Object.fromEntries(Object.entries(result.views).map(([k, v]) => [k, { formHeight: v.formHeight, gap: v.gapRailToForm, small: v.tapUnder44.length, clipped: v.clippedText.length, misaligned: v.rows.filter((r) => !r.aligned).length, testIds: v.testIds, idx: v.indexLinks.length, ox: v.overflowX }]))));
})().catch((e) => { console.error(e); process.exit(1); });
