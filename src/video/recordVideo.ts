import { openClip } from './decodeClip';
import { EncoderPath, encoderPath } from './EncoderPath';
import { canEncode, frameSink } from './frameSink';
import { recorderType } from './recorderType';
import { stepFrames } from './stepFrames';
import { loopOf, type Loop } from './videoFlier';
import { START_CLOCK, advance, playedMs, progressOf } from './videoLength';
import type { VideoFormat } from './VideoFormat';
import { bitrateOf, type VideoQuality } from './VideoQuality';

export interface Recorded {
  readonly blob: Blob;
  readonly ext: string;
}

export interface RecordChoice {
  readonly seconds: number;
  readonly format: VideoFormat;
  readonly quality: VideoQuality;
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
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrateOf(choice.quality) });
  const parts: Blob[] = [];
  recorder.addEventListener('dataavailable', (e) => parts.push(e.data));
  const stopped = new Promise<void>((resolve) => { recorder.addEventListener('stop', () => resolve(), { once: true }); });
  recorder.start();
  await drive(loop, choice.seconds, onProgress, () => track.requestFrame());
  recorder.stop();
  await stopped;
  return { blob: new Blob(parts, { type: mimeType.split(';')[0] }), ext };
}

async function viaWebCodecs(loop: Loop, canvas: HTMLCanvasElement, choice: RecordChoice, onProgress: OnProgress): Promise<Recorded> {
  const clip = await openClip(loop.url);
  const sink = await frameSink(canvas, { format: choice.format, bitrate: bitrateOf(choice.quality), frameRate: clip.frameRate });
  await stepFrames({ loop, clip, seconds: choice.seconds, sink }, onProgress);
  return { blob: await sink.finish(), ext: choice.format };
}

/** Records `seconds` of the video flier on `canvas` as MP4 or WebM at the clip's own frame rate, reporting progress. */
export async function recordVideo(canvas: HTMLCanvasElement, choice: RecordChoice, onProgress: OnProgress = () => undefined): Promise<Recorded> {
  const loop = loopOf(canvas);
  if (loop === undefined) throw new Error('no video on this flier');
  const path = encoderPath(await canEncode(canvas, choice.format));
  return path === EncoderPath.WebCodecs ? viaWebCodecs(loop, canvas, choice, onProgress) : viaRecorder(loop, canvas, choice, onProgress);
}
