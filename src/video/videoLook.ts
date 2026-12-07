import TINTS from './tints.json';
import { DEFAULT_SECONDS } from './videoLength';
import { VideoFormat } from './VideoFormat';

export const TINT_SWATCHES: Readonly<Record<string, string>> = TINTS;

/** How the video behind a flier is coloured (shade, fade, black and white) and downloaded (length, format). */
export interface VideoLook {
  tint: string;
  fade: number;
  mono: boolean;
  seconds: number;
  format: VideoFormat;
}

export interface VideoSource {
  url: string;
  look: VideoLook;
}

export const DEFAULT_LOOK: VideoLook = { tint: TINTS.night, fade: 0.4, mono: false, seconds: DEFAULT_SECONDS, format: VideoFormat.Mp4 };
export const FADE_RANGE = { min: 0, max: 0.9, step: 0.05 } as const;

/** The flier's video and its look, or undefined when the flier has no video. */
export function videoSourceOf(flier: { readonly video?: string; readonly videoLook?: VideoLook }): VideoSource | undefined {
  return flier.video === undefined ? undefined : { url: flier.video, look: { ...DEFAULT_LOOK, ...flier.videoLook } };
}
