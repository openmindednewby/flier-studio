import { describe, expect, it } from 'vitest';
import { EncoderPath, encoderPath } from './EncoderPath';
import { VideoFormat } from './VideoFormat';

describe('encoderPath', () => {
  it('with MP4 chosen and WebCodecs H.264 present, encodes with WebCodecs', () => {
    const path = encoderPath(VideoFormat.Mp4, true);

    expect(path).toBe(EncoderPath.WebCodecs);
  });

  it('with MP4 chosen and no WebCodecs H.264, falls back to MediaRecorder', () => {
    const path = encoderPath(VideoFormat.Mp4, false);

    expect(path).toBe(EncoderPath.Recorder);
  });

  it('with WebM chosen, records with MediaRecorder even when H.264 is present', () => {
    const path = encoderPath(VideoFormat.Webm, true);

    expect(path).toBe(EncoderPath.Recorder);
  });
});
