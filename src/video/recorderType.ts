const MP4 = 'video/mp4;codecs=avc1.640028';
const MP4_BASE = 'video/mp4;codecs=avc1';
const WEBM = 'video/webm;codecs=vp9';

export interface RecorderType {
  readonly mimeType: string;
  readonly ext: string;
}

const isSupported = (type: string): boolean => MediaRecorder.isTypeSupported(type);

/** The recording format: WebM VP9 first (Chrome MP4 recording froze the page), else MP4 for Safari. */
export function recorderType(supported: (type: string) => boolean = isSupported): RecorderType {
  const mimeType = [WEBM, MP4, MP4_BASE].find(supported) ?? WEBM;
  return { mimeType, ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
