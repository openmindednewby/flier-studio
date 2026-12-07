import { LAYOUT_CATALOGUE, type FlierDoc, type LayoutId } from '@dloizides/poster-render';
import { FM } from '../i18n/fm';
import { DEFAULT_SHADOW } from '../form/textShadow';
import { kizombaPreset } from '../presets/kizomba';
import { ThemeId } from '../theme/ThemeId';
import { toThemed, type FlierContent, type FlierStyle, type ThemedFlier } from '../theme/flierTheme';
import { DEFAULT_LOOK, type VideoLook } from '../video/videoLook';
import VIDEO_TEMPLATE from './videoTemplate.json';

export interface BuiltInTemplate {
  readonly key: string;
  readonly name: string;
  readonly flier: ThemedFlier;
}

export const DANCE_VIDEO_URL = '/video/kizomba-mix.mp4';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The owner's Saturday 13 December video flier: their text, sizes and tint, with a dark shadow over the class dancing. */
export function videoFlier(): ThemedFlier {
  const { content, style, videoLook } = clone(VIDEO_TEMPLATE) as { content: FlierContent; style: FlierStyle; videoLook: Partial<VideoLook> };
  const blocks = { ...content.blocks, script: FM('templates.videoDate') };
  return { themeId: ThemeId.KizombaClassic, content: { ...content, blocks, textShadow: DEFAULT_SHADOW }, style, video: DANCE_VIDEO_URL, videoLook: { ...DEFAULT_LOOK, ...videoLook } };
}

/** The 4 Kizomba preset fliers and the dance-video flier, one built-in template each. */
export function builtInTemplates(): BuiltInTemplate[] {
  const presets = kizombaPreset().map((doc, i) => ({ key: `kizomba-${String(i + 1)}`, name: FM('templates.builtInName', String(i + 1), FM(`layouts.${doc.layout}`)), flier: toThemed(doc) }));
  return [...presets, { key: 'kizomba-video', name: FM('templates.videoName'), flier: videoFlier() }];
}

/** The name a saved template gets: the typed name, else the flier title, else "Untitled template". */
export function defaultTemplateName(flier: ThemedFlier, typed = ''): string {
  const given = typed.trim();
  if (given !== '') return given;
  const title = flier.content.blocks.title.trim();
  return title === '' ? FM('templates.untitled') : title;
}

/** A blank flier in the chosen layout, in the first format that layout supports, Kizomba look kept. */
export function blankFlier(layout: LayoutId): ThemedFlier {
  const entry = LAYOUT_CATALOGUE.find((e) => e.id === layout) ?? LAYOUT_CATALOGUE[0];
  const [base] = kizombaPreset();
  const doc: FlierDoc = { version: 1, format: entry.formats[0], layout: entry.id, palette: base.palette, fonts: base.fonts, background: base.background, blocks: { title: FM('templates.blankTitle') } };
  return toThemed(doc);
}
