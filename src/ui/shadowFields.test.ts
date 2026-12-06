import { PALETTES, PaletteId, kizombaWorkshop, type FlierDoc, type LineStyle, type TextShadow } from '@dloizides/poster-render';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHADOW } from '../form/textShadow';
import { flierShadowCard, lineShadowFields, shadowInputs } from './shadowFields';

const RED: TextShadow = { color: PALETTES[PaletteId.Rose].accent, opacity: 0.4, blur: 0.2, offsetX: 0.1, offsetY: -0.1 };

const control = (nodes: HTMLElement | HTMLElement[], testId: string): HTMLInputElement => {
  const box = document.createElement('div');
  box.append(...(Array.isArray(nodes) ? nodes : [nodes]));
  return box.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`) ?? document.createElement('input');
};

const hostOf = (doc: FlierDoc): { doc(): FlierDoc; set(next: FlierDoc): void } => {
  const live = { doc };
  return { doc: () => live.doc, set: (next) => { live.doc = next; } };
};

describe('shadowInputs', () => {
  it('when the size slider is released, commits the shadow with the new blur and its test id', () => {
    const commit = vi.fn();
    const slider = control(shadowInputs(RED, 'p', commit), 'p-blur');
    slider.value = '0.5';

    slider.dispatchEvent(new Event('change'));

    expect(commit.mock.calls).toEqual([[{ ...RED, blur: 0.5 }, 'p-blur']]);
  });

  it('when a colour is picked, commits the shadow with that colour', () => {
    const commit = vi.fn();
    const picker = control(shadowInputs(RED, 'p', commit), 'p-color');
    picker.value = PALETTES[PaletteId.Sea].title;

    picker.dispatchEvent(new Event('change'));

    expect(commit.mock.calls).toEqual([[{ ...RED, color: PALETTES[PaletteId.Sea].title }, 'p-color']]);
  });
});

describe('flierShadowCard', () => {
  it('when the switch is turned on, sets the default shadow on the flier', () => {
    const host = hostOf(kizombaWorkshop);
    const on = control(flierShadowCard(host), 'flier-shadow-on');
    on.checked = true;

    on.dispatchEvent(new Event('change'));

    expect(host.doc().textShadow).toEqual(DEFAULT_SHADOW);
  });

  it('when the switch is turned off, removes the flier shadow', () => {
    const host = hostOf({ ...kizombaWorkshop, textShadow: RED });
    const on = control(flierShadowCard(host), 'flier-shadow-on');
    on.checked = false;

    on.dispatchEvent(new Event('change'));

    expect(host.doc().textShadow).toBeUndefined();
  });

  it('when the opacity slider is released, stores the new opacity on the flier', () => {
    const host = hostOf({ ...kizombaWorkshop, textShadow: RED });
    const slider = control(flierShadowCard(host), 'flier-shadow-opacity');
    slider.value = '0.9';

    slider.dispatchEvent(new Event('change'));

    expect(host.doc().textShadow).toEqual({ ...RED, opacity: 0.9 });
  });
});

describe('lineShadowFields', () => {
  it('when Off is pressed, patches the line with an invisible shadow', () => {
    const change = vi.fn();
    const off = control(lineShadowFields({ ...kizombaWorkshop, textShadow: RED }, {}, change), 'style-shadow-off');

    off.click();

    expect(change.mock.calls).toEqual([[{ shadow: { ...RED, opacity: 0 } }, 'style-shadow-off']]);
  });

  it('with a custom line shadow, its offset slider patches only the line shadow', () => {
    const change = vi.fn();
    const style: LineStyle = { shadow: RED };
    const slider = control(lineShadowFields(kizombaWorkshop, style, change), 'style-shadow-offsetY');
    slider.value = '0.3';

    slider.dispatchEvent(new Event('change'));

    expect(change.mock.calls).toEqual([[{ shadow: { ...RED, offsetY: 0.3 } }, 'style-shadow-offsetY']]);
  });
});
