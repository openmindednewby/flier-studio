import LENGTHS from './lengths.json';

export const VIDEO_SECONDS: readonly number[] = LENGTHS.seconds;
export const DEFAULT_SECONDS: number = LENGTHS.default;
const MS_PER_SECOND = 1000;

export interface RecordProgress {
  readonly done: number;
  readonly finished: boolean;
}

/** The share of `seconds` recorded after `elapsedMs`, and whether the recording has reached its length. */
export function progressOf(elapsedMs: number, seconds: number): RecordProgress {
  const done = Math.min(1, elapsedMs / (seconds * MS_PER_SECOND));
  return { done, finished: done >= 1 };
}

export interface MediaClock {
  readonly base: number;
  readonly last: number;
}

export const START_CLOCK: MediaClock = { base: 0, last: 0 };

/** The clock after a frame at clip time `time`: a jump back means the clip looped, so its `duration` is banked. */
export function advance(clock: MediaClock, time: number, duration: number): MediaClock {
  const looped = time < clock.last;
  return { base: looped ? clock.base + (Number.isFinite(duration) ? duration : clock.last) : clock.base, last: time };
}

/** Milliseconds of clip played on `clock`, counting every loop. */
export const playedMs = (clock: MediaClock): number => (clock.base + clock.last) * MS_PER_SECOND;
