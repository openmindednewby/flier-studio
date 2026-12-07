import { VideoFormat } from './VideoFormat';

export const enum EncoderPath {
  WebCodecs = 'webcodecs',
  Recorder = 'recorder',
}

/** MP4 is encoded with WebCodecs H.264 when the browser has it; WebM, or MP4 without it, uses MediaRecorder. */
export function encoderPath(format: VideoFormat, h264: boolean): EncoderPath {
  return format === VideoFormat.Mp4 && h264 ? EncoderPath.WebCodecs : EncoderPath.Recorder;
}
