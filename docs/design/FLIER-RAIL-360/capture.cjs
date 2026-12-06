/* FLIER-RAIL-360 capture: same steps on the live dev build, with and without a variant stylesheet/DOM patch.
   Usage: node capture.cjs <baseURL>   (writes PNGs, measure.json beside this file). src/ is never changed. */
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('@playwright/test');
const { aimAtTarget } = require('../../../../../.claude/skills/report-standards/pick-page/capture-target.cjs');

const OUT = __dirname;
const BASE = process.argv[2] || 'http://localhost:4191';
const TARGET = '[data-testid="section-nav"]';
const MORE_SVG = '<svg class="rail-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/></svg>';

const CSS = {
  A: `.rail ul{grid-template-columns:repeat(5,minmax(0,1fr))}
      .rail li.moved,.rail>.rail-toggle{display:none}
      .rail .rail-more{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:52px;min-width:0;padding:4px 0;border:0;border-radius:8px;background:transparent;color:var(--text);font:inherit;font-size:0.64rem;line-height:1.1}
      .rail .rail-more[aria-expanded="true"]{background:var(--background)}
      .rail-sheet{position:absolute;right:4px;top:calc(100% + 4px);min-width:208px;display:grid;padding:4px;background:var(--surface);border:1px solid var(--border);border-radius:8px;box-shadow:0 8px 24px rgb(0 0 0 / .18)}
      .rail-sheet[hidden]{display:none}
      .rail-sheet a,.rail-sheet .rail-toggle{flex-direction:row !important;justify-content:flex-start !important;gap:12px !important;min-height:44px !important;padding:0 12px !important;font-size:0.9rem !important;width:100% !important}
      .rail-sheet .rail-toggle .rail-label{display:inline !important}`,
  B: `.rail ul{display:flex;overflow-x:auto;scrollbar-width:none;scroll-snap-type:x mandatory;-webkit-mask-image:linear-gradient(to right,#000 82%,transparent);mask-image:linear-gradient(to right,#000 82%,transparent)}
      .rail li{flex:0 0 60px;scroll-snap-align:start}`,
  C: `.rail ul{grid-template-columns:repeat(7,minmax(0,1fr));gap:0}
      .rail{gap:0}
      .rail .rail-label{display:none}
      .rail a{min-height:44px}`,
  D: `.rail{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}
      .rail ul{display:contents}
      .rail .rail-toggle{min-height:52px;min-width:0}
      .rail .rail-toggle .rail-label{display:block;font-size:0.64rem}`,
};

function patchA() {
  const nav = document.querySelector('[data-testid="section-nav"]');
  const moved = ['ai', 'previews', 'configs'];
  const sheet = document.createElement('div');
  sheet.className = 'rail-sheet'; sheet.hidden = true; sheet.dataset.testid = 'rail-sheet';
  for (const k of moved) {
    const a = nav.querySelector(`[data-testid="nav-${k}"]`);
    a.closest('li').classList.add('moved');
    const c = a.cloneNode(true); c.dataset.testid = `sheet-${k}`; sheet.append(c);
  }
  const t = nav.querySelector('.rail-toggle').cloneNode(true); t.dataset.testid = 'sheet-rail-toggle'; sheet.append(t);
  const li = document.createElement('li');
  li.innerHTML = `<button type="button" class="rail-more" data-testid="rail-more" aria-expanded="false" aria-haspopup="true" aria-label="More sections">${arguments[0]}<span class="rail-label">More</span></button>`;
  nav.querySelector('ul').append(li);
  li.firstChild.addEventListener('click', () => { sheet.hidden = !sheet.hidden; li.firstChild.setAttribute('aria-expanded', String(!sheet.hidden)); });
  nav.append(sheet);
}

function measure() {
  const nav = document.querySelector('[data-testid="section-nav"]');
  const ul = nav.querySelector('ul');
  const clip = ul.getBoundingClientRect();
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden' && r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5
      && (!ul.contains(el) || getComputedStyle(ul).overflowX === 'visible' || (r.left >= clip.left - 0.5 && r.right <= clip.right + 0.5)); };
  const items = [...document.querySelectorAll('[data-testid^="nav-"],[data-testid="rail-toggle"],[data-testid="rail-more"],[data-testid^="sheet-"]')].filter((e) => !e.closest('[hidden]') && vis(e));
  const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return rgb(c); } return [255, 255, 255]; };
  const out = items.map((e) => { const r = e.getBoundingClientRect(); const lab = e.querySelector('.rail-label');
    const labVis = lab && getComputedStyle(lab).display !== 'none';
    const lr = labVis ? lab.getBoundingClientRect() : null;
    return { id: e.dataset.testid, w: +r.width.toFixed(1), h: +r.height.toFixed(1),
      label: labVis ? lab.textContent : null,
      labelFits: !labVis || (lab.scrollWidth <= lab.clientWidth + 1 && lr.left >= r.left - 0.5 && lr.right <= r.right + 0.5),
      contrast: +ratio(rgb(getComputedStyle(e).color), bgOf(e)).toFixed(2) }; });
  return { railHeight: +nav.getBoundingClientRect().height.toFixed(1), pageOverflowX: document.documentElement.scrollWidth > innerWidth, items: out };
}

async function shoot(browser, device, variant, steps, file) {
  const ctx = await browser.newContext({ ...device });
  const page = await ctx.newPage();
  await page.goto(BASE + '/');
  await page.locator('canvas').first().waitFor();
  if (variant) await page.addStyleTag({ content: CSS[variant] });
  if (variant === 'A') await page.evaluate(patchA, MORE_SVG);
  await page.evaluate((s) => document.querySelector(s).setAttribute('data-anchor', ''), TARGET);
  const aim = await aimAtTarget(page, TARGET, 0);
  if (steps === 'tap-more' && variant === 'A') await page.getByTestId('rail-more').click();
  if (steps === 'scroll-end') await page.evaluate(() => { const u = document.querySelector('.rail ul'); u.scrollLeft = u.scrollWidth; u.style.webkitMaskImage = 'none'; u.style.maskImage = 'none'; });
  await page.waitForTimeout(400);
  const m = await page.evaluate(measure);
  if (file) await page.screenshot({ path: path.join(OUT, file) });
  await ctx.close();
  return { file, variant: variant || 'before', steps: steps || 'load', box: aim.box, ...m };
}

(async () => {
  const browser = await chromium.launch();
  const s5 = devices['Galaxy S5'];
  const small = { ...s5, viewport: { width: 320, height: 640 } };
  const res = [];
  res.push(await shoot(browser, s5, null, null, 'before.png'));
  res.push(await shoot(browser, small, null, null, 'before-320.png'));
  for (const v of ['A', 'B', 'C', 'D']) {
    res.push(await shoot(browser, s5, v, null, `${v}.png`));
    res.push(await shoot(browser, small, v, null, `${v}-320.png`));
  }
  res.push(await shoot(browser, s5, 'A', 'tap-more', 'A-more.png'));
  res.push(await shoot(browser, s5, null, 'tap-more', 'before-tap-more.png'));
  res.push(await shoot(browser, s5, 'B', 'scroll-end', 'B-end.png'));
  res.push(await shoot(browser, s5, null, 'scroll-end', 'before-scroll-end.png'));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(res, null, 1));
  for (const r of res) console.log(r.file, 'h=' + r.railHeight, 'ovf=' + r.pageOverflowX, 'n=' + r.items.length, 'minTap=' + Math.min(...r.items.map((i) => Math.min(i.w, i.h))), 'fit=' + r.items.every((i) => i.labelFits), 'minC=' + Math.min(...r.items.map((i) => i.contrast)), 'box=' + JSON.stringify(r.box));
})().catch((e) => { console.error(e); process.exit(1); });
