import { FM } from '../i18n/fm';
import { el } from './dom';
import { railIcon } from './railIcons';

const SHEET_ID = 'rail-more-sheet';

const STEPS: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index <= 0 ? count - 1 : index - 1),
  Home: () => 0,
  End: (_index, count) => count - 1,
};

export interface RailMore {
  readonly button: HTMLButtonElement;
  readonly sheet: HTMLUListElement;
  markCurrent(inside: boolean): void;
}

/** The item a menu key moves focus to from `index` (-1 = none focused), or undefined for any other key. */
export function nextIndex(key: string, index: number, count: number): number | undefined {
  const move = STEPS[key];
  return move === undefined || count === 0 ? undefined : move(index, count);
}

function moreButton(): HTMLButtonElement {
  const label = FM('nav.more');
  const attrs = { type: 'button', class: 'rail-more', 'data-testid': 'rail-more', 'aria-expanded': 'false', 'aria-controls': SHEET_ID, 'aria-label': label, 'aria-description': FM('hint.button', label), title: label };
  return el('button', attrs, [railIcon('more'), el('span', { class: 'rail-label', text: label })]);
}

/** The narrow rail's More button and its menu: arrows, Home and End walk it, Escape closes it back to More. */
export function railMore(items: readonly HTMLElement[]): RailMore {
  const button = moreButton();
  const sheet = el('ul', { id: SHEET_ID, class: 'rail-sheet', 'data-testid': 'rail-sheet' }, items.map((item) => el('li', {}, [item])));
  sheet.hidden = true;
  const focusAt = (index: number): void => items[index]?.focus();
  const open = (index: number): void => {
    sheet.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    focusAt(index);
  };
  const close = (returnFocus: boolean): void => {
    if (sheet.hidden) return;
    sheet.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (returnFocus) button.focus();
  };
  button.addEventListener('click', () => (sheet.hidden ? open(0) : close(true)));
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    open(e.key === 'ArrowDown' ? 0 : items.length - 1);
  });
  sheet.addEventListener('keydown', (e) => {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'Tab') { close(false); return; }
    const next = nextIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length);
    if (next === undefined) return;
    e.preventDefault();
    focusAt(next);
  });
  sheet.addEventListener('click', () => close(sheet.contains(document.activeElement)));
  document.addEventListener('pointerdown', (e) => {
    const target = e.target as Node;
    if (!button.contains(target) && !sheet.contains(target)) close(false);
  });
  return { button, sheet, markCurrent: (inside) => button.toggleAttribute('data-current', inside) };
}
