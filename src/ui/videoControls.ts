import { FM } from '../i18n/fm';
import type { ThemedFlier } from '../theme/flierTheme';
import { DEFAULT_LOOK, FADE_RANGE, TINT_SWATCHES, type VideoLook } from '../video/videoLook';
import { foldToggle } from './collapsible';
import { el } from './dom';
import '../video/video.css';

export { videoSourceOf } from '../video/videoLook';

const PERCENT = 100;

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
  const range = el('input', { type: 'range', min: String(FADE_RANGE.min), max: String(FADE_RANGE.max), step: String(FADE_RANGE.step), 'data-testid': 'video-fade', 'aria-label': FM('video.fade') });
  range.value = String(look.fade);
  const value = el('output', { 'data-testid': 'video-fade-value', text: `${String(Math.round(look.fade * PERCENT))}%` });
  range.addEventListener('input', (e) => { e.stopPropagation(); value.textContent = `${String(Math.round(Number(range.value) * PERCENT))}%`; });
  range.addEventListener('change', () => set(Number(range.value)));
  return el('label', { class: 'video-setting' }, [el('span', { text: FM('video.fade') }), range, value]);
}

function monoRow(look: VideoLook, set: (mono: boolean) => void): HTMLElement {
  const box = el('input', { type: 'checkbox', 'data-testid': 'video-mono' });
  box.checked = look.mono;
  box.addEventListener('input', (e) => e.stopPropagation());
  box.addEventListener('change', () => set(box.checked));
  return el('label', { class: 'check-row' }, [box, el('span', { text: FM('video.mono') })]);
}

/** Adds the Video group (tint, fade, black and white) to the flier form when the selected flier has a video. */
export function appendVideoGroup(form: HTMLElement, flier: ThemedFlier | undefined, change: (look: VideoLook) => void): void {
  if (flier?.video === undefined) return;
  const look = { ...DEFAULT_LOOK, ...flier.videoLook };
  const update = (part: Partial<VideoLook>): void => change({ ...look, ...part });
  const body = el('div', { class: 'fold-body video-body' }, [tintRow(look, (tint) => update({ tint })), fadeRow(look, (fade) => update({ fade })), monoRow(look, (mono) => update({ mono }))]);
  const toggle = foldToggle(body, { id: 'group-video', title: FM('video.heading'), testId: 'group-toggle-video', className: 'group-toggle' });
  const group = el('div', { class: 'group', role: 'group', 'aria-labelledby': 'form-group-video', 'data-testid': 'form-group-video' }, [el('h3', { id: 'form-group-video' }, [toggle]), body]);
  const formBody = form.querySelector('.fold-body');
  const actions = formBody?.querySelector(':scope > .row.actions');
  if (actions) actions.before(group);
  else formBody?.append(group);
}
