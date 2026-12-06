import { FM } from '../i18n/fm';
import { el, submitOnEnter, textButton } from './dom';

export interface ScaleRange {
  readonly min: number;
  readonly max: number;
  readonly step?: number;
}

export interface SizeTestIds {
  readonly range: string;
  readonly number: string;
  readonly smaller?: string;
  readonly larger?: string;
}

export interface SizeUnit {
  readonly factor: number;
  readonly numberKey: string;
  readonly unitKey: string;
}

export interface StepLabels {
  readonly smaller: string;
  readonly larger: string;
}

export interface SizeControlSpec {
  readonly name: string;
  readonly scale: number;
  readonly slider: ScaleRange;
  readonly typed: ScaleRange;
  readonly ids: SizeTestIds;
  readonly unit?: SizeUnit;
  readonly step?: number;
  readonly labels?: StepLabels;
  live?(scale: number): void;
  commit(scale: number, focusTestId: string): void;
}

export const PERCENT_UNIT: SizeUnit = { factor: 100, numberKey: 'size.number', unitKey: 'size.unit' };
export const PIXEL_UNIT: SizeUnit = { factor: 1, numberKey: 'size.numberPx', unitKey: 'size.unitPx' };
export const TIMES_UNIT: SizeUnit = { factor: 1, numberKey: 'size.numberTimes', unitKey: 'size.unitTimes' };
const SIZE_LABELS: StepLabels = { smaller: 'lines.smaller', larger: 'lines.larger' };

const clamp = (value: number, range: ScaleRange): number => Math.min(range.max, Math.max(range.min, value));

interface Parts {
  readonly spec: SizeControlSpec;
  readonly unit: SizeUnit;
  readonly range: HTMLInputElement;
  readonly number: HTMLInputElement;
  readonly state: { scale: number };
}

const shown = (p: Parts, scale: number): number => Math.round(scale * p.unit.factor);

function rangeInput(spec: SizeControlSpec, unit: SizeUnit): HTMLInputElement {
  const node = el('input', { type: 'range', min: String(spec.slider.min), max: String(spec.slider.max), step: String(spec.slider.step ?? 1 / unit.factor), 'data-testid': spec.ids.range, 'aria-label': FM('size.slider', spec.name) });
  node.value = String(spec.scale);
  return node;
}

function numberInput(spec: SizeControlSpec, unit: SizeUnit): HTMLInputElement {
  const label = FM(unit.numberKey, spec.name);
  const node = el('input', { type: 'number', inputmode: 'numeric', min: String(Math.round(spec.typed.min * unit.factor)), max: String(Math.round(spec.typed.max * unit.factor)), step: '1', 'data-testid': spec.ids.number, 'aria-label': label, 'aria-description': FM('hint.field', label) });
  node.value = String(Math.round(spec.scale * unit.factor));
  return node;
}

function settle(p: Parts, next: number, focusTestId: string): void {
  p.number.value = String(shown(p, next));
  if (next === p.state.scale) return;
  p.state.scale = next;
  p.range.value = String(next);
  p.spec.commit(next, focusTestId);
}

function stepper(p: Parts, testId: string | undefined, direction: number): HTMLButtonElement[] {
  if (testId === undefined) return [];
  const by = direction * (p.spec.step ?? 1 / p.unit.factor);
  const labels = p.spec.labels ?? SIZE_LABELS;
  const node = textButton(direction < 0 ? '−' : '+', testId, () => settle(p, clamp(Math.round((p.state.scale + by) * p.unit.factor) / p.unit.factor, p.spec.typed), testId));
  node.setAttribute('aria-label', FM(direction < 0 ? labels.smaller : labels.larger, p.spec.name));
  return [node];
}

function wireRange(p: Parts): void {
  const { spec, range, number, state } = p;
  range.addEventListener('input', () => {
    number.value = String(shown(p, Number(range.value)));
    if (spec.live === undefined) return;
    state.scale = Number(range.value);
    spec.live(state.scale);
  });
  if (spec.live === undefined) range.addEventListener('change', () => settle(p, Number(range.value), spec.ids.range));
}

/** One numeric control for every size, scale, percent or pixel value: slider, typed box and optional − / + steppers. */
export function sizeControl(spec: SizeControlSpec): HTMLElement {
  const unit = spec.unit ?? PERCENT_UNIT;
  const p: Parts = { spec, unit, range: rangeInput(spec, unit), number: numberInput(spec, unit), state: { scale: spec.scale } };
  wireRange(p);
  const typed = (): void => {
    const value = Number(p.number.value);
    const next = p.number.value === '' || Number.isNaN(value) ? p.state.scale : clamp(Math.round(value) / unit.factor, spec.typed);
    settle(p, next, spec.ids.number);
  };
  p.number.addEventListener('change', typed);
  submitOnEnter(p.number, typed);
  return el('div', { class: 'size-control' }, [
    ...stepper(p, spec.ids.smaller, -1),
    p.range,
    el('span', { class: 'size-number' }, [p.number, el('span', { 'aria-hidden': 'true', text: FM(unit.unitKey) })]),
    ...stepper(p, spec.ids.larger, 1),
  ]);
}
