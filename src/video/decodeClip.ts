import type { ClipFrame } from './stepFrames';

const POOL = 2;

export interface Clip {
  readonly frameRate: number;
  readonly frames: () => AsyncIterable<ClipFrame>;
}

/** The clip at `url` decoded frame by frame in presentation order, with its own frame rate. */
export async function openClip(url: string): Promise<Clip> {
  const { ALL_FORMATS, CanvasSink, Input, UrlSource } = await import('mediabunny');
  const input = new Input({ source: new UrlSource(url), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (track === null) throw new Error('the clip has no video track');
  const { averagePacketRate } = await track.computePacketStats();
  const sink = new CanvasSink(track, { poolSize: POOL });
  async function* frames(): AsyncGenerator<ClipFrame> {
    for await (const { canvas, timestamp, duration } of sink.canvases()) yield { image: canvas, width: canvas.width, height: canvas.height, timestamp, duration };
  }
  return { frameRate: averagePacketRate, frames };
}
