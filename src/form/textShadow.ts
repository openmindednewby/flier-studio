import { PALETTES, PaletteId, type FlierDoc, type LineStyle, type TextShadow } from '@dloizides/poster-render';
import { ShadowMode } from './ShadowMode';

/** The shadow a text gets when first switched on: the night near-black, dense and wide enough to show in the preview. */
export const DEFAULT_SHADOW: TextShadow = { color: PALETTES[PaletteId.Night].background, opacity: 0.85, blur: 0.35, offsetX: 0, offsetY: 0.12 };

/** The doc with `shadow` as its flier-wide text shadow; undefined removes it. */
export function withFlierShadow(doc: FlierDoc, shadow: TextShadow | undefined): FlierDoc {
  const { textShadow: _old, ...rest } = doc;
  return shadow === undefined ? rest : { ...rest, textShadow: shadow };
}

/** How a line's shadow is set: the flier's, off (opacity 0) or its own. */
export function lineShadowMode(style: LineStyle): ShadowMode {
  if (style.shadow === undefined) return ShadowMode.Flier;
  return style.shadow.opacity === 0 ? ShadowMode.Off : ShadowMode.Custom;
}

/** The line shadow a mode stores: none for the flier's, opacity 0 for off, else the line's own or a copy of the flier's. */
export function shadowForMode(mode: ShadowMode, line: TextShadow | undefined, flier: TextShadow | undefined): TextShadow | undefined {
  if (mode === ShadowMode.Flier) return undefined;
  const base = line ?? flier ?? DEFAULT_SHADOW;
  if (mode === ShadowMode.Off) return { ...base, opacity: 0 };
  if (line !== undefined && line.opacity > 0) return line;
  return flier ?? DEFAULT_SHADOW;
}
