export const enum VideoFormat {
  Mp4 = 'mp4',
  Webm = 'webm',
}

export const VIDEO_FORMATS: readonly VideoFormat[] = [VideoFormat.Mp4, VideoFormat.Webm];

/** The format named by `value`, or MP4 when it names none. */
export const videoFormatOf = (value: string): VideoFormat => VIDEO_FORMATS.find((f) => f === value) ?? VideoFormat.Mp4;
