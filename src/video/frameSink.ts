import { VideoFormat } from './VideoFormat';

const KEY_FRAME_SECONDS = 2;
const SOFTWARE = 'prefer-software';
const CODECS = { [VideoFormat.Mp4]: 'avc', [VideoFormat.Webm]: 'vp9' } as const;
const TYPES = { [VideoFormat.Mp4]: 'video/mp4', [VideoFormat.Webm]: 'video/webm' } as const;

export interface FrameSink {
  readonly add: (timestamp: number, duration: number) => Promise<void>;
  readonly finish: () => Promise<Blob>;
}

export interface SinkChoice {
  readonly format: VideoFormat;
  readonly bitrate: number;
  readonly frameRate: number;
}

/** True when this browser encodes `format` (MP4 H.264 or WebM VP9) with WebCodecs at the canvas size. */
export async function canEncode(canvas: HTMLCanvasElement, format: VideoFormat): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  const { canEncodeVideo } = await import('mediabunny');
  return canEncodeVideo(CODECS[format], { width: canvas.width, height: canvas.height, hardwareAcceleration: SOFTWARE });
}

/** A video file fed from `canvas`: each add captures the canvas as one frame at `timestamp` seconds. */
export async function frameSink(canvas: HTMLCanvasElement, choice: SinkChoice): Promise<FrameSink> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat } = await import('mediabunny');
  const target = new BufferTarget();
  const format = choice.format === VideoFormat.Mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat();
  const output = new Output({ format, target });
  const source = new CanvasSource(canvas, { codec: CODECS[choice.format], bitrate: choice.bitrate, keyFrameInterval: KEY_FRAME_SECONDS, hardwareAcceleration: SOFTWARE });
  output.addVideoTrack(source, { frameRate: choice.frameRate });
  await output.start();
  return {
    add: (timestamp, duration) => source.add(timestamp, duration),
    finish: async () => {
      source.close();
      await output.finalize();
      return new Blob([target.buffer ?? new ArrayBuffer(0)], { type: TYPES[choice.format] });
    },
  };
}
