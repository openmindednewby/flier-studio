import type { FlierDoc } from '@dloizides/poster-render';
import { describe, expect, it } from 'vitest';
import { kizombaPreset } from '../presets/kizomba';
import { renderForm, type FormActions } from './formView';

const noActions = new Proxy({}, { get: () => () => undefined }) as FormActions;

describe('renderForm', () => {
  it('with a picture flier, names the picture-size slider by its "Picture size" label', () => {
    const container = document.body.appendChild(document.createElement('div'));
    const [doc] = kizombaPreset();

    renderForm(container, doc, [1, 4], noActions);

    const slider = container.querySelector('[data-testid="pick-scale"]');
    const nameId = slider?.getAttribute('aria-labelledby') ?? '';
    expect(document.getElementById(nameId)?.textContent).toBe('Picture size');
  });

  it('with 50 typed in the picture size box, changes the flier to a half-size picture', () => {
    const container = document.body.appendChild(document.createElement('div'));
    const [doc] = kizombaPreset();
    const changed: FlierDoc[] = [];
    renderForm(container, doc, [1, 4], { ...noActions, change: (next: FlierDoc) => { changed.push(next); } });
    const number = container.querySelector<HTMLInputElement>('[data-testid="pick-scale-value"]') ?? document.createElement('input');
    number.value = '50';

    number.dispatchEvent(new Event('change'));

    expect(changed.at(-1)?.picture?.scale).toBe(0.5);
  });
});
