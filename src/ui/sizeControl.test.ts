import { describe, expect, it, vi } from 'vitest';
import { PIXEL_UNIT, sizeControl, TIMES_UNIT } from './sizeControl';

const input = (box: HTMLElement, testId: string): HTMLInputElement => box.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`) ?? document.createElement('input');

describe('sizeControl', () => {
  it('without live, commits the slider value on release', () => {
    const commit = vi.fn();
    const box = sizeControl({ name: 'Fade', scale: 0.3, slider: { min: 0, max: 0.9, step: 0.05 }, typed: { min: 0, max: 0.9 }, ids: { range: 'r', number: 'n' }, commit });
    const slider = input(box, 'r');
    slider.value = '0.5';
    slider.dispatchEvent(new Event('input'));

    slider.dispatchEvent(new Event('change'));

    expect([commit.mock.calls, input(box, 'n').value]).toEqual([[[0.5, 'r']], '50']);
  });

  it('with a times unit, a step updates its own box and stops at the typed maximum', () => {
    const commit = vi.fn();
    const box = sizeControl({ name: 'Zoom', scale: 3, slider: { min: 1, max: 4 }, typed: { min: 1, max: 4 }, unit: TIMES_UNIT, ids: { range: 'r', number: 'n', larger: 'up' }, live: vi.fn(), commit });
    const up = box.querySelector<HTMLButtonElement>('[data-testid="up"]');
    up?.click();

    up?.click();

    expect([commit.mock.calls, input(box, 'n').value, input(box, 'r').value]).toEqual([[[4, 'up']], '4', '4']);
  });

  it('with a pixel unit, a typed value is taken as whole pixels', () => {
    const commit = vi.fn();
    const box = sizeControl({ name: 'Brush', scale: 16, slider: { min: 1, max: 64 }, typed: { min: 1, max: 64 }, unit: PIXEL_UNIT, ids: { range: 'r', number: 'n' }, live: vi.fn(), commit });
    const number = input(box, 'n');
    number.value = '20.4';

    number.dispatchEvent(new Event('change'));

    expect([commit.mock.calls, input(box, 'r').value]).toEqual([[[20, 'n']], '20']);
  });
});
