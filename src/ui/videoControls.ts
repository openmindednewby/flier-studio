import { FM } from '../i18n/fm';
import type { ThemedFlier } from '../theme/flierTheme';
import { DEFAULT_LOOK, FADE_RANGE, TINT_SWATCHES, type VideoLook } from '../video/videoLook';
import { VIDEO_SECONDS } from '../video/videoLength';
import { VIDEO_FORMATS, videoFormatOf } from '../video/VideoFormat';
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

function fadeRow(look: VideoLook, set: (fade: number) => void): HTMLElement {
  const range = { min: FADE_RANGE.min, max: FADE_RANGE.max, step: FADE_RANGE.step };
  const control = sizeControl({ name: FM('video.fade'), scale: look.fade, slider: range, typed: range, step: FADE_RANGE.step, ids: { range: 'video-fade', number: 'video-fade-value' }, commit: (fade) => set(fade) });
  for (const type of ['input', 'change']) control.addEventListener(type, (e) => e.stopPropagation());
  return el('div', { class: 'video-setting' }, [el('span', { text: FM('video.fade') }), control]);
}

function monoRow(look: VideoLook, set: (mono: boolean) => void): HTMLElement {
  const box = el('input', { type: 'checkbox', 'data-testid': 'video-mono' });
  box.checked = look.mono;
  box.addEventListener('input', (e) => e.stopPropagation());
  box.addEventListener('change', () => set(box.checked));
  return el('label', { class: 'check-row' }, [box, el('span', { text: FM('video.mono') })]);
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
  return [
    choiceRow({ name: FM('video.length'), testId: 'video-length', options: lengths, value: String(look.seconds), set: (v) => update({ seconds: Number(v) }) }),
    choiceRow({ name: FM('video.format'), testId: 'video-format', options: formats, value: look.format, set: (v) => update({ format: videoFormatOf(v) }) }),
  ];
}

/** Adds the Video group (tint, fade, black and white, length, format) to the form when the flier has a video. */
export function appendVideoGroup(form: HTMLElement, flier: ThemedFlier | undefined, change: (look: VideoLook) => void): void {
  if (flier?.video === undefined) return;
  const look = { ...DEFAULT_LOOK, ...flier.videoLook };
  const update = (part: Partial<VideoLook>): void => change({ ...look, ...part });
  const body = el('div', { class: 'fold-body video-body' }, [tintRow(look, (tint) => update({ tint })), fadeRow(look, (fade) => update({ fade })), monoRow(look, (mono) => update({ mono })), ...downloadRows(look, update)]);
  const toggle = foldToggle(body, { id: 'group-video', title: FM('video.heading'), testId: 'group-toggle-video', className: 'group-toggle' });
  const group = el('div', { class: 'group', role: 'group', 'aria-labelledby': 'form-group-video', 'data-testid': 'form-group-video' }, [el('h3', { id: 'form-group-video' }, [toggle]), body]);
  const formBody = form.querySelector('.fold-body');
  const actions = formBody?.querySelector(':scope > .row.actions');
  if (actions) actions.before(group);
  else formBody?.append(group);
}
