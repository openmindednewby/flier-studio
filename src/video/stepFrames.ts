import { FRAME_RATE, type FrameSink } from './mp4Sink';
import type { Loop } from './videoFlier';

/** Clip time of each output frame of a `seconds`-long video at `fps`, wrapping at the clip's `duration`. */
export function frameTimes(seconds: number, fps: number, duration: number): number[] {
  const wraps = Number.isFinite(duration) && duration > 0;
  return Array.from({ length: Math.round(seconds * fps) }, (_, i) => (wraps ? (i / fps) % duration : i / fps));
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const failed = (): void => reject(new Error('video seek failed'));
    video.addEventListener('seeked', () => { video.removeEventListener('error', failed); resolve(); }, { once: true });
    video.addEventListener('error', failed, { once: true });
    video.currentTime = time;
  });
}

/** Paints and encodes every frame of `seconds` of the loop, seeking frame by frame so no frame is dropped. */
export async function stepFrames(loop: Loop, seconds: number, sink: Pick<FrameSink, 'add'>, onProgress: (done: number) => void): Promise<void> {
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
    void loop.video.play().catch(() => undefined);
  }
}
