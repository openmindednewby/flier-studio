import { describe, expect, it, vi } from 'vitest';
import { looped, stepFrames, type ClipFrame } from './stepFrames';
import type { Loop } from './videoFlier';

const FPS = 30;

function fakeClip(count: number, first = 0): { frames: () => AsyncGenerator<ClipFrame> } {
  async function* frames(): AsyncGenerator<ClipFrame> {
    for (let i = 0; i < count; i += 1) yield { image: {} as CanvasImageSource, width: 1080, height: 1920, timestamp: first + i / FPS, duration: 1 / FPS };
  }
  return { frames };
}

function fakeLoop(paused = false): Loop {
  const video = { paused, pause: vi.fn(), play: vi.fn(() => Promise.resolve()) } as unknown as HTMLVideoElement;
  return { video, url: 'clip.mp4', paint: vi.fn(), paintPicture: vi.fn() };
}

async function collect(frames: AsyncIterable<ClipFrame>): Promise<ClipFrame[]> {
  const out: ClipFrame[] = [];
  for await (const frame of frames) out.push(frame);
  return out;
}

describe('looped', () => {
  it('with a 0.5 s clip starting at 0.2 s and 1 s asked, loops once and re-times every frame from zero', async () => {
    const frames = await collect(looped(fakeClip(15, 0.2), 1));

    expect({ count: frames.length, first: frames[0].timestamp, wrapped: frames[15].timestamp, last: frames[29].timestamp })
      .toEqual({ count: 30, first: 0, wrapped: expect.closeTo(0.5, 9), last: expect.closeTo(29 / FPS, 9) });
  });

  it('with an empty clip, yields nothing and ends', async () => {
    const frames = await collect(looped(fakeClip(0), 15));

    expect(frames).toEqual([]);
  });
});

describe('stepFrames', () => {
  it('with an 8 s clip and 15 s asked, paints and adds every clip frame at its own time, never a duplicate', async () => {
    const loop = fakeLoop();
    const add = vi.fn(async (_t: number, _d: number) => { await Promise.resolve(); });
    const progress = vi.fn();

    await stepFrames({ loop, clip: fakeClip(8 * FPS), seconds: 15, sink: { add } }, progress);

    const times = add.mock.calls.map(([t]) => Math.round(t * FPS));
    expect({ frames: add.mock.calls.length, unique: new Set(times).size, paints: vi.mocked(loop.paintPicture).mock.calls.length, done: progress.mock.calls.at(-1)?.[0], resumed: vi.mocked(loop.video.play).mock.calls.length })
      .toEqual({ frames: 15 * FPS, unique: 15 * FPS, paints: 15 * FPS, done: expect.closeTo(1, 9), resumed: 1 });
  });

  it('with a paused video, records every frame and does not resume playback', async () => {
    const loop = fakeLoop(true);
    const add = vi.fn(async () => { await Promise.resolve(); });

    await stepFrames({ loop, clip: fakeClip(FPS), seconds: 1, sink: { add } }, vi.fn());

    expect({ frames: add.mock.calls.length, resumed: vi.mocked(loop.video.play).mock.calls.length }).toEqual({ frames: FPS, resumed: 0 });
  });
});
