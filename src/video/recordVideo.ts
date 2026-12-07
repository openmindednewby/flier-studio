import { EncoderPath, encoderPath } from './EncoderPath';
import { canEncodeH264, mp4Sink } from './mp4Sink';
import { recorderType } from './recorderType';
import { loopOf, type Loop } from './videoFlier';
import { START_CLOCK, advance, playedMs, progressOf } from './videoLength';
import type { VideoFormat } from './VideoFormat';

const BITS_PER_SECOND = 16_000_000;
const MS_PER_SECOND = 1000;

export interface Recorded {
  readonly blob: Blob;
  readonly ext: string;
}

export interface RecordChoice {
  readonly seconds: number;
  readonly format: VideoFormat;
}

type OnProgress = (done: number) => void;

/** Plays the loop from the start, calling `frame` per painted frame until `seconds` of clip have played. */
export function drive(loop: Loop, seconds: number, onProgress: OnProgress, frame: (elapsedMs: number) => void): Promise<void> {
  loop.video.pause();
  loop.video.currentTime = 0;
  return new Promise<void>((resolve, reject) => {
    let clock = START_CLOCK;
    loop.onFrame = (): void => {
      clock = advance(clock, loop.video.currentTime, loop.video.duration);
      const elapsed = playedMs(clock);
      const { done, finished } = progressOf(elapsed, seconds);
      onProgress(done);
      if (!finished) { frame(elapsed); return; }
      loop.onFrame = undefined;
      resolve();
    };
    loop.video.play().catch((e: unknown) => { loop.onFrame = undefined; reject(e instanceof Error ? e : new Error(String(e))); });
  });
}

async function viaRecorder(loop: Loop, canvas: HTMLCanvasElement, choice: RecordChoice, onProgress: OnProgress): Promise<Recorded> {
  const { mimeType, ext } = recorderType(choice.format);
  const stream = canvas.captureStream(0);
  const [track] = stream.getVideoTracks() as CanvasCaptureMediaStreamTrack[];
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITS_PER_SECOND });
  const parts: Blob[] = [];
  recorder.addEventListener('dataavailable', (e) => parts.push(e.data));
  const stopped = new Promise<void>((resolve) => { recorder.addEventListener('stop', () => resolve(), { once: true }); });
  recorder.start();
  await drive(loop, choice.seconds, onProgress, () => track.requestFrame());
  recorder.stop();
  await stopped;
  return { blob: new Blob(parts, { type: mimeType.split(';')[0] }), ext };
}

async function viaWebCodecs(loop: Loop, canvas: HTMLCanvasElement, seconds: number, onProgress: OnProgress): Promise<Recorded> {
  const sink = await mp4Sink(canvas);
  const queue = { busy: false, all: [] as Promise<void>[] };
  await drive(loop, seconds, onProgress, (elapsed) => {
    if (queue.busy) return;
    queue.busy = true;
    queue.all.push(sink.add(elapsed / MS_PER_SECOND).finally(() => { queue.busy = false; }));
  });
  await Promise.all(queue.all);
  return { blob: await sink.finish(), ext: 'mp4' };
}

/** Records `seconds` of the video flier on `canvas` as MP4 (WebCodecs H.264) or WebM, reporting the share done. */
export async function recordVideo(canvas: HTMLCanvasElement, choice: RecordChoice, onProgress: OnProgress = () => undefined): Promise<Recorded> {
  const loop = loopOf(canvas);
  if (loop === undefined) throw new Error('no video on this flier');
  const path = encoderPath(choice.format, await canEncodeH264(canvas));
  return path === EncoderPath.WebCodecs ? viaWebCodecs(loop, canvas, choice.seconds, onProgress) : viaRecorder(loop, canvas, choice, onProgress);
}
