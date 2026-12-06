import { LineTieKind, type FlierDoc } from '@dloizides/poster-render';
import { describe, expect, it } from 'vitest';
import { FIELD_LINES, TITLE_PAIR, resetLines, restyle, setSize, setTie, styleOf, tieOf } from './lineEdit';

const doc = (extra: Partial<FlierDoc> = {}): FlierDoc => ({ blocks: { title: 'KIZOMBA' }, ...extra }) as FlierDoc;

describe('restyle', () => {
  it('with a font on the venue field, styles all three venue lines', () => {
    const base = doc();

    const next = restyle(base, FIELD_LINES.venue, { font: 'Fraunces' });

    expect(Object.keys(next.lineStyles ?? {})).toEqual(['venue.0', 'venue.1', 'venue.2']);
  });

  it('with an undefined value, drops that override and the empty style', () => {
    const base = doc({ lineStyles: { title: { italic: true } } });

    const next = restyle(base, ['title'], { italic: undefined });

    expect(next.lineStyles).toBeUndefined();
  });
});

describe('resetLines', () => {
  it('with two styled fields, resets only the named lines', () => {
    const base = doc({ lineStyles: { title: { italic: true }, footer: { weight: 700 } } });

    const next = resetLines(base, ['title']);

    expect(next.lineStyles).toEqual({ footer: { weight: 700 } });
  });
});

describe('setSize', () => {
  it('with a typed 137%, sets that exact size', () => {
    const base = doc();

    const next = setSize(base, ['title'], 1.37);

    expect(styleOf(next, 'title').sizeScale).toBe(1.37);
  });

  it('with a fraction of a percent, rounds to the whole percent', () => {
    const base = doc();

    const next = setSize(base, ['title'], 1.234);

    expect(styleOf(next, 'title').sizeScale).toBe(1.23);
  });

  it('with 100%, drops the override', () => {
    const base = doc({ lineStyles: { title: { sizeScale: 1.4 } } });

    const next = setSize(base, ['title'], 1);

    expect(next.lineStyles).toBeUndefined();
  });

  it('with zero, stops at the smallest size, 1%', () => {
    const base = doc();

    const next = setSize(base, ['title'], 0);

    expect(styleOf(next, 'title').sizeScale).toBe(0.01);
  });

  it('with the title pair tied by size, keeps the tie', () => {
    const base = setTie(doc(), TITLE_PAIR, LineTieKind.Size);

    const next = setSize(base, ['title'], 1.2);

    expect(tieOf(next, TITLE_PAIR)).toBe(LineTieKind.Size);
  });
});

describe('setTie', () => {
  it('with Same size after Same width, keeps one tie of the size kind', () => {
    const base = setTie(doc(), TITLE_PAIR, LineTieKind.Width);

    const next = setTie(base, TITLE_PAIR, LineTieKind.Size);

    expect(next.lineTies).toEqual([{ kind: LineTieKind.Size, lines: ['title', 'titleBottom'] }]);
  });

  it('with no kind, unties the pair and drops the empty list', () => {
    const base = setTie(doc(), TITLE_PAIR, LineTieKind.Width);

    const next = setTie(base, TITLE_PAIR, undefined);

    expect(tieOf(next, TITLE_PAIR)).toBeUndefined();
    expect(next.lineTies).toBeUndefined();
  });
});
