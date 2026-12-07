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
