import { PALETTES, PaletteId, kizombaWorkshop, type TextShadow } from '@dloizides/poster-render';
import { describe, expect, it } from 'vitest';
import { ShadowMode } from './ShadowMode';
import { DEFAULT_SHADOW, lineShadowMode, shadowForMode, withFlierShadow } from './textShadow';

const RED: TextShadow = { color: PALETTES[PaletteId.Rose].accent, opacity: 0.4, blur: 0.2, offsetX: 0.1, offsetY: -0.1 };

describe('withFlierShadow', () => {
  it('with a shadow, sets it as the flier-wide text shadow', () => {
    const doc = withFlierShadow(kizombaWorkshop, RED);

    expect(doc.textShadow).toEqual(RED);
  });

  it('with undefined, removes the key so the saved flier has no shadow field', () => {
    const shadowed = withFlierShadow(kizombaWorkshop, RED);

    const doc = withFlierShadow(shadowed, undefined);

    expect('textShadow' in doc).toBe(false);
  });
});

describe('lineShadowMode', () => {
  it.each([
    [{}, ShadowMode.Flier],
    [{ shadow: { ...RED, opacity: 0 } }, ShadowMode.Off],
    [{ shadow: RED }, ShadowMode.Custom],
  ])('with style %j, returns %s', (style, expected) => {
    const mode = lineShadowMode(style);

    expect(mode).toBe(expected);
  });
});

describe('shadowForMode', () => {
  it('with the flier mode, stores no line shadow', () => {
    const shadow = shadowForMode(ShadowMode.Flier, RED, DEFAULT_SHADOW);

    expect(shadow).toBeUndefined();
  });

  it('with off, keeps the line look at opacity 0', () => {
    const shadow = shadowForMode(ShadowMode.Off, RED, DEFAULT_SHADOW);

    expect(shadow).toEqual({ ...RED, opacity: 0 });
  });

  it('with custom and no line shadow, starts from the flier shadow', () => {
    const shadow = shadowForMode(ShadowMode.Custom, undefined, RED);

    expect(shadow).toEqual(RED);
  });

  it('with custom after off, does not stay invisible and starts from the default', () => {
    const shadow = shadowForMode(ShadowMode.Custom, { ...RED, opacity: 0 }, undefined);

    expect(shadow).toEqual(DEFAULT_SHADOW);
  });

  it('with custom and a visible line shadow, keeps it', () => {
    const shadow = shadowForMode(ShadowMode.Custom, RED, DEFAULT_SHADOW);

    expect(shadow).toBe(RED);
  });
});
