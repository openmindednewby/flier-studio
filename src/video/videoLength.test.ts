import { describe, expect, it } from 'vitest';
import { DEFAULT_SECONDS, START_CLOCK, VIDEO_SECONDS, advance, playedMs, progressOf } from './videoLength';

describe('progressOf', () => {
  it('with 7.5 s of a 15 s recording elapsed, is half done and keeps recording', () => {
    const progress = progressOf(7500, 15);

    expect(progress).toEqual({ done: 0.5, finished: false });
  });

  it('with the 15 s target reached, stops the recording at 100%', () => {
    const progress = progressOf(15_000, 15);

    expect(progress).toEqual({ done: 1, finished: true });
  });

  it('past a 28.5 s clip in a 60 s recording, keeps recording because the clip loops', () => {
    const progress = progressOf(29_000, 60);

    expect(progress.finished).toBe(false);
  });
});

describe('VIDEO_SECONDS', () => {
  it('offers 15, 30, 45 and 60 s with 60 s as the default', () => {
    const choice = { lengths: VIDEO_SECONDS, fallback: DEFAULT_SECONDS };

    expect(choice).toEqual({ lengths: [15, 30, 45, 60], fallback: 60 });
  });
});

describe('advance', () => {
  it('with a 28.5 s clip looping from 28.4 s back to 1 s, counts 29.5 s played', () => {
    const before = advance(START_CLOCK, 28.4, 28.5);

    const after = advance(before, 1, 28.5);

    expect(playedMs(after)).toBe(29_500);
  });

  it('with the video stalled on one frame, counts no extra time however long the wait', () => {
    const before = advance(START_CLOCK, 0.2, 28.5);

    const after = advance(before, 0.2, 28.5);

    expect(playedMs(after)).toBe(200);
  });
});
