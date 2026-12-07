import { FRAME_RATE, type FrameSink } from './mp4Sink';
import type { Loop } from './videoFlier';

export const SEEK_TIMEOUT_MS = 5000;

/** Clip time of each output frame of a `seconds`-long video at `fps`, wrapping at the clip's `duration`. */
export function frameTimes(seconds: number, fps: number, duration: number): number[] {
  const wraps = Number.isFinite(duration) && duration > 0;
  return Array.from({ length: Math.round(seconds * fps) }, (_, i) => (wraps ? (i / fps) % duration : i / fps));
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const settle = (error?: Error): void => {
      clearTimeout(timer);
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', failed);
      if (error === undefined) resolve();
      else reject(error);
    };
    const done = (): void => settle();
    const failed = (): void => settle(new Error('video seek failed'));
    const timer = setTimeout(() => settle(new Error('video seek timed out')), SEEK_TIMEOUT_MS);
    video.addEventListener('seeked', done);
    video.addEventListener('error', failed);
    video.currentTime = time;
  });
}

/** Paints and encodes every frame of `seconds` of the loop, seeking frame by frame so no frame is dropped. */
export async function stepFrames(loop: Loop, seconds: number, sink: Pick<FrameSink, 'add'>, onProgress: (done: number) => void): Promise<void> {
  const wasPlaying = !loop.video.paused;
  loop.video.pause();
  loop.onFrame = undefined;
  const times = frameTimes(seconds, FRAME_RATE, loop.video.duration);
  try {
    for (const [i, time] of times.entries()) {
      await seekTo(loop.video, time);
      loop.paint();
      await sink.add(i / FRAME_RATE);
      onProgress((i + 1) / times.length);
    }
  } finally {
    if (wasPlaying) void loop.video.play().catch(() => undefined);
  }
}
