import { PALETTES, PaletteId, render, type FlierDoc, type PosterAssets, type PosterCanvas, type PosterContext } from '@dloizides/poster-render';

const FPS = 30;
const BITS_PER_SECOND = 6_000_000;
const MS_PER_SECOND = 1000;
const VIDEO_FILTER = 'saturate(0.85) brightness(0.78) contrast(1.05)';
const SHADE = PALETTES[PaletteId.Night].background;
const BYTE = 255;
const HEX = 16;
const SHADE_STOPS: readonly (readonly [number, number])[] = [[0, 0.72], [0.3, 0.4], [0.62, 0.45], [1, 0.8]];
const MP4 = 'video/mp4;codecs=avc1';
const WEBM = 'video/webm;codecs=vp9';
const loops = new WeakMap<HTMLCanvasElement, HTMLVideoElement>();

const withAlpha = (hex: string, alpha: number): string => `${hex}${Math.round(alpha * BYTE).toString(HEX).padStart(2, '0')}`;

function bind(target: CanvasRenderingContext2D, key: string | symbol): unknown {
  const value: unknown = Reflect.get(target, key);
  return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value;
}

function groundless(ctx: CanvasRenderingContext2D, layer: HTMLCanvasElement): PosterContext {
  const fillRect = (x: number, y: number, w: number, h: number): void => {
    if (x <= 0 && y <= 0 && w >= layer.width && h >= layer.height) return;
    ctx.fillRect(x, y, w, h);
  };
  return new Proxy(ctx, {
    get: (target, key) => (key === 'fillRect' ? fillRect : bind(target, key)),
    set: (target, key, value) => Reflect.set(target, key, value),
  }) as unknown as PosterContext;
}

/** The poster drawn on a transparent canvas: the full-page ground fill is skipped. */
export function textLayer(doc: FlierDoc, assets: PosterAssets, size: { width: number; height: number }): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  const ctx = layer.getContext('2d');
  const page: PosterCanvas = {
    get width() { return layer.width; },
    set width(w: number) { layer.width = w; },
    get height() { return layer.height; },
    set height(h: number) { layer.height = h; },
    getContext: () => (ctx === null ? null : groundless(ctx, layer)),
  };
  layer.width = size.width;
  layer.height = size.height;
  render(doc, assets, page);
  return layer;
}

/** One frame: the faded video cropped to cover, a shade deepest at top and bottom, then the text layer. */
export function paintFrame(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, layer: HTMLCanvasElement): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = SHADE;
  ctx.fillRect(0, 0, width, height);
  if (video.videoWidth > 0) {
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const w = video.videoWidth * scale;
    const h = video.videoHeight * scale;
    ctx.filter = VIDEO_FILTER;
    ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h);
    ctx.filter = 'none';
  }
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  SHADE_STOPS.forEach(([at, alpha]) => shade.addColorStop(at, withAlpha(SHADE, alpha)));
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(layer, 0, 0);
}

function videoOf(url: string): HTMLVideoElement {
  const video = document.createElement('video');
  Object.assign(video, { src: url, muted: true, loop: true, playsInline: true, preload: 'auto' });
  return video;
}

/** Plays the flier's video behind its text on `canvas` until the canvas leaves the page. */
export function playOn(canvas: HTMLCanvasElement, doc: FlierDoc, assets: PosterAssets, url: string): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  const layer = textLayer(doc, assets, canvas);
  const video = videoOf(url);
  loops.set(canvas, video);
  const tick = (): void => {
    if (!canvas.isConnected) {
      video.pause();
      video.removeAttribute('src');
      return;
    }
    paintFrame(ctx, video, layer);
    requestAnimationFrame(tick);
  };
  video.addEventListener('loadeddata', () => requestAnimationFrame(tick), { once: true });
  void video.play().catch(() => undefined);
}

/** True when `canvas` plays a video flier. */
export const playsVideo = (canvas: HTMLCanvasElement): boolean => loops.has(canvas);

/** Records one full loop of the video flier on `canvas`: MP4 where the browser can, else WebM. */
export async function recordLoop(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: string }> {
  const video = loops.get(canvas);
  if (video === undefined) throw new Error('no video on this flier');
  const mimeType = MediaRecorder.isTypeSupported(MP4) ? MP4 : WEBM;
  const recorder = new MediaRecorder(canvas.captureStream(FPS), { mimeType, videoBitsPerSecond: BITS_PER_SECOND });
  const parts: Blob[] = [];
  recorder.addEventListener('dataavailable', (e) => parts.push(e.data));
  const stopped = new Promise<void>((resolve) => { recorder.addEventListener('stop', () => resolve(), { once: true }); });
  video.currentTime = 0;
  await video.play();
  recorder.start();
  await new Promise<void>((resolve) => { setTimeout(resolve, video.duration * MS_PER_SECOND); });
  recorder.stop();
  await stopped;
  return { blob: new Blob(parts, { type: mimeType.split(';')[0] }), ext: mimeType === MP4 ? 'mp4' : 'webm' };
}
