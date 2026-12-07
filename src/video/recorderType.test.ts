import { describe, expect, it } from 'vitest';
import { recorderType } from './recorderType';
import { VideoFormat } from './VideoFormat';

describe('recorderType', () => {
  it('with WebM chosen and both supported, picks WebM VP9', () => {
    const supported = (): boolean => true;

    const type = recorderType(VideoFormat.Webm, supported);

    expect(type).toEqual({ mimeType: 'video/webm;codecs=vp9', ext: 'webm' });
  });

  it('with MP4 chosen on Safari supporting only MP4, picks MP4', () => {
    const supported = (type: string): boolean => type.startsWith('video/mp4');

    const type = recorderType(VideoFormat.Mp4, supported);

    expect(type).toEqual({ mimeType: 'video/mp4;codecs=avc1.640028', ext: 'mp4' });
  });

  it('with MP4 chosen and only WebM recordable, falls back to WebM', () => {
    const supported = (type: string): boolean => type.startsWith('video/webm');

    const type = recorderType(VideoFormat.Mp4, supported);

    expect(type).toEqual({ mimeType: 'video/webm;codecs=vp9', ext: 'webm' });
  });
});
