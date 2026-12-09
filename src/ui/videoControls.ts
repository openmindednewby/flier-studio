import { FM } from '../i18n/fm';
import type { ThemedFlier } from '../theme/flierTheme';
import { DEFAULT_LOOK, DIM_RANGE, FADE_RANGE, TINT_SWATCHES, type VideoLook } from '../video/videoLook';
import { VIDEO_SECONDS } from '../video/videoLength';
import { VIDEO_FORMATS, videoFormatOf } from '../video/VideoFormat';
import { VIDEO_QUALITIES, videoQualityOf } from '../video/VideoQuality';
import { foldToggle } from './collapsible';
import { el } from './dom';
import { sizeControl } from './sizeControl';
import '../video/video.css';

export { videoSourceOf } from '../video/videoLook';

function swatch(name: string, hex: string, look: VideoLook, pick: (tint: string) => void): HTMLButtonElement {
  const label = FM(`video.tints.${name}`);
  const node = el('button', { type: 'button', class: 'tint-swatch', 'data-testid': `video-tint-${name}`, 'aria-label': label, title: label, 'aria-pressed': String(look.tint === hex) });
  node.style.background = hex;
  node.addEventListener('click', () => pick(hex));
  return node;
}

function tintRow(look: VideoLook, pick: (tint: string) => void): HTMLElement {
  const custom = el('input', { type: 'color', class: 'tint-custom', 'data-testid': 'video-tint-custom', 'aria-label': FM('video.custom') });
  custom.value = look.tint;
  custom.addEventListener('change', () => pick(custom.value));
  const swatches = Object.entries(TINT_SWATCHES).map(([name, hex]) => swatch(name, hex, look, pick));
  return el('div', { class: 'video-setting' }, [el('span', { text: FM('video.tint') }), el('div', { class: 'tint-row', role: 'group', 'aria-label': FM('video.tint') }, [...swatches, custom])]);
}

interface Slider {
  readonly key: 'fade' | 'dim';
  readonly value: number;
  readonly range: { readonly min: number; readonly max: number; readonly step: number };
  readonly set: (value: number) => void;
}

function sliderRow(slider: Slider): HTMLElement {
  const name = FM(`video.${slider.key}`);
  const range = { min: slider.range.min, max: slider.range.max, step: slider.range.step };
  const ids = { range: `video-${slider.key}`, number: `video-${slider.key}-value` };
  const control = sizeControl({ name, scale: slider.value, slider: range, typed: range, step: range.step, ids, commit: (value) => slider.set(value) });
  for (const type of ['input', 'change']) control.addEventListener(type, (e) => e.stopPropagation());
  return el('div', { class: 'video-setting' }, [el('span', { text: name }), control]);
}

function checkRow(key: 'mono' | 'crisp', checked: boolean, set: (value: boolean) => void): HTMLElement {
  const box = el('input', { type: 'checkbox', 'data-testid': `video-${key}` });
  box.checked = checked;
  box.addEventListener('input', (e) => e.stopPropagation());
  box.addEventListener('change', () => set(box.checked));
  return el('label', { class: 'check-row' }, [box, el('span', { text: FM(`video.${key}`) })]);
}

function lookRows(look: VideoLook, update: (part: Partial<VideoLook>) => void): HTMLElement[] {
  return [
    tintRow(look, (tint) => update({ tint })),
    sliderRow({ key: 'fade', value: look.fade, range: FADE_RANGE, set: (fade) => update({ fade }) }),
    sliderRow({ key: 'dim', value: look.dim, range: DIM_RANGE, set: (dim) => update({ dim }) }),
    checkRow('mono', look.mono, (mono) => update({ mono })),
    checkRow('crisp', look.crisp, (crisp) => update({ crisp })),
  ];
}

interface Choice {
  readonly name: string;
  readonly testId: string;
  readonly options: readonly (readonly [string, string])[];
  readonly value: string;
  readonly set: (value: string) => void;
}

function choiceRow(choice: Choice): HTMLElement {
  const pick = el('select', { 'data-testid': choice.testId, 'aria-label': choice.name, 'aria-description': FM('hint.field', choice.name) });
  pick.append(...choice.options.map(([value, text]) => el('option', { value, text })));
  pick.value = choice.value;
  pick.addEventListener('input', (e) => e.stopPropagation());
  pick.addEventListener('change', (e) => { e.stopPropagation(); choice.set(pick.value); });
  return el('label', { class: 'video-setting' }, [el('span', { text: choice.name }), pick]);
}

function downloadRows(look: VideoLook, update: (part: Partial<VideoLook>) => void): HTMLElement[] {
  const lengths = VIDEO_SECONDS.map((s) => [String(s), FM('video.seconds', String(s))] as const);
  const formats = VIDEO_FORMATS.map((f) => [f, FM(`video.formats.${f}`)] as const);
  const qualities = VIDEO_QUALITIES.map((q) => [q, FM(`video.qualities.${q}`)] as const);
  return [
    choiceRow({ name: FM('video.length'), testId: 'video-length', options: lengths, value: String(look.seconds), set: (v) => update({ seconds: Number(v) }) }),
    choiceRow({ name: FM('video.format'), testId: 'video-format', options: formats, value: look.format, set: (v) => update({ format: videoFormatOf(v) }) }),
    choiceRow({ name: FM('video.quality'), testId: 'video-quality', options: qualities, value: look.quality, set: (v) => update({ quality: videoQualityOf(v) }) }),
  ];
}

/** Adds the Video group (look and download settings) to the form when the flier has a video. */
export function appendVideoGroup(form: HTMLElement, flier: ThemedFlier | undefined, change: (look: VideoLook) => void): void {
  if (flier?.video === undefined) return;
  const look = { ...DEFAULT_LOOK, ...flier.videoLook };
  const update = (part: Partial<VideoLook>): void => change({ ...look, ...part });
  const body = el('div', { class: 'fold-body video-body' }, [...lookRows(look, update), ...downloadRows(look, update)]);
  const toggle = foldToggle(body, { id: 'group-video', title: FM('video.heading'), testId: 'group-toggle-video', className: 'group-toggle' });
  const group = el('div', { class: 'group', role: 'group', 'aria-labelledby': 'form-group-video', 'data-testid': 'form-group-video' }, [el('h3', { id: 'form-group-video' }, [toggle]), body]);
  const formBody = form.querySelector('.fold-body');
  const actions = formBody?.querySelector(':scope > .row.actions');
  if (actions) actions.before(group);
  else formBody?.append(group);
}
