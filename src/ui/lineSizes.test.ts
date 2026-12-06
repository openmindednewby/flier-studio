import type { FlierDoc } from '@dloizides/poster-render';
import { describe, expect, it } from 'vitest';
import { styleOf } from '../form/lineEdit';
import { lineSizesBox, type LineHost } from './lineSizes';

const mount = (): { box: HTMLElement; host: LineHost & { last: () => FlierDoc } } => {
  const state = { doc: { blocks: { title: 'KIZOMBA', titleBottom: 'WEEKEND' } } as FlierDoc };
  const host = { doc: (): FlierDoc => state.doc, apply: (next: FlierDoc): void => { state.doc = next; }, last: (): FlierDoc => state.doc };
  const box = document.body.appendChild(lineSizesBox(host));
  return { box, host };
};

const input = (box: HTMLElement, testId: string): HTMLInputElement => box.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`) ?? document.createElement('input');

describe('lineSizesBox', () => {
  it('with 137 typed in the title box and changed, sets the title to 137%', () => {
    const { box, host } = mount();
    const number = input(box, 'line-size-title');
    number.value = '137';

    number.dispatchEvent(new Event('change'));

    expect(styleOf(host.last(), 'title').sizeScale).toBe(1.37);
  });

  it('with Enter in the title box, applies the typed size', () => {
    const { box, host } = mount();
    const number = input(box, 'line-size-title');
    number.value = '64';

    number.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(styleOf(host.last(), 'title').sizeScale).toBe(0.64);
  });

  it('with 900 typed, caps the size at 500%', () => {
    const { box, host } = mount();
    const number = input(box, 'line-size-title');
    number.value = '900';

    number.dispatchEvent(new Event('change'));

    expect(styleOf(host.last(), 'title').sizeScale).toBe(5);
  });

  it('with the slider moved, applies live and keeps the same box rows', () => {
    const { box, host } = mount();
    const slider = input(box, 'line-size-slider-titleBottom');
    slider.value = '1.5';

    slider.dispatchEvent(new Event('input'));

    expect({ scale: styleOf(host.last(), 'titleBottom').sizeScale, kept: slider.isConnected, shown: input(box, 'line-size-titleBottom').value }).toEqual({ scale: 1.5, kept: true, shown: '150' });
  });

  it('with the larger button, grows the title by 1%', () => {
    const { box, host } = mount();
    const larger = box.querySelector<HTMLButtonElement>('[data-testid="line-larger-title"]');

    larger?.click();

    expect(styleOf(host.last(), 'title').sizeScale).toBe(1.01);
  });
});
