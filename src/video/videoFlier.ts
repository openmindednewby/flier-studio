import { render, type FlierDoc, type PosterAssets, type PosterCanvas, type PosterContext } from '@dloizides/poster-render';
import { DEFAULT_LOOK, type VideoLook, type VideoSource } from './videoLook';

const CRISP = 'contrast(1.15) saturate(1.12)';
const MONO = 'grayscale(1)';
const BYTE = 255;
const HEX = 16;
const EDGE_STOPS: readonly (readonly [number, number])[] = [[0, 0.35], [0.3, 0], [0.62, 0.05], [1, 0.4]];

export interface Picture {
  readonly image: CanvasImageSource;
  readonly width: number;
  readonly height: number;
}

export interface Loop {
  readonly video: HTMLVideoElement;
  readonly url: string;
  readonly paint: () => void;
  readonly paintPicture: (picture: Picture) => void;
  onFrame?: () => void;
}

const loops = new WeakMap<HTMLCanvasElement, Loop>();

const withAlpha = (hex: string, alpha: number): string => `${hex}${Math.round(Math.min(1, alpha) * BYTE).toString(HEX).padStart(2, '0')}`;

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

/** The current frame of `video` as a picture to paint. */
export const videoPicture = (video: HTMLVideoElement): Picture => ({ image: video, width: video.videoWidth, height: video.videoHeight });

const filterOf = (look: VideoLook): string => [look.mono ? MONO : '', look.crisp ? CRISP : ''].filter(Boolean).join(' ') || 'none';

function drawCover(ctx: CanvasRenderingContext2D, picture: Picture, look: VideoLook): void {
  const { width, height } = ctx.canvas;
  if (picture.width === 0) return;
  const scale = Math.max(width / picture.width, height / picture.height);
  const w = picture.width * scale;
  const h = picture.height * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = filterOf(look);
  ctx.drawImage(picture.image, (width - w) / 2, (height - h) / 2, w, h);
  ctx.filter = 'none';
}

/** One frame: the video cropped to cover and darkened, the tint at the chosen fade, deeper at the edges, then the text. */
export function paintFrame(ctx: CanvasRenderingContext2D, picture: Picture, layer: HTMLCanvasElement, look: VideoLook): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = look.tint;
  ctx.fillRect(0, 0, width, height);
  drawCover(ctx, picture, look);
  ctx.fillStyle = withAlpha(DEFAULT_LOOK.tint, look.dim);
  ctx.fillRect(0, 0, width, height);
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  EDGE_STOPS.forEach(([at, extra]) => shade.addColorStop(at, withAlpha(look.tint, look.fade + extra)));
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(layer, 0, 0);
}

function videoOf(url: string): HTMLVideoElement {
  const video = document.createElement('video');
  Object.assign(video, { src: url, muted: true, loop: true, playsInline: true, preload: 'auto' });
  return video;
}

function onEveryFrame(video: HTMLVideoElement, alive: () => boolean, step: () => void): void {
  if ('requestVideoFrameCallback' in video) {
    const next = (): void => { if (alive()) { step(); video.requestVideoFrameCallback(next); } };
    video.requestVideoFrameCallback(next);
    return;
  }
  const tick = (): void => { if (alive()) { step(); requestAnimationFrame(tick); } };
  requestAnimationFrame(tick);
}

/** Plays the flier's video behind its text on `canvas`, one paint per video frame, until the canvas leaves the page. */
export function playOn(canvas: HTMLCanvasElement, doc: FlierDoc, assets: PosterAssets, source: VideoSource): void {
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  const layer = textLayer(doc, assets, canvas);
  const video = videoOf(source.url);
  const paintPicture = (picture: Picture): void => paintFrame(ctx, picture, layer, source.look);
  const loop: Loop = { video, url: source.url, paintPicture, paint: () => { paintPicture(videoPicture(video)); loop.onFrame?.(); } };
  loops.set(canvas, loop);
  const alive = (): boolean => {
    if (canvas.isConnected) return true;
    video.pause();
    video.removeAttribute('src');
    return false;
  };
  video.addEventListener('loadeddata', () => { loop.paint(); onEveryFrame(video, alive, loop.paint); }, { once: true });
  void video.play().catch(() => undefined);
}

/** The playing video loop on `canvas`, or undefined when that canvas shows no video. */
export const loopOf = (canvas: HTMLCanvasElement): Loop | undefined => loops.get(canvas);
