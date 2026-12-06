import { FM } from '../i18n/fm';
import { el } from './dom';

const ACTIVE_LINE = 0.3;
const MIN_GROUPS = 2;
const INDEX_CLASS = 'section-index';

interface IndexEntry {
  group: HTMLElement;
  name: string;
  id: string;
}

export interface SectionIndex {
  nav: HTMLElement;
  refresh(): void;
}

function openPanel(controls: HTMLElement): HTMLElement | undefined {
  return [...controls.children].find((c): c is HTMLElement => c instanceof HTMLElement && !c.hidden);
}

function nameOf(group: HTMLElement): { name: string; id: string } {
  const id = group.getAttribute('aria-labelledby') ?? '';
  const heading = id === '' ? null : document.getElementById(id);
  return { name: (heading?.textContent ?? group.getAttribute('aria-label') ?? '').trim(), id };
}

function entriesOf(panel: HTMLElement | undefined): IndexEntry[] {
  if (panel === undefined) return [];
  return [...panel.querySelectorAll<HTMLElement>('.group[role="group"]')].map((group) => ({ group, ...nameOf(group) })).filter((e) => e.name !== '');
}

function focusGroup(group: HTMLElement): void {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
  group.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  const target = group.querySelector<HTMLElement>('h3 button, h3 [tabindex], button, input, select, textarea') ?? group;
  if (target === group) group.tabIndex = -1;
  target.focus({ preventScroll: true });
}

function link(entry: IndexEntry): HTMLAnchorElement {
  const node = el('a', { href: entry.id === '' ? '#' : `#${entry.id}`, 'data-testid': `index-${entry.id}`, text: entry.name });
  node.addEventListener('click', (e) => {
    e.preventDefault();
    focusGroup(entry.group);
  });
  return node;
}

/** The one link whose group heading last crossed the top 30% of the viewport is current. */
export function markCurrent(nav: HTMLElement, entries: readonly IndexEntry[]): void {
  const line = window.innerHeight * ACTIVE_LINE;
  const passed = entries.filter((e) => e.group.getBoundingClientRect().top <= line);
  const current = passed[passed.length - 1] ?? entries[0];
  nav.querySelectorAll('a').forEach((a, i) => {
    if (entries[i] === current) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}

function build(controls: HTMLElement): { nav: HTMLElement; refresh(): void } {
  const title = el('p', { class: 'section-index-title', id: 'section-index-title' });
  const list = el('ol');
  const nav = el('nav', { class: INDEX_CLASS, 'data-testid': 'section-index', 'aria-label': FM('index.label') }, [title, list]);
  const state = { entries: [] as IndexEntry[], key: '' };
  const refresh = (): void => {
    const panel = openPanel(controls);
    const entries = entriesOf(panel);
    const key = entries.map((e) => `${e.id}:${e.name}`).join('|') + (panel?.id ?? '');
    state.entries = entries;
    nav.hidden = entries.length < MIN_GROUPS;
    if (key !== state.key) {
      state.key = key;
      title.textContent = panel?.querySelector('h2')?.textContent?.trim() ?? '';
      list.replaceChildren(...entries.map((e) => el('li', {}, [link(e)])));
    }
    markCurrent(nav, entries);
  };
  const frame = { id: 0 };
  const schedule = (): void => { cancelAnimationFrame(frame.id); frame.id = requestAnimationFrame(refresh); };
  new MutationObserver(schedule).observe(controls, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('scroll', () => markCurrent(nav, state.entries), { passive: true });
  return { nav, refresh };
}

/** Mounts, once, the section index beside the panels: one link per group of the open panel (shown at 1280+ by CSS). */
export function mountSectionIndex(panel: HTMLElement): SectionIndex | undefined {
  const controls = panel.parentElement;
  const main = controls?.parentElement;
  if (controls === null || controls === undefined || main === null || main === undefined) return undefined;
  if (main.querySelector(`:scope > .${INDEX_CLASS}`) !== null) return undefined;
  const index = build(controls);
  main.prepend(index.nav);
  index.refresh();
  return index;
}
