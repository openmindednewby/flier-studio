import { VideoFormat } from './VideoFormat';

const MP4 = 'video/mp4;codecs=avc1.640028';
const MP4_BASE = 'video/mp4;codecs=avc1';
const WEBM = 'video/webm;codecs=vp9';
const ORDER: Readonly<Record<VideoFormat, readonly string[]>> = { [VideoFormat.Mp4]: [MP4, MP4_BASE, WEBM], [VideoFormat.Webm]: [WEBM, MP4, MP4_BASE] };

export interface RecorderType {
  readonly mimeType: string;
  readonly ext: string;
}

const isSupported = (type: string): boolean => MediaRecorder.isTypeSupported(type);

/** The MediaRecorder format: the chosen one when the browser records it, else the other. */
export function recorderType(format: VideoFormat, supported: (type: string) => boolean = isSupported): RecorderType {
  const mimeType = ORDER[format].find(supported) ?? WEBM;
  return { mimeType, ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
