import { LineTieKind, type FlierDoc } from '@dloizides/poster-render';
import { TITLE_PAIR, scaleOf, setSize, setTie, tieOf } from '../form/lineEdit';
import { FM } from '../i18n/fm';
import { el, textButton } from './dom';
import { sizeControl } from './sizeControl';

export interface LineHost {
  doc(): FlierDoc;
  apply(next: FlierDoc): void;
}

const NAMES: Readonly<Record<string, string>> = { title: 'form.title', titleBottom: 'form.titleBottom' };

const SLIDER = { min: 0.2, max: 3 };
const TYPED = { min: 0.1, max: 5 };

function sizeRow(key: string, host: LineHost, redraw: (focus: string) => void): HTMLElement {
  const name = FM(NAMES[key] ?? key);
  const doc = host.doc();
  const text = key === 'title' ? doc.blocks.title : doc.blocks.titleBottom ?? '';
  const control = sizeControl({
    name: FM('lines.sizeOf', name),
    scale: scaleOf(doc, key),
    slider: SLIDER,
    typed: TYPED,
    ids: { range: `line-size-slider-${key}`, number: `line-size-${key}`, smaller: `line-smaller-${key}`, larger: `line-larger-${key}` },
    live: (scale) => host.apply(setSize(host.doc(), [key], scale)),
    commit: (scale, focus) => { host.apply(setSize(host.doc(), [key], scale)); redraw(focus); },
  });
  return el('div', { class: 'line-size' }, [el('span', {}, [el('b', { text: name }), el('small', { text })]), control]);
}

function tieRow(host: LineHost, redraw: (focus: string) => void): HTMLElement {
  const now = tieOf(host.doc(), TITLE_PAIR);
  const tie = (kind: LineTieKind, labelKey: string, testId: string): HTMLButtonElement => {
    const node = textButton(FM(labelKey), testId, () => { host.apply(setTie(host.doc(), TITLE_PAIR, tieOf(host.doc(), TITLE_PAIR) === kind ? undefined : kind)); redraw(testId); });
    node.setAttribute('aria-pressed', String(now === kind));
    return node;
  };
  return el('div', { class: 'line-link', role: 'group', 'aria-label': FM('lines.link') }, [
    tie(LineTieKind.Width, 'lines.sameWidth', 'line-same-width'),
    tie(LineTieKind.Size, 'lines.sameSize', 'line-same-size'),
  ]);
}

/** "Line sizes on this flier": size controls for Title and Second title with Same width / Same size between them. */
export function lineSizesBox(host: LineHost): HTMLElement {
  const box = el('div', { class: 'line-sizes', 'data-testid': 'line-sizes', role: 'group', 'aria-labelledby': 'line-sizes-head' });
  const redraw = (focus: string): void => {
    box.replaceChildren(
      el('p', { id: 'line-sizes-head', class: 'line-sizes-head', text: FM('lines.heading') }),
      el('div', { class: 'line-list' }, [sizeRow('title', host, redraw), tieRow(host, redraw), sizeRow('titleBottom', host, redraw)]),
      el('p', { class: 'muted line-note', text: FM('lines.note') }),
    );
    if (focus !== '') box.querySelector<HTMLElement>(`[data-testid="${focus}"]`)?.focus();
  };
  redraw('');
  return box;
}
