import { describe, expect, it } from 'vitest';
import { EncoderPath, encoderPath } from './EncoderPath';

describe('encoderPath', () => {
  it('with a WebCodecs encoder for the chosen format, encodes frame by frame with WebCodecs', () => {
    const path = encoderPath(true);

    expect(path).toBe(EncoderPath.WebCodecs);
  });

  it('without a WebCodecs encoder for the chosen format, falls back to MediaRecorder', () => {
    const path = encoderPath(false);

    expect(path).toBe(EncoderPath.Recorder);
  });
});
