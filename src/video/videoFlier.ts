import { render, type FlierDoc, type PosterAssets, type PosterCanvas, type PosterContext } from '@dloizides/poster-render';
import { DEFAULT_LOOK, type VideoLook, type VideoSource } from './videoLook';

const BITS_PER_SECOND = 16_000_000;
const MS_PER_SECOND = 1000;
const DARKEN = 0.3;
const BYTE = 255;
const HEX = 16;
const EDGE_STOPS: readonly (readonly [number, number])[] = [[0, 0.35], [0.3, 0], [0.62, 0.05], [1, 0.4]];
const MP4 = 'video/mp4;codecs=avc1.640028';
const MP4_BASE = 'video/mp4;codecs=avc1';
const WEBM = 'video/webm;codecs=vp9';

interface Loop {
  readonly video: HTMLVideoElement;
  readonly paint: () => void;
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

function drawCover(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, mono: boolean): void {
  const { width, height } = ctx.canvas;
  if (video.videoWidth === 0) return;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = mono ? 'grayscale(1)' : 'none';
  ctx.drawImage(video, (width - w) / 2, (height - h) / 2, w, h);
  ctx.filter = 'none';
}

/** One frame: the video cropped to cover and darkened, the tint at the chosen fade, deeper at the edges, then the text. */
export function paintFrame(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, layer: HTMLCanvasElement, look: VideoLook): void {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = look.tint;
  ctx.fillRect(0, 0, width, height);
  drawCover(ctx, video, look.mono);
  ctx.fillStyle = withAlpha(DEFAULT_LOOK.tint, DARKEN);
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
  const loop: Loop = { video, paint: () => { paintFrame(ctx, video, layer, source.look); loop.onFrame?.(); } };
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

function recorderType(): string {
  return [MP4, MP4_BASE, WEBM].find((type) => MediaRecorder.isTypeSupported(type)) ?? WEBM;
}

/** Records one loop of the video flier on `canvas`, one recorded frame per video frame; MP4 where possible, else WebM. */
export async function recordLoop(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: string }> {
  const loop = loops.get(canvas);
  if (loop === undefined) throw new Error('no video on this flier');
  const mimeType = recorderType();
  const stream = canvas.captureStream(0);
  const [track] = stream.getVideoTracks() as CanvasCaptureMediaStreamTrack[];
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITS_PER_SECOND });
  const parts: Blob[] = [];
  recorder.addEventListener('dataavailable', (e) => parts.push(e.data));
  const stopped = new Promise<void>((resolve) => { recorder.addEventListener('stop', () => resolve(), { once: true }); });
  loop.video.pause();
  loop.video.currentTime = 0;
  loop.onFrame = (): void => track.requestFrame();
  recorder.start();
  await loop.video.play();
  await new Promise<void>((resolve) => { setTimeout(resolve, loop.video.duration * MS_PER_SECOND); });
  recorder.stop();
  loop.onFrame = undefined;
  await stopped;
  return { blob: new Blob(parts, { type: mimeType.split(';')[0] }), ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
