import type { FlierDoc, LineStyle, TextShadow } from '@dloizides/poster-render';
import { percent } from '../form/lineEdit';
import { ShadowMode } from '../form/ShadowMode';
import { DEFAULT_SHADOW, lineShadowMode, shadowForMode, withFlierShadow } from '../form/textShadow';
import { FM } from '../i18n/fm';
import { el } from './dom';
import { styleSegment } from './styleControls';

type ShadowNumber = 'opacity' | 'blur' | 'offsetX' | 'offsetY';
type Commit = (next: TextShadow, focus: string) => void;

interface ShadowRange {
  readonly key: ShadowNumber;
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export interface FlierShadowHost {
  doc(): FlierDoc;
  set(next: FlierDoc): void;
}

const MAX_EM = 1;
const FINE = 0.01;
const COARSE = 0.05;
const OPACITY: ShadowRange = { key: 'opacity', min: 0, max: 1, step: COARSE };
const BLUR: ShadowRange = { key: 'blur', min: 0, max: MAX_EM, step: FINE };
const OFFSET_X: ShadowRange = { key: 'offsetX', min: -MAX_EM, max: MAX_EM, step: FINE };
const OFFSET_Y: ShadowRange = { key: 'offsetY', min: -MAX_EM, max: MAX_EM, step: FINE };
const MODES: readonly ShadowMode[] = [ShadowMode.Flier, ShadowMode.Off, ShadowMode.Custom];

const shown = (key: ShadowNumber, value: number): string => (key === 'opacity' ? percent(value) : FM('shadow.em', String(value)));

function rangeField(r: ShadowRange, now: TextShadow, prefix: string, commit: Commit): HTMLElement {
  const id = `${prefix}-${r.key}`;
  const name = FM(`shadow.${r.key}`);
  const input = el('input', { type: 'range', min: String(r.min), max: String(r.max), step: String(r.step), 'data-testid': id, 'aria-label': name, 'aria-description': FM('hint.field', name) });
  input.value = String(now[r.key]);
  const out = el('output', { class: 'muted', text: shown(r.key, now[r.key]) });
  input.addEventListener('input', () => { out.textContent = shown(r.key, Number(input.value)); });
  input.addEventListener('change', () => commit({ ...now, [r.key]: Number(input.value) }, id));
  return el('label', { class: 'style-field shadow-range' }, [el('span', { text: name }), input, out]);
}

function colourField(now: TextShadow, prefix: string, commit: Commit): HTMLElement {
  const id = `${prefix}-color`;
  const input = el('input', { type: 'color', 'data-testid': id, 'aria-label': FM('shadow.colour'), 'aria-description': FM('hint.field', FM('shadow.colour')) });
  input.value = now.color;
  input.addEventListener('change', () => commit({ ...now, color: input.value }, id));
  return el('label', { class: 'style-field shadow-colour' }, [el('span', { text: FM('shadow.colour') }), input]);
}

/** The colour, opacity, size and offset controls of one shadow; each test id starts with `prefix`. */
export function shadowInputs(now: TextShadow, prefix: string, commit: Commit): HTMLElement[] {
  return [
    el('div', { class: 'style-row' }, [colourField(now, prefix, commit), rangeField(OPACITY, now, prefix, commit)]),
    rangeField(BLUR, now, prefix, commit),
    el('div', { class: 'style-row' }, [rangeField(OFFSET_X, now, prefix, commit), rangeField(OFFSET_Y, now, prefix, commit)]),
  ];
}

/** The Shadow fields of a line's Style: flier setting, off or its own colour, opacity, size and offset. */
export function lineShadowFields(doc: FlierDoc, now: LineStyle, change: (patch: LineStyle | null, focus: string) => void): HTMLElement[] {
  const mode = lineShadowMode(now);
  const modes = styleSegment(MODES.map((m) => [m, FM(`shadow.modes.${m}`)]), mode, 'style-shadow', (v) => change({ shadow: shadowForMode(v as ShadowMode, now.shadow, doc.textShadow) }, `style-shadow-${v}`));
  const head = el('div', { class: 'style-field' }, [el('span', { text: FM('shadow.line') }), modes]);
  if (mode !== ShadowMode.Custom || now.shadow === undefined) return [head];
  return [head, ...shadowInputs(now.shadow, 'style-shadow', (next, focus) => change({ shadow: next }, focus))];
}

/** The flier-wide Text shadow card: a switch, then the shadow every text of this flier draws with. */
export function flierShadowCard(host: FlierShadowHost): HTMLElement {
  const card = el('section', { class: 'shadow-card', 'data-testid': 'shadow-card', 'aria-labelledby': 'shadow-card-head' });
  const draw = (focus: string): void => {
    const now = host.doc().textShadow;
    const on = el('input', { type: 'checkbox', 'data-testid': 'flier-shadow-on', 'aria-description': FM('hint.field', FM('shadow.on')) });
    on.checked = now !== undefined;
    on.addEventListener('change', () => { host.set(withFlierShadow(host.doc(), on.checked ? DEFAULT_SHADOW : undefined)); draw('flier-shadow-on'); });
    const inputs = now === undefined ? [] : shadowInputs(now, 'flier-shadow', (next, id) => { host.set(withFlierShadow(host.doc(), next)); draw(id); });
    card.replaceChildren(
      el('h3', { id: 'shadow-card-head', text: FM('shadow.heading') }),
      el('p', { class: 'muted', text: FM('shadow.what') }),
      el('label', { class: 'check-row' }, [on, el('span', { text: FM('shadow.on') })]),
      ...inputs,
    );
    if (focus !== '') card.querySelector<HTMLElement>(`[data-testid="${focus}"]`)?.focus();
  };
  draw('');
  return card;
}
