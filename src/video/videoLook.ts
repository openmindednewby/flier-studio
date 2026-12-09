import TINTS from './tints.json';
import { DEFAULT_SECONDS } from './videoLength';
import { VideoFormat } from './VideoFormat';
import { VideoQuality } from './VideoQuality';

export const TINT_SWATCHES: Readonly<Record<string, string>> = TINTS;

/** How the video behind a flier is coloured (shade, fade, darken, mono, crisp) and downloaded (length, format, quality). */
export interface VideoLook {
  tint: string;
  fade: number;
  dim: number;
  mono: boolean;
  crisp: boolean;
  seconds: number;
  format: VideoFormat;
  quality: VideoQuality;
}

export interface VideoSource {
  url: string;
  look: VideoLook;
}

export const DEFAULT_LOOK: VideoLook = { tint: TINTS.night, fade: 0.4, dim: 0.3, mono: false, crisp: false, seconds: DEFAULT_SECONDS, format: VideoFormat.Mp4, quality: VideoQuality.High };
export const FADE_RANGE = { min: 0, max: 0.9, step: 0.05 } as const;
export const DIM_RANGE = { min: 0, max: 0.6, step: 0.05 } as const;

/** The flier's video and its look, or undefined when the flier has no video. */
export function videoSourceOf(flier: { readonly video?: string; readonly videoLook?: VideoLook }): VideoSource | undefined {
  return flier.video === undefined ? undefined : { url: flier.video, look: { ...DEFAULT_LOOK, ...flier.videoLook } };
}
