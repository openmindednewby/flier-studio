import { render, type PosterCanvas } from '@dloizides/poster-render';
import { toDoc, type ThemedFlier } from '../theme/flierTheme';
import type { AssetBook } from '../ui/assets';
import { paintFrame, textLayer, videoPicture } from '../video/videoFlier';
import { videoSourceOf } from '../video/videoLook';

const THUMB_PIXELS = 128;
const JPEG_QUALITY = 0.8;
const VIDEO_FRAME_AT = 3;

function videoFrame(url: string): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  Object.assign(video, { src: url, muted: true, preload: 'auto' });
  return new Promise((resolve, reject) => {
    video.addEventListener('loadeddata', () => { video.currentTime = VIDEO_FRAME_AT; }, { once: true });
    video.addEventListener('seeked', () => resolve(video), { once: true });
    video.addEventListener('error', () => reject(new Error(`video failed: ${url}`)), { once: true });
  });
}

/** A small JPEG of a template flier, with a frame of its video behind the text when it has one. */
export async function templateThumb(flier: ThemedFlier, assets: AssetBook): Promise<string> {
  const doc = toDoc(flier);
  const book = await assets.forDocs([doc]);
  const page = document.createElement('canvas');
  render(doc, book, page as unknown as PosterCanvas);
  const source = videoSourceOf(flier);
  const ctx = page.getContext('2d');
  if (source !== undefined && ctx !== null) paintFrame(ctx, videoPicture(await videoFrame(source.url)), textLayer(doc, book, page), source.look);
  const thumb = document.createElement('canvas');
  thumb.width = THUMB_PIXELS;
  thumb.height = Math.round((THUMB_PIXELS * page.height) / page.width);
  thumb.getContext('2d')?.drawImage(page, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', JPEG_QUALITY);
}
