import type { Clip } from './decodeClip';
import type { FrameSink } from './frameSink';
import type { Loop, Picture } from './videoFlier';

const EDGE = 1e-6;

export interface ClipFrame extends Picture {
  readonly timestamp: number;
  readonly duration: number;
}

/** Every frame of `clip`, looped and re-timed from zero, until `seconds` of video are covered. */
export async function* looped(clip: Pick<Clip, 'frames'>, seconds: number): AsyncGenerator<ClipFrame> {
  let offset = 0;
  for (;;) {
    let first: number | undefined;
    let end = offset;
    for await (const frame of clip.frames()) {
      first ??= frame.timestamp;
      const timestamp = offset + frame.timestamp - first;
      if (timestamp >= seconds - EDGE) return;
      end = timestamp + frame.duration;
      yield { ...frame, timestamp, duration: Math.min(frame.duration, seconds - timestamp) };
    }
    if (end <= offset) return;
    offset = end;
  }
}

export interface StepJob {
  readonly loop: Loop;
  readonly clip: Pick<Clip, 'frames'>;
  readonly seconds: number;
  readonly sink: Pick<FrameSink, 'add'>;
}

/** Paints and encodes every decoded frame of the clip at its own time, so the file keeps the clip's frame rate. */
export async function stepFrames({ loop, clip, seconds, sink }: StepJob, onProgress: (done: number) => void): Promise<void> {
  const wasPlaying = !loop.video.paused;
  loop.video.pause();
  loop.onFrame = undefined;
  try {
    for await (const frame of looped(clip, seconds)) {
      loop.paintPicture(frame);
      await sink.add(frame.timestamp, frame.duration);
      onProgress(Math.min(1, (frame.timestamp + frame.duration) / seconds));
    }
  } finally {
    if (wasPlaying) void loop.video.play().catch(() => undefined);
  }
}
