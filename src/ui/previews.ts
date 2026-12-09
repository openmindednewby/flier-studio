import { FlierDocError, exportPng, render, type FlierDoc, type PosterAssets } from '@dloizides/poster-render';
import { listHint } from '../form/listHint';
import { FM } from '../i18n/fm';
import { button, downloadBlob, el, textButton } from './dom';
import { fontsReady, type FontLoader } from './fonts';
import { amountBoxes } from './amountBoxes';
import { afterRender, rememberBoxes } from './textOutline';
import { recordingCanvas } from './textRuns';
import { fieldUnder, rememberHitBoxes, trackSections } from './posterSections';
import { playOn } from '../video/videoFlier';
import { recordVideo } from '../video/recordVideo';
import type { VideoLook, VideoSource } from '../video/videoLook';

const PERCENT = 100;

export async function downloadCanvas(canvas: HTMLCanvasElement, doc: FlierDoc, index: number, fonts: FontLoader = document.fonts): Promise<void> {
  await fontsReady(fonts);
  downloadBlob(exportPng(canvas), `flier-${String(index + 1)}-${doc.format}.png`);
}

function videoButton(canvas: HTMLCanvasElement, n: string, look: VideoLook): HTMLButtonElement {
  const label = FM('previews.downloadVideo');
  const node = textButton(label, `download-video-${n}`, () => {
    node.disabled = true;
    node.textContent = FM('previews.recording');
    const progress = (done: number): void => { node.textContent = FM('previews.recordingPct', String(Math.min(PERCENT, Math.round(done * PERCENT)))); };
    void recordVideo(canvas, { seconds: look.seconds, format: look.format, quality: look.quality }, progress).then(({ blob, ext }) => {
      downloadBlob(blob, `flier-${n}-video.${ext}`);
      node.textContent = label;
    }, () => { node.textContent = FM('previews.recordFailed'); }).finally(() => { node.disabled = false; });
  }, 'primary');
  return node;
}

function draw(doc: FlierDoc, assets: PosterAssets, canvas: HTMLCanvasElement): string | null {
  try {
    const boxes = render(doc, assets, recordingCanvas(canvas)).lineBoxes;
    rememberHitBoxes(canvas, boxes);
    rememberBoxes(canvas, amountBoxes(canvas, boxes));
    return null;
  } catch (e) {
    return e instanceof FlierDocError ? e.errors.join('; ') : String(e);
  }
}

function problem(doc: FlierDoc, error: string): HTMLParagraphElement {
  const hint = listHint(doc);
  if (hint !== null) return el('p', { class: 'muted', role: 'status', 'data-testid': 'list-hint', text: hint });
  return el('p', { class: 'error', role: 'alert', text: FM('form.invalid', error) });
}

const DOUBLE_TAP_MS = 300;

const nextTask = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, 0); });

function selectable(trim: HTMLElement, i: number, view: PreviewView): HTMLElement {
  const tap = { last: 0, timer: 0 };
  const canvas = trim.querySelector('canvas');
  if (canvas !== null) trackSections(trim, canvas);
  trim.addEventListener('click', (e) => {
    window.clearTimeout(tap.timer);
    view.select(i);
    const field = canvas === null ? undefined : fieldUnder(canvas, e);
    if (field !== undefined && e.detail < 2) tap.timer = window.setTimeout(() => view.edit?.(i, field), DOUBLE_TAP_MS);
  });
  trim.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    view.select(i);
  });
  trim.addEventListener('dblclick', () => { window.clearTimeout(tap.timer); view.enlarge(i, trim); });
  trim.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const twice = e.timeStamp - tap.last < DOUBLE_TAP_MS;
    tap.last = twice ? 0 : e.timeStamp;
    if (!twice) return;
    window.clearTimeout(tap.timer);
    view.enlarge(i, trim);
  });
  return trim;
}

/** Marks flier `index` selected (crop marks + aria-pressed) without redrawing. */
export function markSelected(container: HTMLElement, index: number): void {
  container.querySelectorAll('figure').forEach((figure, i) => {
    figure.classList.toggle('selected', i === index);
    figure.querySelector('.trim')?.setAttribute('aria-pressed', String(i === index));
  });
}

/** The Edit, Download and Delete buttons under flier `i` of `count`. */
export function previewCaption([i, count]: [number, number], view: PreviewView, download: () => void): HTMLElement {
  const n = String(i + 1);
  const edit = textButton(FM('previews.edit'), `edit-${n}`, () => view.select(i));
  edit.setAttribute('aria-label', FM('previews.editLabel', n));
  const remove = textButton(FM('previews.delete'), `delete-${n}`, () => view.remove?.(i));
  remove.setAttribute('aria-label', FM('previews.deleteLabel', n));
  remove.disabled = count < 2;
  const source = view.videos?.[i];
  const video = source === undefined ? [] : [videoButton(view.canvases?.[i] ?? el('canvas'), n, source.look)];
  return el('figcaption', { class: 'row' }, [edit, ...video, button('previews.download', `download-${n}`, download), remove]);
}

export interface PreviewView {
  selected: number;
  select: (i: number) => void;
  enlarge: (i: number, from: HTMLElement) => void;
  edit?: (i: number, field: string) => void;
  remove?: (i: number) => void;
  fonts?: FontLoader;
  pause?: () => Promise<void>;
  current?: () => boolean;
  videos?: readonly (VideoSource | undefined)[];
  canvases?: readonly HTMLCanvasElement[];
}

/** One live canvas per flier with edit and PNG download; the canvases in order, or null if a newer render took over. */
export async function renderPreviews(container: HTMLElement, docs: readonly FlierDoc[], assets: PosterAssets, view: PreviewView): Promise<HTMLCanvasElement[] | null> {
  const { selected, fonts = document.fonts, pause = nextTask, current = (): boolean => true } = view;
  await fontsReady(fonts);
  const canvases = docs.map(() => el('canvas', { role: 'img' }));
  const errors: (string | null)[] = [];
  for (const [i, doc] of docs.entries()) {
    await pause();
    if (!current()) return null;
    canvases[i].setAttribute('aria-label', doc.blocks.title);
    errors.push(draw(doc, assets, canvases[i]));
  }
  if (!current()) return null;
  const shown: PreviewView = { ...view, canvases };
  const figures = docs.map((doc, i) => {
    const canvas = canvases[i];
    const error = errors[i];
    const n = String(i + 1);
    const trim = el('div', { class: 'trim', role: 'button', tabindex: '0', 'aria-pressed': String(i === selected), 'aria-label': FM('previews.flier', n, doc.blocks.title) }, [canvas]);
    return el('figure', { class: i === selected ? 'selected' : '', 'data-testid': `preview-${n}` }, [
      error === null ? selectable(trim, i, view) : problem(doc, error),
      previewCaption([i, docs.length], shown, () => void downloadCanvas(canvas, doc, i)),
    ]);
  });
  container.replaceChildren(...figures);
  docs.forEach((doc, i) => { const source = view.videos?.[i]; if (source !== undefined && errors[i] === null) playOn(canvases[i], doc, assets, source); });
  afterRender();
  return canvases;
}
