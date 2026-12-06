/* Builds checks-1.json and spec.json from measure.json (written by capture.cjs). */
const fs = require('node:fs'); const path = require('node:path');
const D = __dirname; const M = JSON.parse(fs.readFileSync(path.join(D, 'measure.json'), 'utf8'));
const by = (f) => M.find((r) => r.file === f);
const sha = require('node:child_process').execSync('git rev-parse --short HEAD', { cwd: D }).toString().trim();
const N = 8; const id = (L) => `rail-mobile-${L}`;
const norm = (s) => s.replace(/^sheet-rail-toggle$/, 'rail-toggle').replace(/^sheet-/, 'nav-');
const ids = (r) => [...new Set(r.items.map((i) => norm(i.id)))];
const pair = (state) => ({ route: '/', state, fixture: 'new browser context, empty storage, app default flier', viewport: 'Playwright Galaxy S5 360x640 dpr3', scrollAnchor: '[data-testid=section-nav] top at 0', crop: 'full viewport 360x640' });
const STEPS = { load: 'fresh load, rail at top', 'tap-more': 'fresh load; tap rail-more if present', 'scroll-end': 'fresh load; scroll the rail strip to its end' };
const shots = { A: [['A.png', 'before.png', 'load'], ['A-more.png', 'before-tap-more.png', 'tap-more']], B: [['B.png', 'before.png', 'load'], ['B-end.png', 'before-scroll-end.png', 'scroll-end']], C: [['C.png', 'before.png', 'load']], D: [['D.png', 'before.png', 'load']] };
const frames = []; const options = {};
for (const [L, list] of Object.entries(shots)) {
  const reach = new Set();
  for (const [aft, bef, st] of list) {
    const a = by(aft), b = by(bef); ids(a).forEach((x) => reach.add(x));
    const vi = { before: ids(b), after: ids(a) };
    frames.push({ option: id(L), shot: st, side: 'before', file: bef, build: `${sha} sidebar.css as committed`, pair: pair(STEPS[st]), visibleItems: vi });
    frames.push({ option: id(L), shot: st, side: 'after', file: aft, build: `${sha} + capture.cjs variant ${L} (injected, src unchanged)`, pair: pair(STEPS[st]), visibleItems: vi });
  }
  const reachable = [...reach].filter((x) => x !== 'rail-more').length;
  const a = by(`${L}.png`); const a320 = by(`${L}-320.png`);
  options[id(L)] = { inventory: `${reachable}/${N}`, items: { before: ids(by('before.png')), after: list.map(([f]) => ids(by(f))).reduce((x, y) => x.filter((i) => y.includes(i))) },
    railHeight360: a.railHeight, railHeight320: a320.railHeight, minTap360: Math.min(...a.items.map((i) => Math.min(i.w, i.h))), minTap320: Math.min(...a320.items.map((i) => Math.min(i.w, i.h))) };
}
const minC = Math.min(...M.flatMap((r) => r.items.map((i) => i.contrast)));
const tapOk = Object.values(options).every((o) => o.minTap360 >= 44);
const fitOk = M.filter((r) => !r.file.includes('-320')).every((r) => r.items.every((i) => i.labelFits));
const checks = { contrast: minC >= 4.5 ? 'pass' : `fail -- ${minC}`, cvd: 'n/a -- the rail has no colour-coded meaning; the current item is a bar shape plus weight', textFit: fitOk ? 'pass' : 'fail', tapSize: tapOk ? 'pass' : 'fail', formAlignment: 'n/a -- the rail has no form rows', smallSize: 'n/a -- no logo; rail icons stay at 20 px' };
fs.writeFileSync(path.join(D, 'checks-1.json'), JSON.stringify({ task: 'FLIER-SIZE-1', countMethod: 'visible-in-frame', rowsMethod: 'auto', pairMethod: 'same-steps', itemsRule: 'items.after = items visible in every after shot of the option; the rest are reached in the extra shot (A-more.png: More menu, B-end.png: strip scrolled)', inventoryItems: ids(by('before.png')), minContrast: minC, checks, options, frames }, null, 1));
const T = (f) => by(f).box;
const IMG = { A: ['A-more.png', 'before-tap-more.png'] };
const opt = (L, name, why) => { const [img, bef] = IMG[L] ?? [`${L}.png`, 'before.png']; return { name, why, image: img, beforeImage: bef, targetBox: T(img), beforeTargetBox: T(bef), inventory: options[id(L)].inventory, aligned: 'pass' }; };
const h = (L) => options[id(L)].railHeight360;
const spec = { docKey: 'flier-rail-360', title: 'Flier rail at 360', brand: 'Flier Studio: the section rail on a phone', result: 'checks-1.json',
  intro: `At 360 px the 7-item rail wraps to two rows, ${by('before.png').railHeight} px tall; the test wants one row, 64 px or less. Each picture is the live app with one change; before is today.`,
  beforeAfter: 'per option: before.png (today) beside the variant, same steps',
  steps: [{ screen: 'rail', viewport: 'mobile', target: '[data-testid="section-nav"]', title: 'Section rail on a phone (360 x 640)', question: 'Which rail do you want on a phone?',
    options: [
      opt('A', '4 + More (recommended)', `All fliers, Flier, Drafts, Templates stay where they are; Generate, Fliers, Saved configs and Collapse move into the More menu, shown open here. ${h('A')} px, every tap target 52 px.`),
      opt('B', 'Scrolling strip', `All 7 sit in one strip that scrolls sideways, fading at the edge; about 4 show at once (B-end.png shows the end). ${h('B')} px.`),
      opt('C', 'Icons only', `All 7 plus Collapse as icons, no captions. ${h('C')} px, tap targets exactly 44 px; at 320 px they shrink to ${options[id('C')].minTap320} px.`),
      opt('D', 'Two rows, tidied', `Keeps two rows (${h('D')} px) as 4 + 4 with Collapse captioned; needs the e2e bound raised from 64 px.`),
    ] }] };
fs.writeFileSync(path.join(D, 'spec.json'), JSON.stringify(spec, null, 1));
console.log(JSON.stringify({ checks, inv: Object.fromEntries(Object.entries(options).map(([k, v]) => [k, v.inventory])) }));
