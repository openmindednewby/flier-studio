import { describe, expect, it, vi } from 'vitest';
import { mountSectionIndex } from './sectionIndex';

Element.prototype.scrollIntoView = vi.fn();

function group(id: string, name: string): HTMLElement {
  const node = document.createElement('div');
  node.className = 'group';
  node.setAttribute('role', 'group');
  node.setAttribute('aria-labelledby', id);
  node.innerHTML = `<h3 id="${id}"><button type="button" data-testid="toggle-${id}">${name}</button></h3><input>`;
  return node;
}

function page(): { main: HTMLElement; form: HTMLElement; other: HTMLElement } {
  document.body.innerHTML = '';
  const main = document.createElement('main');
  const controls = document.createElement('div');
  const form = document.createElement('section');
  form.innerHTML = '<h2>Flier</h2>';
  form.append(group('g-layout', 'Layout'), group('g-text', 'Text'));
  const other = document.createElement('section');
  other.hidden = true;
  other.append(group('g-one', 'Only'));
  controls.append(form, other);
  main.append(controls);
  document.body.append(main);
  return { main, form, other };
}

describe('mountSectionIndex', () => {
  it('lists the open panel groups by name, once, before the panels', () => {
    const { main, form } = page();

    const index = mountSectionIndex(form);
    mountSectionIndex(form);

    expect(main.firstElementChild).toBe(index?.nav);
    expect(main.querySelectorAll('.section-index')).toHaveLength(1);
    expect([...(index?.nav.querySelectorAll('a') ?? [])].map((a) => a.textContent)).toEqual(['Layout', 'Text']);
    expect(index?.nav.querySelector('.section-index-title')?.textContent).toBe('Flier');
    expect(index?.nav.querySelectorAll('a[aria-current="location"]')).toHaveLength(1);
  });

  it('a click focuses the group heading toggle and keeps the hash', () => {
    const { form } = page();
    const index = mountSectionIndex(form);

    index?.nav.querySelectorAll('a')[1]?.click();

    expect(document.activeElement?.getAttribute('data-testid')).toBe('toggle-g-text');
    expect(window.location.hash).toBe('');
  });

  it('hides itself when the open panel has fewer than two groups', () => {
    const { form, other } = page();
    const index = mountSectionIndex(form);

    form.hidden = true;
    other.hidden = false;
    index?.refresh();

    expect(index?.nav.hidden).toBe(true);
  });

  it('does nothing for a panel not yet in the page', () => {
    expect(mountSectionIndex(document.createElement('section'))).toBeUndefined();
  });
});
