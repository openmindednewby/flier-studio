import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRAME_RATE } from './mp4Sink';
import { SEEK_TIMEOUT_MS, frameTimes, stepFrames } from './stepFrames';
import type { Loop } from './videoFlier';

function fakeLoop(duration: number, seeks = true, paused = false): Loop {
  const video = new EventTarget() as HTMLVideoElement;
  let time = 0;
  Object.defineProperty(video, 'currentTime', {
    get: () => time,
    set: (next: number) => { time = next; if (seeks) queueMicrotask(() => video.dispatchEvent(new Event('seeked'))); },
  });
  Object.assign(video, { duration, paused, pause: vi.fn(), play: vi.fn(() => Promise.resolve()) });
  return { video, paint: vi.fn() };
}

describe('frameTimes', () => {
  it('with a 1 s video over a 0.5 s clip, wraps back to the clip start at frame 15', () => {
    const times = frameTimes(1, 30, 0.5);

    expect({ count: times.length, wrapped: times[15], last: times[29] }).toEqual({ count: 30, wrapped: 0, last: 14 / 30 });
  });
});

describe('stepFrames', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('with an encoder slower than playback, adds every frame of a 15 s video at 1/FRAME_RATE steps', async () => {
    const loop = fakeLoop(8);
    const add = vi.fn(async () => { await Promise.resolve(); });
    const progress = vi.fn();

    await stepFrames(loop, 15, { add }, progress);

    expect({ frames: add.mock.calls.length, last: add.mock.calls.at(-1), paints: vi.mocked(loop.paint).mock.calls.length, done: progress.mock.calls.at(-1) }).toEqual({ frames: 15 * FRAME_RATE, last: [(15 * FRAME_RATE - 1) / FRAME_RATE], paints: 15 * FRAME_RATE, done: [1] });
  });

  it('with a video that never finishes seeking, rejects after the seek timeout and resumes playback', async () => {
    vi.useFakeTimers();
    const loop = fakeLoop(8, false);
    const add = vi.fn(async () => { await Promise.resolve(); });

    const settled = expect(stepFrames(loop, 15, { add }, vi.fn())).rejects.toThrow('video seek timed out');

    await vi.advanceTimersByTimeAsync(SEEK_TIMEOUT_MS);
    await settled;
    expect({ added: add.mock.calls.length, resumed: vi.mocked(loop.video.play).mock.calls.length }).toEqual({ added: 0, resumed: 1 });
  });

  it('with a paused video, records every frame and does not resume playback', async () => {
    const loop = fakeLoop(1, true, true);
    const add = vi.fn(async () => { await Promise.resolve(); });

    await stepFrames(loop, 1, { add }, vi.fn());

    expect({ frames: add.mock.calls.length, resumed: vi.mocked(loop.video.play).mock.calls.length }).toEqual({ frames: FRAME_RATE, resumed: 0 });
  });
});
