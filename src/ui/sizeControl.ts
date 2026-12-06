import { FM } from '../i18n/fm';
import { el, submitOnEnter, textButton } from './dom';

const HUNDRED = 100;
const ONE_PERCENT = 0.01;

export interface ScaleRange {
  readonly min: number;
  readonly max: number;
}

export interface SizeTestIds {
  readonly range: string;
  readonly number: string;
  readonly smaller?: string;
  readonly larger?: string;
}

export interface SizeControlSpec {
  readonly name: string;
  readonly scale: number;
  readonly slider: ScaleRange;
  readonly typed: ScaleRange;
  readonly ids: SizeTestIds;
  live(scale: number): void;
  commit(scale: number, focusTestId: string): void;
}

const wholePercent = (scale: number): number => Math.round(scale * HUNDRED);
const clamp = (value: number, range: ScaleRange): number => Math.min(range.max, Math.max(range.min, value));

function rangeInput(spec: SizeControlSpec): HTMLInputElement {
  const node = el('input', { type: 'range', min: String(spec.slider.min), max: String(spec.slider.max), step: String(ONE_PERCENT), 'data-testid': spec.ids.range, 'aria-label': FM('size.slider', spec.name) });
  node.value = String(spec.scale);
  return node;
}

function numberInput(spec: SizeControlSpec): HTMLInputElement {
  const node = el('input', { type: 'number', inputmode: 'numeric', min: String(wholePercent(spec.typed.min)), max: String(wholePercent(spec.typed.max)), step: '1', 'data-testid': spec.ids.number, 'aria-label': FM('size.number', spec.name), 'aria-description': FM('hint.field', FM('size.number', spec.name)) });
  node.value = String(wholePercent(spec.scale));
  return node;
}

function stepper(spec: SizeControlSpec, testId: string | undefined, by: number, current: () => number): HTMLButtonElement[] {
  if (testId === undefined) return [];
  const label = by < 0 ? '−' : '+';
  const node = textButton(label, testId, () => spec.commit(clamp(current() + by, spec.typed), testId));
  node.setAttribute('aria-label', FM(by < 0 ? 'lines.smaller' : 'lines.larger', spec.name));
  return [node];
}

/** One size control: slider applied live, a percent box applied on change or Enter, and optional 1% − / + steppers. */
export function sizeControl(spec: SizeControlSpec): HTMLElement {
  const state = { scale: spec.scale };
  const range = rangeInput(spec);
  const number = numberInput(spec);
  range.addEventListener('input', () => {
    state.scale = Number(range.value);
    number.value = String(wholePercent(state.scale));
    spec.live(state.scale);
  });
  const typed = (): void => {
    const value = Number(number.value);
    const next = number.value === '' || Number.isNaN(value) ? state.scale : clamp(Math.round(value) / HUNDRED, spec.typed);
    number.value = String(wholePercent(next));
    if (next === state.scale) return;
    state.scale = next;
    range.value = String(next);
    spec.commit(next, spec.ids.number);
  };
  number.addEventListener('change', typed);
  submitOnEnter(number, typed);
  return el('div', { class: 'size-control' }, [
    ...stepper(spec, spec.ids.smaller, -ONE_PERCENT, () => state.scale),
    range,
    el('span', { class: 'size-number' }, [number, el('span', { 'aria-hidden': 'true', text: FM('size.unit') })]),
    ...stepper(spec, spec.ids.larger, ONE_PERCENT, () => state.scale),
  ]);
}
