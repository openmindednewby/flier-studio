import type { ThemedFlier } from '../theme/flierTheme';
import type { AssetBook } from '../ui/assets';
import { templatesPanel } from '../ui/templatesPanel';
import { builtInTemplates } from './builtInTemplates';
import { templateActions } from './templateActions';
import { templateThumb } from './templateThumb';
import { TemplateStore } from './templateStore';

export interface TemplatesApp {
  add(flier: ThemedFlier): number;
  current(): { readonly flier: ThemedFlier; readonly thumb: string };
  status(message: string): void;
  assets?: AssetBook;
}

/** The Templates card wired to its on-device store; it lists My templates as soon as the store opens. */
export function templatesSection(app: TemplatesApp, store: TemplateStore = new TemplateStore()): HTMLElement {
  const refresh = (): void => void store.list().then((mine) => panel.show(mine), () => undefined);
  const builtIns = builtInTemplates();
  const panel = templatesPanel(builtIns, templateActions(store, { ...app, refresh }));
  const { assets } = app;
  if (assets !== undefined) builtIns.forEach((t, i) => void templateThumb(t.flier, assets).then((src) => panel.thumb(i, src), () => undefined));
  panel.show([]);
  refresh();
  return panel.card;
}
