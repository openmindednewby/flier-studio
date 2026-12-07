import { describe, expect, it, vi } from 'vitest';
import { frameTimes, stepFrames } from './stepFrames';
import type { Loop } from './videoFlier';

function fakeLoop(duration: number): Loop {
  const video = new EventTarget() as HTMLVideoElement;
  let time = 0;
  Object.defineProperty(video, 'currentTime', {
    get: () => time,
    set: (next: number) => { time = next; queueMicrotask(() => video.dispatchEvent(new Event('seeked'))); },
  });
  Object.assign(video, { duration, pause: vi.fn(), play: vi.fn(() => Promise.resolve()) });
  return { video, paint: vi.fn() };
}

describe('frameTimes', () => {
  it('with a 1 s video over a 0.5 s clip, wraps back to the clip start at frame 15', () => {
    const times = frameTimes(1, 30, 0.5);

    expect({ count: times.length, wrapped: times[15], last: times[29] }).toEqual({ count: 30, wrapped: 0, last: 14 / 30 });
  });
});

describe('stepFrames', () => {
  it('with an encoder slower than playback, adds every one of the 450 frames of a 15 s video at 1/30 s steps', async () => {
    const loop = fakeLoop(8);
    const add = vi.fn(async () => { await Promise.resolve(); });
    const progress = vi.fn();

    await stepFrames(loop, 15, { add }, progress);

    expect({ frames: add.mock.calls.length, last: add.mock.calls.at(-1), paints: vi.mocked(loop.paint).mock.calls.length, done: progress.mock.calls.at(-1) }).toEqual({ frames: 450, last: [449 / 30], paints: 450, done: [1] });
  });
});
