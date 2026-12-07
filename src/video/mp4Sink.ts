export const FRAME_RATE = 30;
const VIDEO_BITRATE = 12_000_000;
const KEY_FRAME_SECONDS = 2;
const MP4_TYPE = 'video/mp4';
const SOFTWARE = 'prefer-software';

export interface FrameSink {
  readonly add: (seconds: number) => Promise<void>;
  readonly finish: () => Promise<Blob>;
}

/** True when this browser encodes H.264 with WebCodecs at the canvas size. */
export async function canEncodeH264(canvas: HTMLCanvasElement): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  const { canEncodeVideo } = await import('mediabunny');
  return canEncodeVideo('avc', { width: canvas.width, height: canvas.height, hardwareAcceleration: SOFTWARE });
}

/** An MP4 (H.264) file fed from `canvas`: each add captures the canvas at that time in seconds. */
export async function mp4Sink(canvas: HTMLCanvasElement): Promise<FrameSink> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output } = await import('mediabunny');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: VIDEO_BITRATE, keyFrameInterval: KEY_FRAME_SECONDS, hardwareAcceleration: SOFTWARE });
  output.addVideoTrack(source, { frameRate: FRAME_RATE });
  await output.start();
  return {
    add: (seconds) => source.add(seconds, 1 / FRAME_RATE),
    finish: async () => {
      source.close();
      await output.finalize();
      return new Blob([target.buffer ?? new ArrayBuffer(0)], { type: MP4_TYPE });
    },
  };
}
