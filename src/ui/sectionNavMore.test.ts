import { describe, expect, it, vi } from 'vitest';
import { PanelKey } from './PanelKey';
import { sectionRail } from './sectionNav';
import { nextIndex } from './sectionNavMore';

const store = { read: (): string | null => null, write: (): boolean => true };

function mount(): { more: HTMLButtonElement; sheet: HTMLElement; items: HTMLElement[]; show: (key: PanelKey) => void } {
  Element.prototype.scrollIntoView = vi.fn();
  const rail = sectionRail({ [PanelKey.Form]: document.createElement('section'), [PanelKey.Ai]: document.createElement('section') }, document.createElement('div'), store);
  document.body.replaceChildren(rail.nav);
  const more = rail.nav.querySelector<HTMLButtonElement>('[data-testid="rail-more"]') as HTMLButtonElement;
  const sheet = rail.nav.querySelector<HTMLElement>('[data-testid="rail-sheet"]') as HTMLElement;
  return { more, sheet, items: [...sheet.querySelectorAll<HTMLElement>('a, button')], show: rail.show };
}

const press = (target: HTMLElement, key: string): void => { target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); };

describe('nextIndex', () => {
  it('with ArrowDown on the last item, wraps to the first', () => {
    const next = nextIndex('ArrowDown', 3, 4);

    expect(next).toBe(0);
  });

  it('with ArrowUp and nothing focused, goes to the last item', () => {
    const next = nextIndex('ArrowUp', -1, 4);

    expect(next).toBe(3);
  });

  it('with End, goes to the last item', () => {
    const next = nextIndex('End', 0, 4);

    expect(next).toBe(3);
  });

  it('with a letter key, moves nowhere', () => {
    const next = nextIndex('a', 0, 4);

    expect(next).toBeUndefined();
  });
});

describe('sectionRail More menu', () => {
  it('when More is clicked, opens the menu holding Generate, Fliers, Saved configs and the toggle, and focuses Generate', () => {
    const { more, sheet, items } = mount();

    more.click();

    expect(sheet.hidden).toBe(false);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(items.map((n) => n.dataset.testid)).toEqual(['nav-ai', 'nav-previews', 'nav-configs', 'rail-toggle']);
    expect(document.activeElement).toBe(items[0]);
  });

  it('with ArrowUp on Generate, wraps focus to the collapse toggle', () => {
    const { more, items } = mount();
    more.click();

    press(items[0], 'ArrowUp');

    expect(document.activeElement).toBe(items[3]);
  });

  it('with Escape inside the menu, closes it and returns focus to More', () => {
    const { more, sheet, items } = mount();
    more.click();

    press(items[1], 'Escape');

    expect(sheet.hidden).toBe(true);
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(more);
  });

  it('when the toggle in the menu is clicked, closes the menu and returns focus to More', () => {
    const { more, sheet, items } = mount();
    more.click();

    items[3].click();

    expect(sheet.hidden).toBe(true);
    expect(document.activeElement).toBe(more);
  });

  it('when a panel inside More is shown, marks More as holding the current item', () => {
    const { more, show } = mount();

    show(PanelKey.Ai);

    expect(more.hasAttribute('data-current')).toBe(true);
  });

  it('when a row panel is shown, More holds no current item', () => {
    const { more, show } = mount();
    show(PanelKey.Ai);

    show(PanelKey.Form);

    expect(more.hasAttribute('data-current')).toBe(false);
  });
});
