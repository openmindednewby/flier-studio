import { DEFAULT_CSS_VAR_NAMES, FLIER_TOKENS, toCssVars } from '@dloizides/design-tokens';
import { PictureAnchor, roleOrder, type FlierDoc } from '@dloizides/poster-render';
import { cutPicture, cutoutFile, inFlight, lazy } from './cutout/cutoutFlow';
import { draftActions } from './drafts/draftActions';
import { DraftAutosave } from './drafts/draftAutosave';
import { DraftStore, type Draft } from './drafts/draftStore';
import { applySetting } from './form/allSettings';
import { applyText, blocksToText } from './form/docEdit';
import { EditScope } from './form/EditScope';
import { applyMatches, type ReplaceMatch } from './form/replaceText';
import type { SettingId } from './form/SettingId';
import { nextDocs } from './form/sharedFields';
import { withGenerated } from './form/generatedFlier';
import { applyTheme, withDocs } from './form/themeScope';
import { templatesSection } from './templates/templatesSection';
import { FM } from './i18n/fm';
import { plural } from './i18n/plural';
import { kizombaPreset } from './presets/kizomba';
import { PresetChoice } from './presets/PresetChoice';
import { asksFirst, firstShown, presetFliers, presetStatusKey, savesDraftFirst } from './presets/presetPick';
import { importShared } from './share/importShared';
import { decodeShare, shareFragmentOf } from './share/shareCodec';
import { ConfigStore } from './store/configStore';
import { RoleStyleStore } from './store/roleStyleStore';
import { withRoleStyles } from './form/textRoles';
import { ImageStore } from './store/imageStore';
import { FlierStore } from './store/flierStore';
import { cloneFlier, toDoc, toThemed } from './theme/flierTheme';
import { brandCssVars } from './theme/brandVars';
import { themeById } from './theme/themes';
import { allFliersCard } from './ui/allFliersPanel';
import { AssetBook } from './ui/assets';
import { brandHeading } from './ui/brandHeader';
import { renderConfigPanel } from './ui/configPanel';
import { button, el } from './ui/dom';
import { draftTime, draftsPanel, thumbOf } from './ui/draftsPanel';
import { createMiniPreview } from './ui/miniPreview';
import { focusInitial, renderForm, sortTextFields } from './ui/formView';
import { appendVideoGroup, videoSourceOf } from './ui/videoControls';
import { downloadCanvas, markSelected, renderPreviews } from './ui/previews';
import { renderGate } from './ui/renderGate';
import { renderPromptPanel } from './ui/promptPanel';
import { PanelKey } from './ui/PanelKey';
import { aiEntry, sectionRail } from './ui/sectionNav';
import { boxesOf } from './ui/textOutline';
import { UploadKind } from './ui/UploadKind';
import './ui/styles.css';
import './ui/sidebar.css';
import './ui/lineTools.css';

const RENDER_DELAY_MS = 150;
const DOWNLOAD_GAP_MS = 300;
const DESKTOP_MIN = 1024;

const working = new FlierStore();
const roleStore = new RoleStyleStore();
const state = { fliers: working.load() ?? kizombaPreset().map((d) => toThemed(d)), selected: 0, scope: EditScope.This, canvases: [] as HTMLCanvasElement[], roles: roleStore.load() };
const docsOf = (): FlierDoc[] => state.fliers.map(toDoc);
const assets = new AssetBook(new ImageStore());
const configs = new ConfigStore();

document.head.append(el('style', { text: `${toCssVars(FLIER_TOKENS, DEFAULT_CSS_VAR_NAMES)}\n${brandCssVars()}` }));
if (window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';

const status = el('p', { class: 'muted', role: 'status', 'aria-live': 'polite', 'data-testid': 'status' });
const formBox = el('section', { class: 'card', id: 'flier-form', 'data-testid': 'flier-form' });
const previewGrid = el('div', { class: 'preview-grid', id: 'preview-grid', role: 'group', 'aria-label': FM('previews.grid'), 'data-testid': 'preview-grid' });
const configBox = el('section', { class: 'card', id: 'saved-configs', 'data-testid': 'saved-configs' });
const promptBox = el('section', { class: 'card', id: 'generate', 'data-testid': 'generate' });
const mini = createMiniPreview({ seeAll: () => previewGrid.closest('section')?.scrollIntoView({ block: 'start' }) });
const allFliers = allFliersCard({
  theme: () => state.fliers[state.selected].themeId,
  setTheme: (id) => setTheme(id),
  scope: () => state.scope,
  setScope: (scope) => { state.scope = scope; },
  add: () => { state.fliers.push(cloneFlier(state.fliers[state.selected])); select(state.fliers.length - 1); },
  docs: docsOf,
  setSetting: (id, value) => setSetting(id, value),
  openGenerate: () => rail.show(PanelKey.Ai, true),
  replace: (ticked, replacement) => void replaceText(ticked, replacement),
  roleStyles: () => state.roles,
  setRoleStyles: (roles) => { state.roles = roles; roleStore.save(roles); refreshPreviews(); },
  drawnRoles,
  orderDoc: () => docsOf()[state.selected],
  reorder: (edit, everyFlier) => { state.fliers = withDocs(state.fliers, docsOf().map((d, i) => (everyFlier || i === state.selected ? edit(d) : d))); showForm(); refreshPreviews(); },
}, previewGrid);
const draftStore = new DraftStore();
const drafts = draftsPanel(draftActions(draftStore, { restore: (draft) => restore(draft), refresh: () => showDrafts(), failed: (message) => { status.textContent = message; } }));
const autosave = new DraftAutosave(draftStore, {
  saved: () => showDrafts(),
  full: () => { status.textContent = FM('drafts.full'); },
  failed: (reason) => { status.textContent = FM('drafts.failed', reason); },
});
const templates = templatesSection({
  add: (flier) => { state.fliers.push(cloneFlier(flier)); select(state.fliers.length - 1); return state.fliers.length; },
  current: () => ({ flier: state.fliers[state.selected], thumb: thumbOf(state.canvases[state.selected]) }),
  assets, status: (message) => { status.textContent = message; },
});

const rail = sectionRail({ [PanelKey.All]: allFliers.card, [PanelKey.Form]: formBox, [PanelKey.Drafts]: drafts.card, [PanelKey.Templates]: templates, [PanelKey.Ai]: promptBox, [PanelKey.Configs]: configBox }, previewGrid);

function showDrafts(): void {
  draftStore.list().then((list) => drafts.show(list), () => undefined);
}

let timer: number | undefined;
const nextRender = renderGate();
function refreshPreviews(): void {
  working.save(state.fliers);
  const docs = docsOf().map((d) => withRoleStyles(d, state.roles));
  window.clearTimeout(timer);
  const current = nextRender();
  previewGrid.dataset.render = 'pending';
  timer = window.setTimeout(async () => {
    const book = await assets.forDocs(docs);
    const canvases = current() ? await renderPreviews(previewGrid, docs, book, { selected: state.selected, select: pick, enlarge, edit: editSection, remove: removeFlier, current, videos: state.fliers.map(videoSourceOf) }) : null;
    if (canvases === null) return;
    state.canvases = canvases;
    mini.update(state.canvases[state.selected], state.selected, docs.length);
    allFliers.update(docs.length);
    sortTextFields(formBox, drawnRoles());
    void autosave.save(state.fliers, thumbOf(state.canvases[0]));
    previewGrid.dataset.render = 'done';
  }, RENDER_DELAY_MS);
}

function drawnRoles(): string[] {
  return roleOrder((state.canvases[state.selected] as HTMLCanvasElement | undefined) === undefined ? {} : boxesOf(state.canvases[state.selected]) ?? {});
}

function removeFlier(i: number): void { if (state.fliers.length > 1) { state.fliers.splice(i, 1); select(Math.max(0, i <= state.selected ? state.selected - 1 : state.selected)); } }
function showForm(): void {
  const docs = docsOf();
  renderForm(formBox, docs[state.selected], [state.selected + 1, docs.length], {
    change: (doc) => { const reshaped = doc.format !== docs[state.selected].format; state.fliers = withDocs(state.fliers, nextDocs(state.scope, docsOf(), state.selected, doc)); if (reshaped) showForm(); refreshPreviews(); },
    upload: (kind, file) => void uploads.track(upload(kind, file)),
    removeBackground: () => void removeBackground(),
    restyleAll: (edit) => { state.fliers = withDocs(state.fliers, docsOf().map(edit)); refreshPreviews(); },
    remove: () => removeFlier(state.selected),
  });
  appendVideoGroup(formBox, state.fliers[state.selected], (look) => { state.fliers[state.selected].videoLook = look; showForm(); refreshPreviews(); });
  sortTextFields(formBox, drawnRoles());
}

async function upload(kind: UploadKind, file: File): Promise<void> {
  const id = await assets.upload(file, kind);
  const docs = docsOf();
  const doc = docs[state.selected];
  if (kind === UploadKind.Logo) doc.logo = { imageId: id };
  else doc.picture = { anchor: doc.picture?.anchor ?? PictureAnchor.Bottom, scale: doc.picture?.scale ?? 1, imageId: id };
  state.fliers = withDocs(state.fliers, docs);
  showForm();
  refreshPreviews();
}

const uploads = inFlight();
const remover = lazy(async () => (await import('@dloizides/background-removal')).createBackgroundRemover(__BG_REMOVAL_URLS__));

async function removeBackground(): Promise<void> {
  const { openCutoutDialog } = await import('./ui/cutoutDialog');
  const cut = async (): Promise<Awaited<ReturnType<typeof cutPicture>>> => { await uploads.settled(); return cutPicture(docsOf()[state.selected].picture?.imageId, { sourceOf: (id) => assets.sourceOf(id), remover }); };
  openCutoutDialog({ cut, use: (png) => void upload(UploadKind.Picture, cutoutFile(png)) });
}

function select(index: number): void {
  state.selected = index;
  showForm();
  refreshPreviews();
}

function pick(index: number): void {
  state.selected = index;
  showForm();
  markSelected(previewGrid, index);
  mini.update(state.canvases[index], index, state.fliers.length);
  allFliers.update(state.fliers.length);
}

function enlarge(index: number, from: HTMLElement): void {
  pick(index);
  mini.enlarge(state.canvases[index], index, from);
}

function editSection(index: number, field: string): void {
  pick(index);
  rail.show(PanelKey.Form);
  document.querySelector<HTMLElement>(`[data-testid="style-${field}"]`)?.click();
}

function restore(draft: Draft): void {
  state.fliers = draft.fliers.map((f) => cloneFlier(f));
  select(0);
  status.textContent = FM('drafts.restored', draftTime(draft));
}

function setTheme(id: string): void {
  const theme = themeById(id);
  if (theme === undefined) return;
  state.fliers = applyTheme(EditScope.All, state.fliers, state.selected, theme);
  showForm();
  refreshPreviews();
}

function setSetting(id: SettingId, value: string): void {
  state.fliers = withDocs(state.fliers, applySetting(docsOf(), id, value));
  showForm();
  refreshPreviews();
}

async function replaceText(ticked: readonly ReplaceMatch[], replacement: string): Promise<void> {
  if (!(await autosave.save(state.fliers, thumbOf(state.canvases[0])))) return;
  const docs = docsOf();
  const texts = applyMatches(docs.map(blocksToText), ticked, replacement);
  const touched = new Set(ticked.map((m) => m.flier));
  state.fliers = withDocs(state.fliers, docs.map((d, i) => (touched.has(i) ? applyText(d, texts[i]) : d)));
  status.textContent = FM('replace.done', plural('replace.matches', ticked.length));
  showForm();
  refreshPreviews();
}

function apply(docs: FlierDoc[], themes?: readonly string[] | null): void {
  state.fliers = docs.map((d, i) => toThemed(d, themeById(themes?.[i] ?? '')?.id));
  select(0);
}

async function choosePreset(choice: PresetChoice): Promise<void> {
  const before = state.fliers.length;
  const key = presetStatusKey(choice, before);
  if (key === null) return;
  if (savesDraftFirst(choice, before) && !(await autosave.save(state.fliers, thumbOf(state.canvases[0])))) return;
  const preset = kizombaPreset().map((d) => toThemed(d));
  state.fliers = presetFliers(state.fliers, preset, choice);
  select(firstShown(choice, before));
  status.textContent = FM(key, String(preset.length));
}

async function loadPreset(): Promise<void> {
  const choose = (choice: PresetChoice): void => void choosePreset(choice);
  if (!asksFirst(state.fliers.length)) { choose(PresetChoice.Replace); return; }
  const { openPresetDialog } = await import('./ui/presetDialog');
  openPresetDialog([state.fliers.length, kizombaPreset().length], choose);
}

function renderConfigs(): void {
  renderConfigPanel(configBox, configs, { current: docsOf, currentThemes: () => state.fliers.map((f) => f.themeId), apply, preset: () => void loadPreset(), status: (m) => { status.textContent = m; } });
}

async function checkShare(): Promise<void> {
  const fragment = shareFragmentOf(location.hash);
  if (fragment === null) return;
  const decoded = await decodeShare(fragment);
  const { openImportDialog } = await import('./ui/importDialog');
  openImportDialog(decoded, {
    accept: (docs, themes) => { const names = importShared(configs, docs, themes); renderConfigs(); status.textContent = FM('share.imported', String(names.length)); },
    closed: () => history.replaceState(null, '', location.pathname + location.search),
  });
}

async function downloadAll(): Promise<void> {
  const docs = docsOf();
  for (const [i, canvas] of state.canvases.entries()) {
    await downloadCanvas(canvas, docs[i], i);
    await new Promise((r) => setTimeout(r, DOWNLOAD_GAP_MS));
  }
}

async function start(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) return;
  const measure = new URLSearchParams(location.search).get('measure');
  if (measure === 'llm' || measure === 'tiers') {
    const live = el('pre', { 'data-testid': 'measure-progress', 'aria-live': 'polite' });
    const out = el('pre', { 'data-testid': 'measure' });
    app.replaceChildren(live, out);
    await (measure === 'tiers' ? (await import('./ui/tiersPage')).runTiersMeasure(out, live) : (await import('./ui/measurePage')).runModelMeasure(out, live));
    return;
  }
  const previews = el('section', { class: 'previews', 'data-testid': 'previews' }, [
    previewGrid,
    el('p', { class: 'muted', 'data-testid': 'select-hint', text: FM('previews.hint') }),
  ]);
  const topRow = el('div', { class: 'top-row' }, [brandHeading(document.documentElement.dataset.theme === 'dark'), button('previews.downloadAll', 'download-all', () => void downloadAll(), 'primary')]);
  app.replaceChildren(
    el('header', {}, [topRow, el('p', { class: 'lead', text: FM('app.lead') }), aiEntry(() => rail.show(PanelKey.Ai, true)), status]),
    rail.nav,
    el('main', {}, [el('div', { class: 'controls' }, [allFliers.card, formBox, drafts.card, templates, promptBox, configBox]), previews]),
    mini.bar,
    mini.sheet,
  );
  renderPromptPanel(promptBox, (doc) => { state.fliers = withGenerated(state.fliers, doc); select(state.fliers.length - 1); });
  renderConfigs();
  showDrafts();
  rail.show(PanelKey.Form);
  select(0);
  if (window.innerWidth >= DESKTOP_MIN) focusInitial(formBox);
  window.addEventListener('hashchange', () => void checkShare());
  await checkShare();
}

void start();
