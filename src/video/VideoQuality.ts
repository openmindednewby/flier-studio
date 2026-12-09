import BITRATES from './quality.json';

export const enum VideoQuality {
  Standard = 'standard',
  High = 'high',
  Best = 'best',
}

export const VIDEO_QUALITIES: readonly VideoQuality[] = [VideoQuality.Standard, VideoQuality.High, VideoQuality.Best];

/** The encoder bitrate in bits per second for `quality`. */
export const bitrateOf = (quality: VideoQuality): number => BITRATES[quality];

/** The quality named by `value`, or High when it names none. */
export const videoQualityOf = (value: string): VideoQuality => VIDEO_QUALITIES.find((q) => q === value) ?? VideoQuality.High;
